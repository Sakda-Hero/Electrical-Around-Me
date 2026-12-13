// Quiet lead-in before the opening line: the owner heard the first word cut off when a clip starts speaking at
// frame 0 (players and feeds fade the sound in). Pads scene 1's audio with LEAD seconds of silence and shifts its
// cues. Run after voicecheck --fix (which trims scene edges); safe to run twice (scene.leadIn records it).
//   npx tsx scripts/leadin.ts <clipId> [seconds=0.5]
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const id = process.argv[2];
const LEAD = Number(process.argv[3] ?? 0.5);
if (!id) { console.error('usage: npx tsx scripts/leadin.ts <clipId> [seconds]'); process.exit(1); }
const file = path.join(root, 'clips', id, 'clip.json');
const clip = JSON.parse(fs.readFileSync(file, 'utf8'));
const s = clip.scenes[0];
if (!s?.audio) { console.error(`${id}: scene 1 has no audio yet`); process.exit(1); }
const add = Math.round((LEAD - (s.leadIn ?? 0)) * 100) / 100;
if (add <= 0) { console.log(`${id}: lead-in already ${s.leadIn}s`); process.exit(0); }
const src = path.join(root, 'public', s.audio);
const rel = s.audio.replace(/(\.lead)?\.mp3$/, '.lead.mp3');
const out = path.join(root, 'public', rel);
const tmp = out + '.tmp.mp3';
execFileSync('ffmpeg', ['-nostdin', '-y', '-loglevel', 'error', '-i', src, '-af', `adelay=${Math.round(add * 1000)}:all=1`, '-ar', '48000', '-b:a', '160k', tmp]);
fs.renameSync(tmp, out);
s.audio = rel;
s.leadIn = LEAD;
s.duration = Math.round((s.duration + add) * 100) / 100;
for (const c of s.cues ?? []) { c.start = Math.round((c.start + add) * 100) / 100; c.end = Math.round((c.end + add) * 100) / 100; }
fs.writeFileSync(file, JSON.stringify(clip, null, 2));
console.log(`${id}: ${LEAD}s quiet before the opening line`);
