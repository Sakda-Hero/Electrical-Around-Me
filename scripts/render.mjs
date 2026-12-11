// npm run render -- <clipId> [--force]   -> out/<clipId>.mp4 (1080x1920, H.264 + AAC, fits all 4 platforms)
// The voiceover must pass the pacing standard first (scripts/voicecheck.ts); --force renders anyway (drafts only).
import {execFileSync} from 'node:child_process';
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
const args = ['remotion', 'render', 'src/Root.tsx', 'Clip', `out/${id}.mp4`, `--props=clips/${id}/clip.json`, '--codec=h264', '--audio-codec=aac'];
if (process.env.CHROME_PATH) args.push(`--browser-executable=${process.env.CHROME_PATH}`);
execFileSync('npx', args, {stdio: 'inherit'});
