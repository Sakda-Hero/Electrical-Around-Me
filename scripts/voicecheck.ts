// Voiceover pacing check: one standard for every clip, whatever engine voiced it.
//
//   npx tsx scripts/voicecheck.ts <clipId> [--fix] [--json]       check (and repair) clips/<id> scene audio
//   npx tsx scripts/voicecheck.ts --all [--fix]                    every clip that has audio
//   npx tsx scripts/voicecheck.ts --video out.mp4 --clip clip.json check a rendered video against its script
//
// The owner's complaint about AI voiceover is pacing: no gap between phrases, and words run together too fast.
// So each scene is measured against its own script (scripts/pacing.ts decides where the breaks belong):
//   1. BREAKS  every <long pause>, <short pause>, and the beat after a number or technical term must be a real
//              silence of at least MIN_GAP seconds, near where it should be (matched in order).
//   2. RATE    speaking rate over voiced time must be at most MAX_RATE Thai letters per second
//              (letters of the spoken text without vowel/tone marks; ~2.3 letters per syllable).
//   3. RUN     no stretch of speech longer than MAX_RUN seconds without a breath (>= 0.15 s silence).
//
// --fix repairs a failing scene in place, without spending any TTS request:
//   - a missing break: the nearest small gap (or the quietest moment) in the window is widened to the minimum
//   - too fast: the scene is slowed with atempo (pitch kept), never below 0.85x
// then the scene is measured again; `duration` and `cues` in clip.json are updated. A scene that still fails
// is reported as "re-voice" (run tts with --phrases for it: phrase-by-phrase voicing guarantees every gap).
// Exit code 1 when any scene fails, so render.mjs can refuse to render.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync, spawnSync} from 'node:child_process';
import {parseArgs} from 'node:util';
import {phrases, GAP} from './pacing';
import {align, spokenLetters, type Seg} from './align';

export const STANDARD = {
  MIN_GAP: {long: 0.5, short: 0.3, term: 0.15}, // seconds of silence required at each kind of break
  MAX_RATE: 12.0, // spoken Thai letters per voiced second
  TARGET_RATE: 11.0, // what --fix slows a fast scene down to
  MAX_RUN: 3.2, // seconds of continuous speech
  MIN_TEMPO: 0.85,
  SILENCE_DB: -38,
  // tight delivery: silences longer than these are shortened (owner: "เว้นช่องไฟให้ถูกต้อง ฟังกระชับ")
  MAX_GAP: {long: 0.6, short: 0.4, term: 0.3, none: 0.25, beat: 0.5, edge: 0.04},
  // one-word set-ups that get a dramatic beat after them (the twist and the reveal)
  BEATS: ['แต่', 'เฉลยครับ', 'ผลออกมาแล้วครับ', 'ข่าวดีคือ', 'รู้ไหมครับ'],
};

const root = path.resolve(import.meta.dirname, '..');
const dur = (f: string) =>
  Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim());
const ff = (args: string[]) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args]);

