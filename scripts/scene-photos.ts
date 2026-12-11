// Real photos for the cartoon template: a background that matches each scene's situation (scene.bgQuery) and
// a photo of the example or demonstration the narration talks about (scene.photoQuery).
//   npx tsx scripts/scene-photos.ts <clipId> [--redo bg3,ph2] [--pick bg3=2,ph2=4]
//
// Source: Pixabay (PIXABAY_API_KEY). Pixabay Content License: free for commercial use, no attribution
// required, no selling unaltered copies; we still credit every photo in CREDITS.md and in scene.bg/photo.credit.
// Photos are downloaded (Pixabay forbids hotlinking) to public/clips/<id>/bg-s<n>-<photoId>.jpg / ph-s<n>-...
// Scenes that already have bg/photo are skipped unless listed in --redo; --pick takes the N-th search result.
import fs from 'node:fs';
import path from 'node:path';
import {parseArgs} from 'node:util';

const root = path.resolve(import.meta.dirname, '..');
const {values: opt, positionals} = parseArgs({
  allowPositionals: true,
  options: {redo: {type: 'string', default: ''}, pick: {type: 'string', default: ''}},
});
const id = positionals[0];
if (!id) {
  console.error('usage: npx tsx scripts/scene-photos.ts <clipId> [--redo bg3,ph2] [--pick bg3=2]');
  process.exit(1);
}
const key = process.env.PIXABAY_API_KEY;
if (!key) throw new Error('PIXABAY_API_KEY is not set');
const redo = new Set(opt.redo.split(',').filter(Boolean));
const pick = Object.fromEntries(opt.pick.split(',').filter(Boolean).map((p) => p.split('=')).map(([k, v]) => [k, Number(v) - 1]));

type Hit = {id: number; pageURL: string; user: string; largeImageURL: string; imageWidth: number; imageHeight: number};
const cache = new Map<string, Hit[]>();
async function search(q: string, orientation: 'vertical' | 'horizontal' | 'all'): Promise<Hit[]> {
  const k = `${q}|${orientation}`;
  if (cache.has(k)) return cache.get(k)!;
  const u = new URL('https://pixabay.com/api/');
  // "id:<pixabay id>" reuses one exact photo (e.g. the same bedroom in two scenes)
  const params: Record<string, string> = q.startsWith('id:')
    ? {key: key!, id: q.slice(3)}
    : {key: key!, q, image_type: 'photo', orientation, safesearch: 'true', per_page: '20', order: 'popular'};
  u.search = new URLSearchParams(params).toString();
  const res = await fetch(u);
  if (!res.ok) throw new Error(`Pixabay ${res.status}: ${await res.text()}`);
  let hits = ((await res.json()) as {hits: Hit[]}).hits;
  // a portrait background needs a vertical photo; fall back to any orientation if there is none
  if (!hits.length && orientation !== 'all') hits = await search(q, 'all');
  cache.set(k, hits);
  return hits;
}

const file = path.join(root, 'clips', id, 'clip.json');
const clip = JSON.parse(fs.readFileSync(file, 'utf8'));
const dir = path.join(root, 'public', 'clips', id);
fs.mkdirSync(dir, {recursive: true});
const used = new Set<number>();
const credits: string[] = [];

for (const [i, s] of clip.scenes.entries()) {
  for (const kind of ['bg', 'ph'] as const) {
    const q = kind === 'bg' ? s.bgQuery : s.photoQuery;
    const field = kind === 'bg' ? 'bg' : 'photo';
    const tag = `${kind}${i + 1}`;
    if (!q) continue;
    if (s[field] && !redo.has(tag)) {
      used.add(Number(String(s[field].src).match(/-(\d+)\.jpg$/)?.[1]));
      credits.push(`- scene ${i + 1} ${field}: ${s[field].credit}`);
      continue;
    }
    const hits = await search(q, kind === 'bg' ? 'vertical' : 'horizontal');
    // don't show the same photo twice in one clip
    const free = q.startsWith('id:') ? hits : hits.filter((h) => !used.has(h.id));
    const h = free[pick[tag] ?? 0] ?? hits[0];
    if (!h) {
      console.warn(`  ${tag}: nothing for "${q}"`);
      continue;
    }
    used.add(h.id);
    const name = `${kind}-s${i + 1}-${h.id}.jpg`;
    // reuse a copy already downloaded for any clip (same Pixabay id), else download with backoff on 429
    const cached = fs
      .readdirSync(path.join(root, 'public', 'clips'))
      .flatMap((c) => {
        const d = path.join(root, 'public', 'clips', c);
        return fs.statSync(d).isDirectory() ? fs.readdirSync(d).filter((f) => f.endsWith(`-${h.id}.jpg`)).map((f) => path.join(d, f)) : [];
      })[0];
    let bytes: Buffer;
    if (cached) bytes = fs.readFileSync(cached);
    else {
      let img = await fetch(h.largeImageURL);
      for (let t = 1; img.status === 429 && t <= 5; t++) {
        await new Promise((r) => setTimeout(r, 15000 * t));
        img = await fetch(h.largeImageURL);
      }
      if (!img.ok) throw new Error(`download ${h.largeImageURL}: ${img.status}`);
      bytes = Buffer.from(await img.arrayBuffer());
    }
    for (const old of fs.readdirSync(dir).filter((f) => f.startsWith(`${kind}-s${i + 1}-`))) fs.unlinkSync(path.join(dir, old));
    fs.writeFileSync(path.join(dir, name), bytes);
    s[field] = {src: `clips/${id}/${name}`, credit: `${h.user} / Pixabay ${h.pageURL}`};
    credits.push(`- scene ${i + 1} ${field}: ${s[field].credit}`);
    console.log(`  ${tag}: "${q}" -> ${h.pageURL}`);
  }
}
fs.writeFileSync(file, JSON.stringify(clip, null, 2) + '\n');

// CREDITS.md keeps one section per clip, replaced on every run
const cf = path.join(root, 'CREDITS.md');
let md = fs.existsSync(cf)
  ? fs.readFileSync(cf, 'utf8')
  : '# Photo credits\n\nScene photos are from Pixabay under the Pixabay Content License (free for commercial use, attribution not required; credited here anyway).\n';
md = md.replace(new RegExp(`\\n## ${id}\\n[\\s\\S]*?(?=\\n## |$)`), '');
md = md.trimEnd() + `\n\n## ${id}\n${credits.join('\n')}\n`;
fs.writeFileSync(cf, md);
