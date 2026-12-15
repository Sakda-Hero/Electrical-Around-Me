// npm run render -- <clipId> [--force]   -> out/<clipId>.mp4 (1080x1920, H.264 + AAC, fits all 4 platforms)
// Channel standard: every clip leaves here at -14 LUFS integrated, -1 dBTP peak (two-pass loudnorm), x264 CRF 23, faststart.
// The voiceover must pass the pacing standard first (scripts/voicecheck.ts); --force renders anyway (drafts only).
import {execFileSync, spawnSync} from 'node:child_process';
const id = process.argv[2];
if (!id) { console.error('usage: npm run render -- <clipId> [--force]'); process.exit(1); }
try {
  execFileSync('npx', ['tsx', 'scripts/voicecheck.ts', id], {stdio: 'inherit'});
} catch {
  if (!process.argv.includes('--force')) {
    console.error(`\n${id}: voiceover fails the pacing standard. Run: npx tsx scripts/voicecheck.ts ${id} --fix  (or re-voice the scenes it lists)`);
    process.exit(1);
  }
  console.warn('--force: rendering a clip that fails the pacing standard (draft only, do not publish)');
}
const raw = `out/${id}.raw.mp4`;
const args = ['remotion', 'render', 'src/Root.tsx', 'Clip', raw, `--props=clips/${id}/clip.json`, '--codec=h264', '--audio-codec=aac'];
if (process.env.CHROME_PATH) args.push(`--browser-executable=${process.env.CHROME_PATH}`);
execFileSync('npx', args, {stdio: 'inherit'});

// loudness: measure, then normalise linearly to the channel target so every clip plays at the same level
const TARGET = {I: -14, TP: -1, LRA: 11};
const probe = spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-i', raw, '-vn', '-af', `loudnorm=I=${TARGET.I}:TP=${TARGET.TP}:LRA=${TARGET.LRA}:print_format=json`, '-f', 'null', '-'], {encoding: 'utf8'}).stderr;
const m = JSON.parse((probe.match(/\{[^{}]*"input_i"[^{}]*\}/) ?? ['{}'])[0]);
let af = `loudnorm=I=${TARGET.I}:TP=${TARGET.TP}:LRA=${TARGET.LRA}`;
if (m.input_i) af += `:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
execFileSync('ffmpeg', ['-nostdin', '-y', '-loglevel', 'error', '-i', raw, '-af', `${af},aresample=48000`, '-c:v', 'libx264', '-crf', process.env.CRF ?? '23', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', `out/${id}.mp4`], {stdio: 'inherit'});
console.log(`out/${id}.mp4: ${TARGET.I} LUFS, CRF ${process.env.CRF ?? 23}`);
