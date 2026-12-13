// Listen-back check: transcribe each scene's voiceover and compare it with what the script asked for.
//   npx tsx scripts/listenback.ts <clipId> [--json]
// Uses gemini-3.5-transcribe (GEMINI_API_KEY; override with TRANSCRIBE_MODEL). Free tier, no Botnoi points.
// For each scene it prints the expected reading (narration after pronounce.ts) and what was heard, plus a
// letter-level similarity. Scenes under 0.85 are listed as "listen" so a person (or the next thread) checks the
// word before any Botnoi point is spent on a retake. Exit code 1 when any scene is flagged.
import fs from 'node:fs';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {pronounce} from './pronounce';
import {phrases} from './pacing';

const root = path.resolve(import.meta.dirname, '..');
const {values: opt, positionals} = parseArgs({allowPositionals: true, options: {json: {type: 'boolean', default: false}, file: {type: 'string'}, text: {type: 'string'}}});
const MODEL = process.env.TRANSCRIBE_MODEL ?? 'gemini-3.5-transcribe';
const key = process.env.GEMINI_API_KEY;
if (!key) throw new Error('GEMINI_API_KEY is not set');

async function transcribe(file: string): Promise<string> {
  const data = fs.readFileSync(file).toString('base64');
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${key}`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        contents: [{parts: [
          {text: 'Transcribe this Thai speech exactly as heard, word for word, in Thai script. Write numbers and English letters the way they are spoken, in Thai words. Output only the transcript.'},
          {inline_data: {mime_type: 'audio/mpeg', data}},
        ]}],
      }),
    });
    if ((res.status === 429 || res.status === 503) && attempt < 4) { await new Promise((r) => setTimeout(r, 8000 * attempt)); continue; }
    if (!res.ok) throw new Error(`transcribe ${res.status}: ${await res.text()}`);
    const j = (await res.json()) as {candidates?: {content?: {parts?: {text?: string}[]}}[]};
    return (j.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('').trim();
  }
}

// compare on base letters only (no spaces, punctuation, vowel/tone marks), like voicecheck's rate measure
const norm = (s: string) => s.normalize('NFC').replace(/[^ก-ฮะ-ๅa-z0-9]/gi, '').toLowerCase();
function similarity(a: string, b: string) {
  const x = norm(a), y = norm(b);
  if (!x.length && !y.length) return 1;
  let prev = Array.from({length: y.length + 1}, (_, k) => k);
  for (let i = 1; i <= x.length; i++) {
    const cur = [i];
    for (let k = 1; k <= y.length; k++) cur[k] = Math.min(prev[k] + 1, cur[k - 1] + 1, prev[k - 1] + (x[i - 1] === y[k - 1] ? 0 : 1));
    prev = cur;
  }
  return 1 - prev[y.length] / Math.max(x.length, y.length);
}

if (opt.file) {
  const heard = await transcribe(opt.file);
  console.log(`heard: ${heard}`);
  if (opt.text) console.log(`similarity ${similarity(pronounce(opt.text), heard).toFixed(2)}`);
  process.exit(0);
}

const id = positionals[0];
if (!id) { console.error('usage: npx tsx scripts/listenback.ts <clipId> | --file a.mp3 [--text "..."]'); process.exit(1); }
const clip = JSON.parse(fs.readFileSync(path.join(root, 'clips', id, 'clip.json'), 'utf8'));
const rows: {scene: number; expected: string; heard: string; score: number}[] = [];
for (const [i, s] of clip.scenes.entries()) {
  if (!s.audio) continue;
  const expected = phrases(s.narration).map((p) => pronounce(p.text)).join(' ');
  const heard = await transcribe(path.join(root, 'public', s.audio));
  const score = similarity(expected, heard);
  rows.push({scene: i + 1, expected, heard, score});
  if (!opt.json) console.log(`${score < 0.85 ? 'LISTEN' : 'ok    '} s${i + 1} ${score.toFixed(2)}\n  script: ${expected}\n  heard:  ${heard}`);
}
if (opt.json) console.log(JSON.stringify(rows, null, 2));
fs.writeFileSync(path.join(root, 'out', `${id}.listenback.json`), JSON.stringify(rows, null, 2));
process.exit(rows.some((r) => r.score < 0.85) ? 1 : 0);
