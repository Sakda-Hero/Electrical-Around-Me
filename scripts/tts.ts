// Thai voiceover for a clip, one audio file per scene.
//   npx tsx scripts/tts.ts <clipId> [--engine gemini|botnoi|edge|azure|chirp] [--narrator NAME] [--asker NAME]
//
// Without --engine: gemini if GEMINI_API_KEY is set, else azure if AZURE_SPEECH_KEY is set, else edge.
// gemini: see below. Free tier in Google AI Studio (no card), Thai supported on gemini-3.8-flash-tts.
// edge: the Azure Thai neural voices through Microsoft Edge's read-aloud service, no key. Unofficial and
//   can stop working without notice; needs the `edge-tts` CLI (pip install edge-tts) and speech.platform.bing.com.
// azure: Azure AI Speech neural voices, Thai female asker (Premwadee) and male narrator (Niwat).
//   Needs AZURE_SPEECH_KEY and AZURE_SPEECH_REGION (e.g. southeastasia). Free tier F0: 0.5M characters/month.
// gemini: Gemini 3.8 Flash TTS with a style direction (prompts/voice-direction.txt), whole clip in one take by default
//   (--phrases for the old phrase-by-phrase mode); so the voice sounds like a person
//   talking rather than reading. Needs GEMINI_API_KEY (Google AI Studio). ~$0.01 per 30 s clip.
// botnoi: Botnoi Voice V4 (api-voice.botnoi.ai), Thai voices made for Thai. Needs BOTNOI_API_KEY.
//   Speaker ids from GET /openapi/v1/get_speaker_data_v4; override with BOTNOI_ASKER / BOTNOI_NARRATOR or
//   --asker / --narrator. Defaults: asker 1 (Fommy, female), narrator 10 (Nick, male).
//   Costs 0.2 points per letter; new accounts get 2,000 free points (a 30 s clip is about 100 points).
//   The audio comes back as a link on botnoi-dictionary.s3.amazonaws.com.
// chirp: Google Cloud Chirp 3 HD, no style control. Needs GOOGLE_TTS_API_KEY. Free up to 1M chars/month.
//
// Writes public/clips/<id>/audio/*.mp3 and fills `audio` + `duration` in clip.json.
// Only scenes without audio are voiced, so a revision re-voices just the changed sentences.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync, spawnSync} from 'node:child_process';
import {parseArgs} from 'node:util';
import {pronounce} from './pronounce';
import {phrases, GAP, SLOW} from './pacing';
import {align, type Seg} from './align';
import {transcribe, judge} from './verifycuts';
import {sceneCues, checkClip, report, silences} from './voicecheck';

const root = path.resolve(import.meta.dirname, '..');
const {values: opt, positionals} = parseArgs({
  allowPositionals: true,
  options: {
    engine: {type: 'string'},
    narrator: {type: 'string'},
    asker: {type: 'string'},
    // Gemini only: voice each scene phrase by phrase like the other engines (old behaviour, ~10x more requests).
    phrases: {type: 'boolean', default: false},
    // re-voice only these scenes (1-based, comma separated), e.g. the ones voicecheck says to re-voice
    redo: {type: 'string'},
  },
});
const id = positionals[0];
if (!id) {
  console.error('usage: npx tsx scripts/tts.ts <clipId> [--engine gemini|botnoi|edge|azure|chirp] [--narrator NAME] [--asker NAME]');
  process.exit(1);
}

// Voice direction for engines that take a prompt (Gemini). Same text as "Prompt 2" in prompts/voice-guide.md.
// Botnoi takes no prompt; for it the same goals are reached by pronounce.ts (word readings) and pacing.ts
// (phrase-by-phrase synthesis, fixed pauses, slower numbers and terms).
const DIRECTION = fs.readFileSync(path.join(root, 'prompts', 'voice-direction.txt'), 'utf8').trim();
const STYLE = {
  narrator: DIRECTION,
  asker:
    'A curious Thai woman in her late twenties asking a genuine question she has always wondered about. ' +
    'Natural, a little surprised, everyday spoken Thai. Read the text exactly as written.',
};

