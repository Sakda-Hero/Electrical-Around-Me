// npm run render -- <clipId>   -> out/<clipId>.mp4 (1080x1920, H.264 + AAC, fits all 4 platforms)
import {execFileSync} from 'node:child_process';
const id = process.argv[2];
if (!id) { console.error('usage: npm run render -- <clipId>'); process.exit(1); }
const args = ['remotion', 'render', 'src/Root.tsx', 'Clip', `out/${id}.mp4`, `--props=clips/${id}/clip.json`, '--codec=h264', '--audio-codec=aac'];
if (process.env.CHROME_PATH) args.push(`--browser-executable=${process.env.CHROME_PATH}`);
execFileSync('npx', args, {stdio: 'inherit'});
