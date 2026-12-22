// Re-cut scenes k..n of a clip from its saved whole-clip take, when tts.ts put a scene cut at the wrong silence.
//   npx tsx scripts/recut.ts <clipId> <take.mp3 under the clip's audio folder> <scene:start-end> [<scene:start-end> ...]
// Times are seconds in the take. Cues are rebuilt and the pacing standard is applied, as tts.ts does.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {GAP} from './pacing';
import {sceneCues, checkClip, report} from './voicecheck';

const [id, take, ...cuts] = process.argv.slice(2);
const root = path.resolve(import.meta.dirname, '..');
const file = path.join(root, 'clips', id, 'clip.json');
const clip = JSON.parse(fs.readFileSync(file, 'utf8'));
const TRIM = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.06,areverse';
for (const c of cuts) {
  const [, n, a, b] = c.match(/^(\d+):([\d.]+)-([\d.]+)$/)!;
  const s = clip.scenes[Number(n) - 1];
  const rel = `clips/${id}/audio/s${n}-${Date.now()}.mp3`;
  const abs = path.join(root, 'public', rel);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', a, '-to', b, '-i', path.join(root, 'public', 'clips', id, 'audio', take), '-af', TRIM, '-ar', '48000', '-b:a', '160k', abs]);
  const d = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', abs]).toString());
  s.audio = rel;
  s.cues = sceneCues(s.narration, abs);
  s.duration = Math.round((d + GAP.scene + (s.tail ? 0.8 : 0)) * 100) / 100;
}
fs.writeFileSync(file, JSON.stringify(clip, null, 2));
const check = checkClip(id, true);
console.log(report(check));
if (!check.pass) process.exitCode = 1;