const VOICES = {
  edge: {narrator: opt.narrator ?? 'th-TH-NiwatNeural', asker: opt.asker ?? 'th-TH-PremwadeeNeural'},
  azure: {narrator: opt.narrator ?? 'th-TH-NiwatNeural', asker: opt.asker ?? 'th-TH-PremwadeeNeural'},
  gemini: {narrator: opt.narrator ?? 'Charon', asker: opt.asker ?? 'Kore'},
  botnoi: {
    narrator: opt.narrator ?? process.env.BOTNOI_NARRATOR ?? '10',
    asker: opt.asker ?? process.env.BOTNOI_ASKER ?? '1',
  },
  chirp: {narrator: opt.narrator ?? 'th-TH-Chirp3-HD-Charon', asker: opt.asker ?? 'th-TH-Chirp3-HD-Kore'},
};

// Each Gemini TTS model has its own free daily quota (10 requests a day each on the free tier), so when one
// answers 429 the next is tried: 3.8 Flash first, then 3.1 Flash preview (passed the pacing check with no fixes
// in the Dec 2026 test) and 2.5 Flash preview. Override with GEMINI_TTS_MODELS=a,b,c.
// (3.8 Flash-Lite is left out: with the style in the prompt it ignored the script and improvised.)
// a re-voice is asked for because the line came out too fast or without its pauses, so say so in the direction
const REDO_HINT = opt.redo
  ? ' This is a retake because the first take was too fast: speak noticeably slower than usual (about 3.5 syllables a second), with a clear pause at every <short pause>.'
  : '';
const GEMINI_MODELS = (process.env.GEMINI_TTS_MODELS ?? 'gemini-3.8-flash-tts,gemini-3.1-flash-tts-preview,gemini-2.5-flash-preview-tts').split(',');

async function gemini(text: string, role: 'narrator' | 'asker', out: string) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set');
  const headers = {'Content-Type': 'application/json', 'x-goog-api-key': key};
  let last = '';
  for (const model of GEMINI_MODELS) {
    // 3.8 uses the Interactions API (style as speech metadata); older models take the style inside the prompt
    const res = model.startsWith('gemini-3.8')
      ? await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model,
            input: [{type: 'user_input', content: [{type: 'text', text, annotations: [{type: 'speech_metadata', style: (STYLE[role] + REDO_HINT)}]}]}],
            response_format: {type: 'audio'},
            generation_config: {speech_config: [{voice: VOICES.gemini[role]}]},
          }),
        })
      : await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            contents: [{parts: [{text: `${(STYLE[role] + REDO_HINT)}\n\nRead this aloud exactly as written, nothing else:\n${text}`}]}],
            generationConfig: {responseModalities: ['AUDIO'], speechConfig: {voiceConfig: {prebuiltVoiceConfig: {voiceName: VOICES.gemini[role]}}}},
          }),
        });
    if (res.status === 429) {
      last = `${model}: daily quota used`;
      console.warn(`  ${last}, trying the next model`);
      continue;
    }
    if (!res.ok) throw new Error(`Gemini TTS ${model} ${res.status}: ${await res.text()}`);
    const body = await res.json();
    const b64 = findAudio(body);
    if (!b64) throw new Error(`No audio in Gemini response: ${JSON.stringify(body).slice(0, 500)}`);
    const mime = JSON.stringify(body).match(/"mime_?[tT]ype":\s*"([^"]+)"/)?.[1] ?? 'audio/wav';
    const raw = out.replace(/\.mp3$/, '.raw');
    fs.writeFileSync(raw, Buffer.from(b64, 'base64'));
    // 3.8 returns WAV; the preview models return headerless 16-bit PCM at 24 kHz
    const input = /l16|pcm/i.test(mime) ? ['-f', 's16le', '-ar', String(mime.match(/rate=(\d+)/)?.[1] ?? 24000), '-ac', '1', '-i', raw] : ['-i', raw];
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...input, '-ar', '48000', '-b:a', '160k', out]);
    fs.unlinkSync(raw);
    console.log(`  voiced with ${model}`);
    return;
  }
  throw new Error(`Gemini TTS: every model is out of free quota today (${last}). Try tomorrow or another engine.`);
}

function findAudio(node: unknown): string | undefined {
  if (!node || typeof node !== 'object') return undefined;
  const o = node as Record<string, unknown>;
  const mime = (o.mime_type ?? o.mimeType) as string | undefined;
  if (typeof o.data === 'string' && (!mime || mime.startsWith('audio'))) return o.data;
  for (const v of Object.values(o)) {
    const hit = findAudio(v);
    if (hit) return hit;
  }
  return undefined;
}

