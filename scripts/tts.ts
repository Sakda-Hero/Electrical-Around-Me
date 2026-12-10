// Thai voiceover for a clip, one audio file per scene, using Google Cloud TTS (Chirp 3 HD).
//   npx tsx scripts/tts.ts <clipId> [voiceName]
// Needs GOOGLE_TTS_API_KEY. Writes public/clips/<id>/audio/sN.mp3 and fills `audio` + `duration` in clip.json.
// Only scenes without audio are synthesized, so a revision re-voices just the changed sentences.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {pronounce} from './pronounce';

const root = path.resolve(import.meta.dirname, '..');
const [id, voice = 'th-TH-Chirp3-HD-Achernar'] = process.argv.slice(2);
const key = process.env.GOOGLE_TTS_API_KEY;
if (!id || !key) {
  console.error('usage: GOOGLE_TTS_API_KEY=... npx tsx scripts/tts.ts <clipId> [voiceName]');
  process.exit(1);
}

const file = path.join(root, 'clips', id, 'clip.json');
const clip = JSON.parse(fs.readFileSync(file, 'utf8'));
const audioDir = path.join(root, 'public', 'clips', id, 'audio');
fs.mkdirSync(audioDir, {recursive: true});

let chars = 0;
for (const [i, scene] of clip.scenes.entries()) {
  if (scene.audio) continue;
  const text = pronounce(scene.narration);
  chars += text.length;
  const res = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${key}`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      input: {text},
      voice: {languageCode: 'th-TH', name: voice},
      audioConfig: {audioEncoding: 'MP3', sampleRateHertz: 48000},
    }),
  });
  if (!res.ok) throw new Error(`TTS failed for scene ${i + 1}: ${res.status} ${await res.text()}`);
  const {audioContent} = (await res.json()) as {audioContent: string};
  const rel = `clips/${id}/audio/s${i + 1}-${Date.now()}.mp3`;
  const abs = path.join(root, 'public', rel);
  fs.writeFileSync(abs, Buffer.from(audioContent, 'base64'));
  const secs = Number(
    execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', abs]).toString().trim(),
  );
  scene.audio = rel;
  scene.duration = Math.round((secs + 0.25) * 100) / 100; // short breath between scenes
  console.log(`scene ${i + 1}: ${scene.duration}s`);
}

fs.writeFileSync(file, JSON.stringify(clip, null, 2));
const total = clip.scenes.reduce((a: number, s: {duration?: number}) => a + (s.duration ?? 0), 0);
console.log(`voiced ${chars} characters; clip length ${total.toFixed(1)}s`);
