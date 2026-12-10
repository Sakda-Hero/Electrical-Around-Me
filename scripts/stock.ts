// Free stock photos for the illustrative scenes of a clip (media scenes with real: false and no src).
//   npx tsx scripts/stock.ts <clipId> [--pick 2]
//
// Pixabay first (PIXABAY_API_KEY). Pexels is an optional fallback when PEXELS_API_KEY is set
// (Pexels paused new API keys in Dec 2026). Both licenses allow free
// commercial use without required attribution, but each API asks apps to credit the source, so the
// photographer and page are kept in scene.credit and printed for the post caption.
// Saves public/clips/<id>/s<n>-<source>-<photoId>.jpg (1080x1920 crop) and sets `src` + `credit`.
// --pick N takes the N-th result instead of the first, to swap an image you did not like
// (clear that scene's `src` first).
import fs from 'node:fs';
import path from 'node:path';
import {parseArgs} from 'node:util';

const root = path.resolve(import.meta.dirname, '..');
const {values: opt, positionals} = parseArgs({
  allowPositionals: true,
  options: {pick: {type: 'string', default: '1'}},
});
const id = positionals[0];
if (!id) {
  console.error('usage: npx tsx scripts/stock.ts <clipId> [--pick N]');
  process.exit(1);
}
const pick = Math.max(1, Number(opt.pick)) - 1;

type Hit = {url: string; credit: string; page: string; source: 'pexels' | 'pixabay'; photoId: string};

async function pexels(query: string): Promise<Hit | undefined> {
  const key = process.env.PEXELS_API_KEY;
  if (!key) return undefined;
  const u = new URL('https://api.pexels.com/v1/search');
  u.search = new URLSearchParams({query, orientation: 'portrait', per_page: '15'}).toString();
  const res = await fetch(u, {headers: {Authorization: key}});
  if (!res.ok) throw new Error(`Pexels ${res.status}: ${await res.text()}`);
  const {photos} = (await res.json()) as {
    photos: {id: number; url: string; photographer: string; src: {original: string}}[];
  };
  const p = photos[pick];
  if (!p) return undefined;
  // images.pexels.com resizes on the fly; ask for a 1080x1920 crop.
  return {
    url: `${p.src.original}?auto=compress&cs=tinysrgb&fit=crop&w=1080&h=1920`,
    credit: `${p.photographer} / Pexels`,
    page: p.url,
    source: 'pexels',
    photoId: String(p.id),
  };
}

async function pixabay(query: string): Promise<Hit | undefined> {
  const key = process.env.PIXABAY_API_KEY;
  if (!key) return undefined;
  const u = new URL('https://pixabay.com/api/');
  u.search = new URLSearchParams({
    key,
    q: query,
    image_type: 'photo',
    orientation: 'vertical',
    safesearch: 'true',
    per_page: '20',
  }).toString();
  const res = await fetch(u);
  if (!res.ok) throw new Error(`Pixabay ${res.status}: ${await res.text()}`);
  const {hits} = (await res.json()) as {hits: {id: number; pageURL: string; user: string; largeImageURL: string}[]};
  const h = hits[pick];
  if (!h) return undefined;
  // Pixabay forbids permanent hotlinking, so the file is downloaded (below) rather than linked.
  return {url: h.largeImageURL, credit: `${h.user} / Pixabay`, page: h.pageURL, source: 'pixabay', photoId: String(h.id)};
}

if (!process.env.PIXABAY_API_KEY && !process.env.PEXELS_API_KEY) {
  console.error('Set PIXABAY_API_KEY (PEXELS_API_KEY optional)');
  process.exit(1);
}

const file = path.join(root, 'clips', id, 'clip.json');
const clip = JSON.parse(fs.readFileSync(file, 'utf8'));
const dir = path.join(root, 'public', 'clips', id);
fs.mkdirSync(dir, {recursive: true});

for (const [i, scene] of clip.scenes.entries()) {
  if (scene.type !== 'media' || scene.real || scene.src) continue;
  const query = scene.stockQuery ?? scene.need;
  // Long queries often return nothing; retry with the first three words.
  const short = query.split(/\s+/).slice(0, 3).join(' ');
  const hit =
    (await pixabay(query)) ?? (await pexels(query)) ?? (await pixabay(short)) ?? (await pexels(short));
  if (!hit) {
    console.warn(`scene ${i + 1}: nothing for "${query}" (aiPrompt: ${scene.aiPrompt ?? '-'})`);
    continue;
  }
  const img = await fetch(hit.url);
  if (!img.ok) throw new Error(`download ${img.status}: ${hit.url}`);
  const name = `s${i + 1}-${hit.source}-${hit.photoId}.jpg`;
  fs.writeFileSync(path.join(dir, name), Buffer.from(await img.arrayBuffer()));
  scene.src = `clips/${id}/${name}`;
  scene.credit = `${hit.credit} ${hit.page}`;
  console.log(`scene ${i + 1}: ${scene.src}  (${scene.credit})`);
}

fs.writeFileSync(file, JSON.stringify(clip, null, 2) + '\n');