// Azure has no free-text style prompt for Thai voices; pace and pitch are set with SSML prosody instead.
const PROSODY = {narrator: {rate: '+0%', pitch: '+0%'}, asker: {rate: '+4%', pitch: '+2%'}};
const xml = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// The key can come from AZURE_SPEECH_KEY, or be added by the environment's network proxy (a network secret
// that sets Ocp-Apim-Subscription-Key for <region>.tts.speech.microsoft.com), so it is optional here.
async function azure(text: string, role: 'narrator' | 'asker', out: string, _speed = 1, ssmlBody?: string) {
  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION ?? 'southeastasia';
  // Script pause tags (<short pause>, <long pause>) become SSML breaks; everything else is escaped.
  const body = ssmlBody ?? text
    .split(/(<[^>]+>)/)
    .map((part) =>
      part.startsWith('<') ? `<break time="${/long/.test(part) ? 600 : 300}ms"/>` : xml(part),
    )
    .join('');
  const {rate, pitch} = PROSODY[role];
  const ssml =
    `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="th-TH">` +
    `<voice name="${VOICES.azure[role]}"><prosody rate="${rate}" pitch="${pitch}">${body}</prosody></voice></speak>`;
  const res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: {
      ...(key ? {'Ocp-Apim-Subscription-Key': key} : {}),
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'audio-48khz-192kbitrate-mono-mp3',
      'User-Agent': 'clip-studio',
    },
    body: ssml,
  });
  if (!res.ok) throw new Error(`Azure TTS ${res.status}: ${await res.text()}`);
  fs.writeFileSync(out, Buffer.from(await res.arrayBuffer()));
}

// Edge read-aloud takes plain text only (no SSML), so pause tags become a comma.
async function edge(text: string, role: 'narrator' | 'asker', out: string) {
  // edge-tts takes pitch in Hz, not percent.
  const pitch = role === 'asker' ? '+5Hz' : '+0Hz';
  execFileSync('edge-tts', [
    '--voice', VOICES.edge[role],
    `--rate=${PROSODY[role].rate}`,
    `--pitch=${pitch}`,
    '--text', text.replace(/<[^>]+>/g, ', '),
    '--write-media', out,
  ]);
}

async function botnoi(text: string, role: 'narrator' | 'asker', out: string, speed = 1) {
  const key = process.env.BOTNOI_API_KEY;
  if (!key) throw new Error('BOTNOI_API_KEY is not set');
  // V4 has its own sound tags in [brackets]; our <pause> tags become a comma.
  const body = JSON.stringify({
    text: text.replace(/\s*<[^>]+>\s*/g, ', '),
    speaker: VOICES.botnoi[role],
    volume: 100,
    speed,
    type_media: 'mp3',
    save_file: 'true',
    language: 'th',
  });
  for (let attempt = 1; ; attempt++) {
    const res = await fetch('https://api-voice.botnoi.ai/openapi/v1/generate_audio_v4', {
      method: 'POST',
      headers: {'Content-Type': 'application/json', 'Botnoi-Token': key},
      body,
    });
    // 429/503: one call at a time per key, or the engine is busy (no points taken). Wait and retry.
    if ((res.status === 429 || res.status === 503) && attempt < 5) {
      await new Promise((r) => setTimeout(r, Number(res.headers.get('retry-after') ?? 5) * 1000));
      continue;
    }
    if (!res.ok) throw new Error(`Botnoi TTS ${res.status}: ${await res.text()}`);
    const {audio_url, point} = (await res.json()) as {audio_url: string; point: number};
    const audio = await fetch(audio_url);
    if (!audio.ok) throw new Error(`Botnoi audio download ${audio.status} from ${new URL(audio_url).host}`);
    fs.writeFileSync(out, Buffer.from(await audio.arrayBuffer()));
    console.log(`  botnoi points left: ${point}`);
    return;
  }
}

