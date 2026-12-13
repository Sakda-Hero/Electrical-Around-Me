// Check the scene cuts of a whole-clip take by listening back: each cut piece is transcribed
// (gemini-3.5-transcribe, free key) and compared with its script. If a piece ends with the next scene's opening
// words, its cut was too late; if it starts with the previous scene's closing words, too early. The cut then
// moves to the neighbouring silence and the pieces are checked again (at most 3 rounds).
// Silences alone cannot tell a dramatic pause inside a scene ("แต่ <short pause>") from a scene boundary:
// Gemini makes both about a second long.
import fs from 'node:fs';
import {pronounce} from './pronounce';

const letters = (t: string) =>
  pronounce(t.replace(/<[^>]+>/g, ' ')).replace(/[^ก-ฮะาำเ-ไa-z]/gi, '');

// several models can transcribe; each has its own free quota and they are often busy (503), so try them in turn
const ASR_MODELS = ['gemini-3.5-transcribe', 'gemini-3.7-flash', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash'];
export async function transcribe(file: string): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set');
  const data = fs.readFileSync(file).toString('base64');
  for (let round = 0; round < 3; round++) {
    for (const model of ASR_MODELS) {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json', 'x-goog-api-key': key},
        body: JSON.stringify({
          contents: [{parts: [{inline_data: {mime_type: 'audio/wav', data}}, {text: 'Transcribe this Thai audio exactly. Output only the transcript.'}]}],
          generationConfig: {temperature: 0},
        }),
      });
      if (res.status === 503 || res.status === 429) continue;
      if (!res.ok) throw new Error(`transcribe ${model} ${res.status}`);
      const b = (await res.json()) as {candidates: {content: {parts: {text?: string; thought?: boolean}[]}}[]};
      return b.candidates[0].content.parts.filter((p) => !p.thought).map((p) => p.text ?? '').join('');
    }
    await new Promise((r) => setTimeout(r, 15000));
  }
  throw new Error('transcribe: every model busy or out of quota');
}

// -1: cut k (between piece k and k+1) is too early, +1: too late, 0: fine
export function judge(heardK: string, heardNext: string, scriptK: string, scriptNext: string): number {
  const hk = letters(heardK), hn = letters(heardNext), sk = letters(scriptK), sn = letters(scriptNext);
  // piece k ends with the opening of scene k+1 (a word or more, e.g. "แต่"), which is not how scene k ends: too late
  for (let m = Math.min(16, sn.length); m >= 2; m--) {
    const w = sn.slice(0, m);
    if (hk.endsWith(w) && !sk.endsWith(w)) return 1;
  }
  // piece k ends with a stretch from the opening of scene k+1 (several words moved over)
  const N = 7;
  const tailK = hk.slice(-N);
  if (tailK.length === N && sn.slice(0, 40).includes(tailK) && !sk.slice(-N * 2).includes(tailK)) return 1;
  const headN = hn.slice(0, N);
  if (headN.length === N && sk.slice(-40).includes(headN) && !sn.slice(0, N * 2).includes(headN)) return -1;
  // piece k+1 starts with the end of scene k, which is not how scene k+1 opens: too early
  for (let m = Math.min(16, sk.length); m >= 2; m--) {
    const w = sk.slice(-m);
    if (hn.startsWith(w) && !sn.startsWith(w)) return -1;
  }
  return 0;
}