export function silences(f: string, min: number, db = STANDARD.SILENCE_DB): [number, number][] {
  const {stderr} = spawnSync('ffmpeg', ['-i', f, '-af', `silencedetect=n=${db}dB:d=${min}`, '-f', 'null', '-'], {encoding: 'utf8'});
  const out: [number, number][] = [];
  const starts = [...stderr.matchAll(/silence_start: (-?[\d.]+)/g)].map((m) => Math.max(0, Number(m[1])));
  const ends = [...stderr.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
  starts.forEach((s, i) => out.push([s, ends[i] ?? dur(f)]));
  return out;
}

type Break = {after: string; kind: 'long' | 'short' | 'term'; min: number; at: number};
export type SceneResult = {
  scene: number;
  pass: boolean;
  rate: number;
  longestRun: number;
  missing: {after: string; kind: string; found: number}[];
  problems: string[];
};

// the script's phrases with the silence each must be followed by
function segments(narration: string): (Seg & {kind: 'long' | 'short' | 'term' | null})[] {
  return phrases(narration).map((p, i, a) => {
    const g = i === a.length - 1 ? 0 : p.gapAfter;
    const kind = g >= GAP.long ? 'long' : g >= GAP.short ? 'short' : g >= GAP.term ? 'term' : null;
    return {text: p.text, pause: g, min: kind ? STANDARD.MIN_GAP[kind] : 0, kind};
  });
}

function measure(file: string) {
  const d = dur(file);
  const sil = silences(file, 0.04);
  const lead = sil[0] && sil[0][0] < 0.02 ? sil[0][1] : 0;
  const last = sil[sil.length - 1];
  const tail = last && last[1] > d - 0.02 ? d - last[0] : 0;
  const inner = sil.filter(([a, b]) => a > lead + 0.01 && b < d - tail - 0.01) as [number, number][];
  return {d, lead, end: d - tail, inner};
}

export function checkScene(file: string, narration: string, scene = 0): SceneResult & {holes: {at: number; add: number}[]} {
  const {d, lead, end, inner} = measure(file);
  const voiced = end - lead - inner.reduce((a, [s, e]) => a + (e - s), 0);
  const rate = spokenLetters(narration) / Math.max(0.1, voiced);
  const breaths = inner.filter(([a, b]) => b - a >= 0.15);
  let prev = lead, longestRun = 0;
  for (const [a, b] of [...breaths, [end, d] as [number, number]]) {
    longestRun = Math.max(longestRun, a - prev);
    prev = b;
  }
  // every required break must be a real silence of at least its minimum, matched in order to the script
  const segs = segments(narration);
  const {at, match} = align(segs, inner, lead, end);
  const missing: SceneResult['missing'] = [];
  const holes: {at: number; add: number}[] = [];
  segs.slice(0, -1).forEach((sg, i) => {
    if (!sg.kind) return;
    const j = match[i];
    const len = j >= 0 ? inner[j][1] - inner[j][0] : 0;
    if (len >= sg.min - 0.005) return;
    missing.push({after: sg.text, kind: sg.kind, found: Math.round(len * 100) / 100});
    // where to widen: the matched (too short) silence, else the quietest spot near the estimate
    holes.push({at: j >= 0 ? (inner[j][0] + inner[j][1]) / 2 : quietest(file, at[i], 0.35), add: sg.min + 0.06 - len});
  });
  const problems: string[] = [];
  if (rate > STANDARD.MAX_RATE) problems.push(`พูดเร็วไป ${rate.toFixed(1)} ตัว/วิ (เกณฑ์ ${STANDARD.MAX_RATE})`);
  if (longestRun > STANDARD.MAX_RUN) problems.push(`พูดยาวไม่หยุด ${longestRun.toFixed(1)} วิ (เกณฑ์ ${STANDARD.MAX_RUN})`);
  for (const m of missing) problems.push(`ไม่เว้นช่อง (${m.kind}) หลัง "${m.after}" เงียบแค่ ${m.found} วิ`);
  return {scene, pass: !problems.length, rate: Math.round(rate * 10) / 10, longestRun: Math.round(longestRun * 100) / 100, missing, problems, holes};
}

// the quietest 30 ms within +-win of t (where a word boundary most likely is)
function quietest(file: string, t: number, win: number) {
  const from = Math.max(0, t - win);
  const {stdout} = spawnSync('ffmpeg', ['-v', 'error', '-ss', String(from), '-t', String(win * 2), '-i', file, '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], {maxBuffer: 1 << 24});
  const buf = stdout as Buffer;
  const n = 240; // 30 ms at 8 kHz
  let best = t, low = Infinity;
  for (let k = 0; k + n * 2 <= buf.length; k += n) {
    let e = 0;
    for (let x = k; x < k + n * 2 && x + 1 < buf.length; x += 2) e += Math.abs(buf.readInt16LE(x));
    const c = from + (k / 2 + n / 2) / 8000;
    const sc = e * (1 + Math.abs(c - t) / win);
    if (sc < low) [low, best] = [sc, c];
  }
  return best;
}

// --- tighten ------------------------------------------------------------------------------------------------
// shorten dead air: every silence longer than its allowance (by the break the script put there) is cut down,
// keeping its middle; edges of the scene are trimmed to a few hundredths. Returns true if anything changed.
export function tighten(src: string, dst: string, narration: string): boolean {
  const {d, lead, end, inner} = measure(src);
  const segs = segments(narration);
  const {match} = align(segs, inner, lead, end);
  const allow = new Map<number, number>();
  segs.slice(0, -1).forEach((sg, i) => {
    if (match[i] < 0) return;
    const beat = STANDARD.BEATS.some((b) => sg.text.trim() === b || sg.text.trim().endsWith(' ' + b));
    allow.set(match[i], beat ? STANDARD.MAX_GAP.beat : sg.kind ? STANDARD.MAX_GAP[sg.kind] : STANDARD.MAX_GAP.none);
  });
  // [from, to] pieces of audio to keep
  const keep: [number, number][] = [];
  let cur = Math.max(0, lead - STANDARD.MAX_GAP.edge);
  inner.forEach(([a, b], k) => {
    const max = allow.get(k) ?? STANDARD.MAX_GAP.none;
    if (b - a <= max + 0.02) return;
    const cut0 = a + max / 2, cut1 = b - max / 2;
    keep.push([cur, cut0]);
    cur = cut1;
  });
  const stop = Math.min(d, end + STANDARD.MAX_GAP.edge);
  keep.push([cur, stop]);
  if (keep.length === 1 && cur < 0.05 && d - stop < 0.05) return false;
  const filter = keep.map(([a, b], k) => `[0:a]atrim=${a.toFixed(3)}:${b.toFixed(3)},asetpts=PTS-STARTPTS[p${k}]`).join(';') +
    `;${keep.map((_, k) => `[p${k}]`).join('')}concat=n=${keep.length}:v=0:a=1[out]`;
  ff(['-i', src, '-filter_complex', filter, '-map', '[out]', '-ar', '48000', '-ac', '1', '-b:a', '160k', dst]);
  return true;
}

// --- repair -------------------------------------------------------------------------------------------------
// widen gaps at missing breaks, then slow down if still too fast; returns the new file's check
export function fixScene(file: string, narration: string, scene: number, first: ReturnType<typeof checkScene>) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vfix-'));
  let cur = path.join(tmp, 'in.wav');
  ff(['-i', file, '-ar', '48000', '-ac', '1', cur]);
  let res = first;
  const inserts = first.holes.filter((h) => h.add > 0).sort((a, b) => a.at - b.at);
  if (inserts.length) {
    const parts: string[] = [];
    let from = 0;
    inserts.forEach((x, i) => {
      const p = path.join(tmp, `p${i}.wav`);
      ff(['-i', cur, '-ss', String(from), '-to', String(x.at), p]);
      const g = path.join(tmp, `g${i}.wav`);
      ff(['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono', '-t', x.add.toFixed(3), g]);
      parts.push(p, g);
      from = x.at;
    });
    const p = path.join(tmp, 'pend.wav');
    ff(['-i', cur, '-ss', String(from), p]);
    parts.push(p);
    const list = path.join(tmp, 'list.txt');
    fs.writeFileSync(list, parts.map((x) => `file '${x}'`).join('\n'));
    const out = path.join(tmp, 'gaps.wav');
    ff(['-f', 'concat', '-safe', '0', '-i', list, out]);
    cur = out;
    res = checkScene(cur, narration, scene);
  }
  // (rate in the result is rounded, so test the problems list, which used the exact value)
  if (res.problems.some((p) => p.startsWith('พูดเร็ว') || p.startsWith('พูดยาว'))) {
    const rate = Math.max(res.rate, STANDARD.MAX_RATE);
    const tempo = Math.max(STANDARD.MIN_TEMPO, Math.min(0.98, STANDARD.TARGET_RATE / rate, (STANDARD.MAX_RUN - 0.2) / res.longestRun));
    const out = path.join(tmp, 'slow.wav');
    ff(['-i', cur, '-af', `atempo=${tempo.toFixed(3)}`, out]);
    cur = out;
    res = checkScene(cur, narration, scene);
  }
  const fixed = file.replace(/(\.fix)?\.\w+$/, '.fix.mp3');
  ff(['-i', cur, '-ar', '48000', '-b:a', '160k', fixed]);
  fs.rmSync(tmp, {recursive: true, force: true});
  return checkScene(fixed, narration, scene);
}

// phrase cues for the speech bubble: phrase edges at the silences the aligner matched
export function sceneCues(narration: string, file: string) {
  const {d, lead, end, inner} = measure(file);
  const segs = segments(narration).map((s) => ({...s, min: s.pause > 0 ? 0.05 : 0}));
  const {edges} = align(segs, inner, lead, end);
  const e = [0, ...edges, d];
  const r = (x: number) => Math.round(x * 100) / 100;
  return segs.map((s, k) => ({text: s.text, start: r(e[k]), end: r(Math.max(e[k] + 0.1, e[k + 1]))}));
}

type Scene = {narration: string; audio?: string; duration?: number; cues?: unknown};
export function checkClip(id: string, fix = false) {
  const file = path.join(root, 'clips', id, 'clip.json');
  const clip = JSON.parse(fs.readFileSync(file, 'utf8')) as {scenes: Scene[]};
  const results: SceneResult[] = [];
  let changed = false;
  clip.scenes.forEach((s, i) => {
    if (!s.audio) return;
    const a = path.join(root, 'public', s.audio);
    if (!fs.existsSync(a)) {
      results.push({scene: i + 1, pass: false, rate: 0, longestRun: 0, missing: [], problems: [`ไม่พบไฟล์เสียง ${s.audio}`]});
      return;
    }
    let r: SceneResult = checkScene(a, s.narration, i + 1);
    if (fix) {
      // always tighten first (dead air out), then repair what still fails
      const tight = a.replace(/(\.fix)?\.\w+$/, '.tight.mp3');
      if (tighten(a, tight, s.narration)) {
        const fixedName = a.replace(/(\.fix)?\.\w+$/, '.fix.mp3');
        fs.renameSync(tight, fixedName);
        s.audio = s.audio.replace(/(\.fix)?\.\w+$/, '.fix.mp3');
        s.duration = Math.round((dur(fixedName) + GAP.scene) * 100) / 100;
        s.cues = sceneCues(s.narration, fixedName);
        changed = true;
        r = checkScene(fixedName, s.narration, i + 1);
      }
    }
    const cur = path.join(root, 'public', s.audio);
    if (!r.pass && fix) {
      r = fixScene(cur, s.narration, i + 1, r as ReturnType<typeof checkScene>);
      const fixed = cur.replace(/(\.fix)?\.\w+$/, '.fix.mp3');
      {
        s.audio = s.audio.replace(/(\.fix)?\.\w+$/, '.fix.mp3');
        s.duration = Math.round((dur(fixed) + GAP.scene) * 100) / 100;
        s.cues = sceneCues(s.narration, fixed);
        changed = true;
      }
      r.problems = r.pass ? ['แก้อัตโนมัติแล้ว'] : [...r.problems, `ต้องพากย์ฉากนี้ใหม่: npm run tts -- ${id} --redo ${i + 1}`];
    }
    const {holes: _h, ...plain} = r as ReturnType<typeof checkScene>;
    results.push(plain);
  });
  if (changed) fs.writeFileSync(file, JSON.stringify(clip, null, 2));
  return {id, voiced: results.length, pass: results.length > 0 && results.every((r) => r.pass), results};
}

// a rendered video: cut its soundtrack at the scene durations in the clip spec
export function checkVideo(video: string, clipJson: string) {
  const clip = JSON.parse(fs.readFileSync(clipJson, 'utf8')) as {scenes: Scene[]};
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vchk-'));
  let t = 0;
  const results = clip.scenes.map((s, i) => {
    const d = s.duration ?? 0;
    const f = path.join(tmp, `s${i}.wav`);
    ff(['-i', video, '-vn', '-ss', String(t), '-t', String(Math.max(0.1, d - GAP.scene + 0.05)), '-ac', '1', '-ar', '48000', f]);
    t += d;
    const {holes: _h, ...plain} = checkScene(f, s.narration, i + 1);
    return plain;
  });
  fs.rmSync(tmp, {recursive: true, force: true});
  return {id: path.basename(video), voiced: results.length, pass: results.every((r) => r.pass), results};
}

export function report(r: ReturnType<typeof checkClip>) {
  const bad = r.results.filter((x) => !x.pass);
  const lines = [`${r.pass ? 'PASS' : 'FAIL'} ${r.id}: ${r.voiced} scenes, ${bad.length} failing`];
  for (const x of r.results)
    if (x.problems.length) lines.push(`  scene ${x.scene} (rate ${x.rate}, run ${x.longestRun}s): ${x.problems.join('; ')}`);
  return lines.join('\n');
}

if (process.argv[1]?.endsWith('voicecheck.ts')) {
  const {values: o, positionals} = parseArgs({
    allowPositionals: true,
    options: {fix: {type: 'boolean'}, all: {type: 'boolean'}, json: {type: 'boolean'}, video: {type: 'string'}, clip: {type: 'string'}},
  });
  let out: ReturnType<typeof checkClip>[] = [];
  if (o.video && o.clip) out = [checkVideo(o.video, o.clip)];
  else {
    const ids = o.all
      ? fs.readdirSync(path.join(root, 'clips')).filter((id) => {
          const c = JSON.parse(fs.readFileSync(path.join(root, 'clips', id, 'clip.json'), 'utf8'));
          return c.scenes.some((s: Scene) => s.audio);
        })
      : positionals;
    if (!ids.length) {
      console.error('usage: npx tsx scripts/voicecheck.ts <clipId>|--all [--fix] [--json] | --video f.mp4 --clip clip.json');
      process.exit(2);
    }
    out = ids.map((id) => checkClip(id, !!o.fix));
  }
  console.log(o.json ? JSON.stringify(out, null, 2) : out.map(report).join('\n'));
  process.exit(out.every((r) => r.pass) ? 0 : 1);
}
