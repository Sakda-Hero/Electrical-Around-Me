// Post texts per platform. Claude writes clips/<id>/captions.json (wording only, no links); this module adds the
// links from the product catalog and the photo credits, so a link or credit is never invented or dropped.
import fs from 'node:fs';
import path from 'node:path';
import {REPO_ROOT} from './store';
import {readClipFile} from './repo';
import {productById, linkFor} from './products';
import type {Captions, Platform} from './types';

export const captionsFile = (id: string) => path.join(REPO_ROOT, 'clips', id, 'captions.json');

export function readCaptions(id: string): Captions | null {
  try {
    return JSON.parse(fs.readFileSync(captionsFile(id), 'utf8'));
  } catch {
    return null;
  }
}

export function writeCaptions(id: string, c: Captions) {
  fs.writeFileSync(captionsFile(id), JSON.stringify(c, null, 2));
}

// Fallback when Claude has not written captions.json yet: the clip's own caption + hashtags everywhere.
function fallback(id: string): Captions {
  const clip = readClipFile(id) as any;
  const base = `${clip?.caption ?? clip?.title ?? id}`;
  return {youtube: {title: `${clip?.title ?? id} #shorts`, description: base}, tiktok: base, facebook: base, instagram: base, hashtags: clip?.hashtags ?? []};
}

function credits(id: string): string | undefined {
  const clip = readClipFile(id) as any;
  if (!clip) return undefined;
  const names = new Set<string>();
  // "guvo59 / Pixabay https://pixabay.com/..." -> "guvo59 / Pixabay": names only, links make captions look spammy
  for (const s of clip.scenes ?? [])
    for (const c of [s.bg?.credit, s.photo?.credit, s.reaction?.credit, s.credit]) if (c) names.add(String(c).replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim());
  return names.size ? `ภาพประกอบ: ${[...names].slice(0, 8).join(', ')}` : undefined;
}

export interface PostText {
  title?: string;
  text: string;
  tags: string[];
}

export function postTexts(id: string, productId?: string): Record<Platform, PostText> {
  const c = readCaptions(id) ?? fallback(id);
  const clip = readClipFile(id) as any;
  const tags = [...new Set((c.hashtags?.length ? c.hashtags : clip?.hashtags ?? []).map((t: string) => (t.startsWith('#') ? t : `#${t}`)))] as string[];
  const p = productById(productId ?? clip?.productId);
  const shopee = linkFor(p?.links.shopee, id);
  const lazada = linkFor(p?.links.lazada, id);
  const credit = credits(id);
  const join = (...parts: (string | undefined | false)[]) => parts.filter(Boolean).join('\n\n');
  const links = [shopee && `🛒 Shopee: ${shopee}`, lazada && `🛒 Lazada: ${lazada}`].filter(Boolean).join('\n');
  const tagLine = (n: number) => tags.slice(0, n).join(' ');
  return {
    youtube: {title: c.youtube.title, text: join(c.youtube.description, links, tagLine(15), credit), tags},
    // TikTok: the basket is pinned in the app (TikTok Shop); external links are not clickable there.
    tiktok: {text: join(c.tiktok, p && '🛒 กดตะกร้าสีเหลืองได้เลย', tagLine(8)), tags},
    facebook: {text: join(c.facebook, links, tagLine(8), credit), tags},
    // Instagram captions cannot hold clickable links: point to the profile link instead, max 30 hashtags.
    instagram: {text: join(c.instagram, p && (shopee || lazada) && '🛒 ลิงก์สินค้าอยู่ที่โปรไฟล์', tagLine(30), credit), tags},
  };
}
