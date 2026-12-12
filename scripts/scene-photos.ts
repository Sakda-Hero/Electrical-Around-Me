// Real photos for the cartoon template: a background that matches each scene's situation (scene.bgQuery) and
// a photo of the example or demonstration the narration talks about (scene.photoQuery).
//   npx tsx scripts/scene-photos.ts <clipId> [--redo bg3,ph2] [--pick bg3=2,ph2=4]
//
// Sources, in order:
//   1. Freepik free (non-premium) photos. Free Freepik content may be used commercially, including on social
//      media, as long as the author is credited ("Image by <author> on Freepik"). Two ways in:
//      - scripts/freepik-picks.json: query -> candidates found with the Magnific/Freepik stock_search connector
//        (only free, non-premium photos with no readable brand logo go in this file);
//      - the Freepik API, when FREEPIK_API_KEY is set (filters to free photos only).
//      "fp:<freepik id>" as bgQuery/photoQuery reuses one exact Freepik photo from the picks file.
//   2. Pixabay (PIXABAY_API_KEY), Pixabay Content License: free for commercial use, attribution not required.
//   "id:<pixabay id>" reuses one exact Pixabay photo.
// Every photo is credited in CREDITS.md and scene.bg/photo.credit, and downloaded to
// public/clips/<id>/bg-s<n>-<source><photoId>.jpg / ph-s<n>-... (no hotlinking).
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
const fpKey = process.env.FREEPIK_API_KEY;
const redo = new Set(opt.redo.split(',').filter(Boolean));
const pick = Object.fromEntries(opt.pick.split(',').filter(Boolean).map((p) => p.split('=')).map(([k, v]) => [k, Number(v) - 1]));

// one search result, whatever the source; id is "fp123" or "px123" so ids from both never collide
type Hit = {id: string; page: string; credit: string; url: string};
type Pick = {id: number | string; title?: string; author: string; page: string; url: string; orientation?: string; premium?: boolean};

const picksFile = path.join(root, 'scripts', 'freepik-picks.json');
const picks: Record<string, Pick[]> = fs.existsSync(picksFile) ? JSON.parse(fs.readFileSync(picksFile, 'utf8')) : {};
const fpHit = (p: Pick): Hit => ({id: `fp${p.id}`, page: p.page, url: p.url, credit: `Image by ${p.author} on Freepik ${p.page}`});

async function freepik(q: string, orientation: 'vertical' | 'horizontal' | 'all'): Promise<Hit[]> {
  if (q.startsWith('fp:')) {
    const p = Object.values(picks).flat().find((x) => String(x.id) === q.slice(3));
    if (!p) throw new Error(`${q} is not in scripts/freepik-picks.json`);
    return [fpHit(p)];
  }
  if (picks[q]?.length) {
    const free = picks[q].filter((p) => !p.premium);
    const want = orientation === 'vertical' ? 'portrait' : orientation === 'horizontal' ? 'landscape' : '';
    // prefer the orientation the slot needs, but keep the rest as fallbacks
    return [...free.filter((p) => !want || p.orientation === want), ...free.filter((p) => want && p.orientation !== want)].map(fpHit);
  }
  if (!fpKey || q.startsWith('id:')) return [];
  const u = new URL('https://api.freepik.com/v1/resources');
  u.search = new URLSearchParams({
    term: q,
    limit: '20',
    order: 'relevance',
    'filters[content_type][photo]': '1',
    'filters[license][freemium]': '1',
    ...(orientation === 'vertical' ? {'filters[orientation][portrait]': '1'} : orientation === 'horizontal' ? {'filters[orientation][landscape]': '1'} : {}),
  }).toString();
  const res = await fetch(u, {headers: {'x-freepik-api-key': fpKey, 'Accept-Language': 'en-US'}});
  if (!res.ok) throw new Error(`Freepik ${res.status}: ${await res.text()}`);
  type R = {id: number; url: string; author: {name: string}; image: {source: {url: string}}; licenses?: {type: string}[]};
  const data = ((await res.json()) as {data: R[]}).data ?? [];
  return data
    .filter((r) => !r.licenses || r.licenses.every((l) => l.type === 'freemium'))
    .map((r) => ({id: `fp${r.id}`, page: r.url, url: r.image.source.url, credit: `Image by ${r.author.name} on Freepik ${r.url}`}));
}

const cache = new Map<string, Hit[]>();
async function search(q: string, orientation: 'vertical' | 'horizontal' | 'all'): Promise<Hit[]> {
  const fp = await freepik(q, orientation);
  return fp.length ? fp : pixabay(q, orientation);
}

type PxHit = {id: number; pageURL: string; user: string; largeImageURL: string};
async function pixabay(q: string, orientation: 'vertical' | 'horizontal' | 'all'): Promise<Hit[]> {
  const k = `${q}|${orientation}`;
  if (cache.has(k)) return cache.get(k)!;
  if (!key) throw new Error(`no Freepik result for "${q}" and PIXABAY_API_KEY is not set`);
  const u = new URL('https://pixabay.com/api/');
  // "id:<pixabay id>" reuses one exact photo (e.g. the same bedroom in two scenes)
  const params: Record<string, string> = q.startsWith('id:')
    ? {key: key!, id: q.slice(3)}
    : {key: key!, q, image_type: 'photo', orientation, safesearch: 'true', per_page: '20', order: 'popular'};
  u.search = new URLSearchParams(params).toString();
  const res = await fetch(u);
  if (!res.ok) throw new Error(`Pixabay ${res.status}: ${await res.text()}`);
  const raw = ((await res.json()) as {hits: PxHit[]}).hits;
  let hits: Hit[] = raw.map((h) => ({id: `px${h.id}`, page: h.pageURL, url: h.largeImageURL, credit: `${h.user} / Pixabay ${h.pageURL}`}));
  // a portrait background needs a vertical photo; fall back to any orientation if there is none
  if (!hits.length && orientation !== 'all') hits = await pixabay(q, 'all');
  cache.set(k, hits);
  return hits;
}