async function chirp(text: string, role: 'narrator' | 'asker', out: string) {
  const key = process.env.GOOGLE_TTS_API_KEY;
  if (!key) throw new Error('GOOGLE_TTS_API_KEY is not set');
  const res = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${key}`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      // Chirp has no pause tags; drop them.
      input: {text: text.replace(/<[^>]+>/g, ' ')},
      voice: {languageCode: 'th-TH', name: VOICES.chirp[role]},
      audioConfig: {audioEncoding: 'MP3', sampleRateHertz: 48000},
    }),
  });
  if (!res.ok) throw new Error(`Chirp TTS ${res.status}: ${await res.text()}`);
  const {audioContent} = (await res.json()) as {audioContent: string};
  fs.writeFileSync(out, Buffer.from(audioContent, 'base64'));
}

const file = path.join(root, 'clips', id, 'clip.json');
const clip = JSON.parse(fs.readFileSync(file, 'utf8'));
fs.mkdirSync(path.join(root, 'public', 'clips', id, 'audio'), {recursive: true});
opt.engine ??= process.env.GEMINI_API_KEY ? 'gemini' : (process.env.AZURE_SPEECH_KEY || process.env.AZURE_SPEECH_REGION) ? 'azure' : 'edge';
const engine = {gemini, botnoi, edge, azure, chirp}[opt.engine as 'gemini' | 'botnoi' | 'edge' | 'azure' | 'chirp'];
if (!engine) throw new Error(`unknown engine ${opt.engine}`);
console.log(`engine: ${opt.engine}`);
for (const n of (opt.redo ?? '').split(',').filter(Boolean)) {
  const sc = clip.scenes[Number(n) - 1];
  if (sc) delete sc.audio, delete sc.cues;
}



// Each scene is voiced phrase by phrase (see scripts/pacing.ts): every phrase's edge silence is trimmed and
// the phrases are joined with fixed pauses, so numbers and terms never run together. The phrase timings are
// saved as `cues`, so the speech bubble shows exactly the phrase being spoken.
const tmp = fs.mkdtempSync(path.join(root, '.tts-'));
const ff = (args: string[]) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args]);
const dur = (f: string) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim());
const TRIM = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.06,areverse';

let chars = 0;

// Gemini whole-clip mode (default for gemini): every scene that needs audio is voiced in ONE request, scenes
// joined by <long pause>. One voice take keeps the same energy and intonation from hook to outro (per-phrase
// calls reset the voice every few words, which is what makes TTS sound read), and it costs one request per
// clip instead of ~40, which matters on the free tier (10 TTS requests a day). The take is then cut back into
// scenes, and each scene into phrase cues, by matching the script's pauses to the real silences in order (scripts/align.ts).
if (opt.engine === 'gemini' && !opt.phrases) {
  const todo = clip.scenes.map((s: {audio?: string}, i: number) => ({s, i})).filter(({s}: {s: {audio?: string}}) => !s.audio);
  if (todo.length) {
    // the pacing rules (scripts/pacing.ts) become pause tags inside the take: a pause around every number and
    // term, so numbers never run into the next word, while plain connecting words still flow together
    // only the script's own pauses become tags: tagging every number/term beat made Gemini pause ~1 s each time
    // (an 85 s take for a 50 s script); voicecheck widens any beat that comes out too short
    const tag = (g: number) => (g >= GAP.long ? ' <long pause> ' : g >= GAP.short ? ' <short pause> ' : ' ');
    const spoken = todo.map(({s}: {s: {narration: string}}) =>
      phrases(s.narration).map((p, k, a) => pronounce(p.text) + (k < a.length - 1 ? tag(p.gapAfter) : '')).join('').replace(/\s+/g, ' ').trim(),
    );
    // two long pauses between scenes: a scene boundary must be the longest silence around, or the cutter can take
    // a short pause inside a scene for it (it did: 'ปีนึงกว่า 6,500 บาท' landed in the next scene). The extra
    // silence is trimmed again by voicecheck's tighten step.
    const text = spoken.join(' <long pause> <long pause> ');
    chars += text.length;
    const roles = new Set(todo.map(({s}: {s: {voice?: string}}) => (s.voice === 'asker' ? 'asker' : 'narrator')));
    if (roles.size > 1) console.warn('  whole-clip mode voices every scene with the narrator; use --phrases for an asker voice');
    const take = path.join(tmp, 'take.mp3');
    // GEMINI_TAKE=<file>: re-cut an earlier take (e.g. after editing cues) without spending a request
    if (process.env.GEMINI_TAKE) ff(['-i', process.env.GEMINI_TAKE, take]);
    else await gemini(text, 'narrator', take);
    fs.copyFileSync(take, path.join(root, 'public', 'clips', id, 'audio', `take-${Date.now()}.mp3`));
    const wav = path.join(tmp, 'take.wav');
    ff(['-i', take, '-ar', '48000', '-ac', '1', wav]);
    const total = dur(wav);
    // every phrase of every scene, with the pause the take was told to make after it (scene ends = long pause);
    // align() pairs these with the real silences in order, which gives the scene cuts and the phrase cues
    const segs: Seg[] = [];
    const owner: {scene: number; text: string}[] = [];
    todo.forEach(({s}: {s: {narration: string}}, k: number) => {
      const list = phrases(s.narration);
      list.forEach((p, n) => {
        const sceneEnd = n === list.length - 1 && k < todo.length - 1;
        const g = n === list.length - 1 ? 0 : p.gapAfter;
        const [pause, min] = sceneEnd ? [1.7, 1.0] : g >= GAP.long ? [0.85, 0.45] : g >= GAP.term ? [0.45, 0.2] : [0, 0];
        segs.push({text: p.text, pause, min});
        owner.push({scene: k, text: p.text});
      });
    });
    const sil = silences(wav, 0.08);
    const lead = sil[0] && sil[0][0] < 0.02 ? sil[0][1] : 0;
    const lastSil = sil[sil.length - 1];
    const speechEnd = lastSil && lastSil[1] > total - 0.02 ? lastSil[0] : total;
    const {edges} = align(segs, sil, lead, speechEnd);
    const cuts = [0];
    owner.forEach((o, n) => { if (n < owner.length - 1 && owner[n + 1].scene !== o.scene) cuts.push(edges[n]); });
    cuts.push(total);
    // scene cuts by silence + length: align() can land a cut inside speech or in the wrong pause (grow-05's CTA was
    // cut mid-word; grow-06's reveal got 1.8 s). Choose the scene breaks among the real silences (>= 0.25 s) so that
    // each scene's length is close to its share of the script's letters, and longer silences are preferred
    // (the take was told to make two long pauses between scenes). Dynamic programming over the candidates.
    {
      const sil2 = silences(wav, 0.25);
      const start = sil2[0] && sil2[0][0] < 0.05 ? sil2[0][1] : 0;
      const end = sil2.length && sil2[sil2.length - 1][1] > total - 0.05 ? sil2[sil2.length - 1][0] : total;
      const cand = sil2.filter(([x, y]) => x > start + 0.5 && y < end - 0.5);
      const L = todo.map(({s}: {s: {narration: string}}) => pronounce(s.narration.replace(/<[^>]+>/g, ' ')).replace(/\s/g, '').length);
      const sumL = L.reduce((x: number, y: number) => x + y, 0);
      const E = L.map((l: number) => (l / sumL) * (end - start));
      const n = todo.length;
      const memo = new Map<string, [number, number[]]>();
      const best = (k: number, j: number): [number, number[]] => {
        const key = `${k}:${j}`;
        const hit = memo.get(key);
        if (hit) return hit;
        const s0 = j < 0 ? start : cand[j][1];
        let r: [number, number[]] = [1e9, []];
        if (k === n - 1) { const d = (end - s0 - E[k]) / E[k]; r = [d * d, []]; }
        else for (let m = j + 1; m < cand.length; m++) {
          const [x, y] = cand[m];
          const d = (x - s0 - E[k]) / E[k];
          if (d > 1.5) break;
          const sub = best(k + 1, m);
          const c = d * d - 3 * (y - x) + sub[0];
          if (c < r[0]) r = [c, [m, ...sub[1]]];
        }
        memo.set(key, r);
        return r;
      };
      const [, path] = n > 1 ? best(0, -1) : [0, []];
      // align()'s cuts, each moved into the nearest silence if it sits inside speech
      const quiet = silences(wav, 0.15);
      const A = cuts.slice(1, -1).map((c) => {
        if (quiet.some(([x, y]) => c >= x && c <= y)) return c;
        const near = quiet.map(([x, y]) => (x + y) / 2).sort((x, y) => Math.abs(x - c) - Math.abs(y - c))[0];
        return near !== undefined && Math.abs(near - c) < 1.5 ? near : c;
      });
      // keep whichever set gives the most even speaking rate across scenes (a wrong cut makes one scene 15-28
      // letters/s and its neighbour slow): sum of squared log deviations from the median rate
      const spread = (cs: number[]) => {
        const b = [start, ...cs, end];
        const r = L.map((l: number, k: number) => l / Math.max(0.3, b[k + 1] - b[k]));
        const med = [...r].sort((x, y) => x - y)[Math.floor(r.length / 2)];
        return r.reduce((t: number, x: number) => t + Math.log(x / med) ** 2, 0);
      };
      let pick = A;
      if (path.length === n - 1) {
        const D = path.map((m) => (cand[m][0] + cand[m][1]) / 2);
        if (spread(D) < spread(A)) pick = D;
        console.log(`  scene cuts: aligner ${A.map((c) => c.toFixed(2)).join(', ')} (spread ${spread(A).toFixed(2)}) vs silence+length ${D.map((c) => c.toFixed(2)).join(', ')} (spread ${spread(D).toFixed(2)})`);
      }
      pick.forEach((c, k) => { cuts[k + 1] = c; });
    }
    // listen back: move any cut that split a scene's words to the neighbouring silence (scripts/verifycuts.ts)
    const gaps = silences(wav, 0.25).map(([a, b]) => (a + b) / 2);
    for (let round = 0; round < (process.env.CUT_CHECK === '0' ? 0 : 3); round++) {
      const pieces = cuts.slice(0, -1).map((c, k) => {
        const f = path.join(tmp, `v${round}-${k}.wav`);
        ff(['-i', wav, '-ss', String(c), '-to', String(cuts[k + 1]), '-ac', '1', '-ar', '16000', f]);
        return f;
      });
      let heard: string[];
      try {
        heard = [];
        for (const f of pieces) heard.push(await transcribe(f)); // one at a time: the free key is rate-limited
      } catch (e) {
        console.warn(`  cut check skipped: ${(e as Error).message}`);
        break;
      }
      let moved = 0;
      for (let k = 0; k < cuts.length - 2; k++) {
        const v = judge(heard[k], heard[k + 1], todo[k].s.narration, todo[k + 1].s.narration);
        if (!v) continue;
        const c = cuts[k + 1];
        const next = v > 0 ? [...gaps].reverse().find((g) => g < c - 0.1 && g > cuts[k] + 0.3) : gaps.find((g) => g > c + 0.1 && g < cuts[k + 2] - 0.3);
        if (next === undefined) continue;
        console.log(`  cut ${k + 1}|${k + 2} moved ${c.toFixed(2)} -> ${next.toFixed(2)} (heard "${(v > 0 ? heard[k].slice(-20) : heard[k + 1].slice(0, 20)).trim()}")`);
        cuts[k + 1] = next;
        moved++;
      }
      if (!moved) break;
    }
    console.log(`  take ${total.toFixed(1)}s, scene cuts at ${cuts.slice(1, -1).map((c) => c.toFixed(2)).join(', ')}`);
    for (const [k, {s: scene, i}] of todo.entries()) {
      const part = path.join(tmp, `scene${i}.wav`);
      ff(['-i', wav, '-ss', String(cuts[k]), '-to', String(cuts[k + 1]), '-af', TRIM, part]);
      const rel = `clips/${id}/audio/s${i + 1}-${Date.now()}.mp3`;
      const abs = path.join(root, 'public', rel);
      ff(['-i', part, '-ar', '48000', '-b:a', '160k', abs]);
      const d = dur(abs);
      scene.cues = sceneCues(scene.narration, abs);
      scene.audio = rel;
      delete scene.tail;
      scene.duration = Math.round((d + GAP.scene) * 100) / 100;
      console.log(`scene ${i + 1}: ${scene.duration}s`);
    }
  }
}

// Azure scene mode (default for azure): one request per scene, with the pacing rules written into the SSML:
// a <break> after every phrase as long as pacing.ts asks for, and numbers/terms a little slower. One take per
// scene keeps natural intonation across the sentence (per-phrase calls reset it); --phrases for the old mode.
if (opt.engine === 'azure' && !opt.phrases) {
  for (const [i, scene] of clip.scenes.entries()) {
    if (scene.audio) continue;
    const role = scene.voice === 'asker' ? 'asker' : 'narrator';
    const list = phrases(scene.narration);
    // Azure's Thai voices ignore most of a <break> and add ~1 s of their own around it, and <prosody> inside a
    // sentence adds pauses too. Measured instead: a comma gives ~0.55 s (Comma-exact 100 ms) and a full stop
    // ~0.9 s, a plain space a short natural beat. So short pause -> comma, long pause -> full stop, rest -> space;
    // voicecheck widens any number/term beat that comes out too short.
    const body =
      '<mstts:silence type="Comma-exact" value="100ms"/><mstts:silence type="Sentenceboundary-exact" value="400ms"/>' +
      `<prosody rate="${process.env.AZURE_RATE ?? '-12%'}">` +
      list
        .map((p, k) => xml(pronounce(p.text)) + (k === list.length - 1 ? '' : p.gapAfter >= GAP.long ? '. ' : p.gapAfter >= GAP.short ? ', ' : ' '))
        .join('') +
      '</prosody>';
    chars += list.reduce((a, p) => a + pronounce(p.text).length, 0);
    const raw = path.join(tmp, `s${i}.mp3`);
    await azure('', role, raw, 1, body);
    const part = path.join(tmp, `s${i}.wav`);
    ff(['-i', raw, '-af', TRIM, '-ar', '48000', '-ac', '1', part]);
    const rel = `clips/${id}/audio/s${i + 1}-${Date.now()}.mp3`;
    const abs = path.join(root, 'public', rel);
    ff(['-i', part, '-ar', '48000', '-b:a', '160k', abs]);
    scene.audio = rel;
    delete scene.tail;
    scene.cues = sceneCues(scene.narration, abs);
    scene.duration = Math.round((dur(abs) + GAP.scene) * 100) / 100;
    console.log(`scene ${i + 1} (${role}): ${scene.duration}s`);
  }
}

for (const [i, scene] of clip.scenes.entries()) {
  if (scene.audio) continue;
  const role = scene.voice === 'asker' ? 'asker' : 'narrator';
  const list = phrases(scene.narration);
  const pieces: string[] = [];
  const cues: {text: string; start: number; end: number}[] = [];
  let t = 0;
  for (const [j, ph] of list.entries()) {
    const text = pronounce(ph.text);
    chars += text.length;
    const rawF = path.join(tmp, `s${i}-${j}.mp3`);
    await engine(text, role, rawF, ph.slow ? SLOW : 1);
    const wav = path.join(tmp, `s${i}-${j}.wav`);
    ff(['-i', rawF, '-af', TRIM, '-ar', '48000', '-ac', '1', wav]);
    const d = dur(wav);
    cues.push({text: ph.text, start: Math.round(t * 100) / 100, end: Math.round((t + d) * 100) / 100});
    pieces.push(wav);
    t += d;
    if (ph.gapAfter > 0) {
      const sil = path.join(tmp, `s${i}-${j}-gap.wav`);
      ff(['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono', '-t', String(ph.gapAfter), sil]);
      pieces.push(sil);
      t += ph.gapAfter;
    }
  }
  const listF = path.join(tmp, `s${i}.txt`);
  fs.writeFileSync(listF, pieces.map((p) => `file '${p}'`).join('\n'));
  const rel = `clips/${id}/audio/s${i + 1}-${Date.now()}.mp3`;
  const abs = path.join(root, 'public', rel);
  ff(['-f', 'concat', '-safe', '0', '-i', listF, '-ar', '48000', '-b:a', '160k', abs]);
  scene.audio = rel;
  delete scene.tail;
  scene.cues = cues;
  scene.duration = Math.round((dur(abs) + GAP.scene) * 100) / 100; // breath between scenes
  fs.writeFileSync(file, JSON.stringify(clip, null, 2)); // keep finished scenes if a later one fails (e.g. Botnoi out of points)
  console.log(`scene ${i + 1} (${role}): ${scene.duration}s, ${list.length} phrases: ${list.map((p) => p.text).join(' | ')}`);
}
fs.rmSync(tmp, {recursive: true, force: true});

// let the final line breathe: hold the end card ~1 s after the last word so the clip never feels cut off
const lastScene = clip.scenes[clip.scenes.length - 1];
if (lastScene.audio && !lastScene.tail) {
  lastScene.duration = Math.round((lastScene.duration + 0.8) * 100) / 100;
  lastScene.tail = true;
}
fs.writeFileSync(file, JSON.stringify(clip, null, 2));
const total = clip.scenes.reduce((a: number, s: {duration?: number}) => a + (s.duration ?? 0), 0);
console.log(`voiced ${chars} characters with ${opt.engine}; clip length ${total.toFixed(1)}s`);

// Pacing standard (scripts/voicecheck.ts): every voiced scene is measured, small misses are repaired in place
// (gaps widened, fast scenes slowed), and anything still failing is listed; render.mjs refuses a failing clip.
const check = checkClip(id, true);
console.log(report(check));
if (!check.pass) process.exitCode = 1;