const file = path.join(root, 'clips', id, 'clip.json');
const clip = JSON.parse(fs.readFileSync(file, 'utf8'));
const dir = path.join(root, 'public', 'clips', id);
fs.mkdirSync(dir, {recursive: true});
const used = new Set<string>();
const credits: string[] = [];

for (const [i, s] of clip.scenes.entries()) {
  for (const kind of ['bg', 'ph'] as const) {
    const q = kind === 'bg' ? s.bgQuery : s.photoQuery;
    const field = kind === 'bg' ? 'bg' : 'photo';
    const tag = `${kind}${i + 1}`;
    if (!q) continue;
    if (s[field] && !redo.has(tag)) {
      // old files are named <kind>-s<n>-<pixabay id>.jpg, new ones <kind>-s<n>-<fp|px><id>.jpg
      const m = String(s[field].src).match(/-([a-z]*)(\d+)\.jpg$/);
      if (m) used.add(`${m[1] || 'px'}${m[2]}`);
      credits.push(`- scene ${i + 1} ${field}: ${s[field].credit}`);
      continue;
    }
    const hits = await search(q, kind === 'bg' ? 'vertical' : 'horizontal');
    // don't show the same photo twice in one clip
    const free = /^(id|fp):/.test(q) ? hits : hits.filter((h) => !used.has(h.id));
    const h = free[pick[tag] ?? 0] ?? hits[0];
    if (!h) {
      console.warn(`  ${tag}: nothing for "${q}"`);
      continue;
    }
    used.add(h.id);
    const name = `${kind}-s${i + 1}-${h.id}.jpg`;
    // reuse a copy already downloaded for any clip (same photo id; older Pixabay files carry the bare number), else download with backoff on 429
    const ids = [h.id, h.id.replace(/^px/, '')];
    const cached = fs
      .readdirSync(path.join(root, 'public', 'clips'))
      .flatMap((c) => {
        const d = path.join(root, 'public', 'clips', c);
        return fs.statSync(d).isDirectory() ? fs.readdirSync(d).filter((f) => ids.some((x) => f.endsWith(`-${x}.jpg`))).map((f) => path.join(d, f)) : [];
      })[0];
    let bytes: Buffer;
    if (cached) bytes = fs.readFileSync(cached);
    else {
      let img = await fetch(h.url);
      for (let t = 1; img.status === 429 && t <= 5; t++) {
        await new Promise((r) => setTimeout(r, 15000 * t));
        img = await fetch(h.url);
      }
      if (!img.ok) throw new Error(`download ${h.url}: ${img.status}`);
      bytes = Buffer.from(await img.arrayBuffer());
    }
    for (const old of fs.readdirSync(dir).filter((f) => f.startsWith(`${kind}-s${i + 1}-`))) fs.unlinkSync(path.join(dir, old));
    fs.writeFileSync(path.join(dir, name), bytes);
    s[field] = {src: `clips/${id}/${name}`, credit: h.credit};
    credits.push(`- scene ${i + 1} ${field}: ${s[field].credit}`);
    console.log(`  ${tag}: "${q}" -> ${h.page}`);
  }
}
fs.writeFileSync(file, JSON.stringify(clip, null, 2) + '\n');
// drop photo files no scene uses any more (a split scene can still point at its neighbour's bg-s<n> file,
// so files are only removed once nothing references them)
const inUse = new Set(clip.scenes.flatMap((s: {bg?: {src: string}; photo?: {src: string}}) => [s.bg?.src, s.photo?.src]).filter(Boolean).map((src: string) => path.basename(src)));
for (const f of fs.readdirSync(dir).filter((f) => /^(bg|ph)-s\d+-.*\.jpg$/.test(f) && !inUse.has(f))) fs.unlinkSync(path.join(dir, f));

// CREDITS.md keeps one section per clip, replaced on every run
const cf = path.join(root, 'CREDITS.md');
let md = fs.existsSync(cf)
  ? fs.readFileSync(cf, 'utf8')
  : '# Photo credits\n';
const header =
  '# Photo credits\n\nScene photos come from Freepik (free, non-premium photos; free Freepik content may be used commercially ' +
  'and on social media with attribution, given below as "Image by <author> on Freepik") and from Pixabay under the Pixabay ' +
  'Content License (free for commercial use, attribution not required; credited here anyway).\n';
md = md.replace(/^# Photo credits\n[\s\S]*?(?=\n## |$)/, header);
md = md.replace(new RegExp(`\\n## ${id}\\n[\\s\\S]*?(?=\\n## |$)`), '');
md = md.trimEnd() + `\n\n## ${id}\n${credits.join('\n')}\n`;
fs.writeFileSync(cf, md);
