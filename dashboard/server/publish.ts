// Post one approved clip to every platform that is switched on and connected.
// STUDIO_PUBLISH_DRY_RUN=1 goes through every step without uploading anything (fake post ids).
import path from 'node:path';
import fs from 'node:fs';
import {getDb, save, nowIso} from './store';
import {VIDEO_DIR} from './repo';
import {postTexts} from './captions';
import {logAutopilot} from './autopilot-log';
import {youtubeUpload, youtubeStatus} from './platforms/youtube';
import {facebookPublishReel, instagramPublishReel, metaStatus} from './platforms/meta';
import {tiktokPublish, tiktokStatus} from './platforms/tiktok';
import {PLATFORMS, PLATFORM_LABEL, type Platform} from './types';

const DRY = () => process.env.STUDIO_PUBLISH_DRY_RUN === '1';

export function connected(p: Platform) {
  if (DRY()) return true;
  if (p === 'youtube') return youtubeStatus().connected;
  if (p === 'tiktok') return tiktokStatus().connected;
  const m = metaStatus();
  return p === 'facebook' ? m.connected : m.connected && m.instagram;
}

let busy = false;
export const publishing = () => busy;

export async function publishClip(id: string, only?: Platform[]) {
  if (busy) throw new Error('กำลังโพสต์คลิปอื่นอยู่');
  busy = true;
  try {
    return await doPublish(id, only);
  } finally {
    busy = false;
  }
}

async function doPublish(id: string, only?: Platform[]) {
  const db = getDb();
  const meta = db.clips[id];
  if (!meta) throw new Error('ไม่พบคลิป');
  const file = path.join(VIDEO_DIR, `${id}.mp4`);
  if (!fs.existsSync(file)) throw new Error('ยังไม่มีไฟล์วิดีโอ');
  const cfg = db.autopilot;
  const texts = postTexts(id, meta.productId);
  meta.publish ??= {};
  const results: string[] = [];
  for (const p of PLATFORMS) {
    if (only ? !only.includes(p) : !cfg.platforms[p]) continue;
    if (meta.publications.some((x) => x.platform === p && !x.draft)) continue; // already posted
    if (meta.publish[p]?.status === 'draft' && meta.publications.some((x) => x.platform === p)) continue;
    if (!connected(p)) {
      meta.publish[p] = {status: 'skipped', at: nowIso(), error: 'ยังไม่ได้เชื่อมต่อบัญชี'};
      results.push(`${PLATFORM_LABEL[p]}: ข้าม (ยังไม่ได้เชื่อมต่อ)`);
      continue;
    }
    meta.publish[p] = {status: 'uploading', at: nowIso()};
    save();
    try {
      const t = texts[p];
      let r: {postId: string; url: string; draft?: boolean; note?: string};
      if (DRY()) r = {postId: `dry-${p}-${Date.now()}`, url: `https://example.invalid/${p}/${id}`, draft: p === 'tiktok' && cfg.tiktokMode === 'draft'};
      else if (p === 'youtube') r = await youtubeUpload(file, {title: t.title ?? meta.title, description: t.text, tags: t.tags, privacy: cfg.youtubePrivacy});
      else if (p === 'facebook') r = await facebookPublishReel(file, t.text);
      else if (p === 'instagram') r = await instagramPublishReel(file, t.text);
      else r = await tiktokPublish(file, t.text, cfg.tiktokMode);
      meta.publications = meta.publications.filter((x) => x.platform !== p);
      meta.publications.push({platform: p, url: r.url, postId: r.postId, publishedAt: nowIso().slice(0, 10), draft: r.draft});
      meta.publish[p] = {status: r.draft ? 'draft' : 'done', at: nowIso(), error: r.note};
      results.push(`${PLATFORM_LABEL[p]}: ${r.draft ? 'ส่งเป็นฉบับร่างแล้ว' : 'โพสต์แล้ว'}${r.note ? ` (${r.note})` : ''}`);
    } catch (e) {
      meta.publish[p] = {status: 'failed', at: nowIso(), error: (e as Error).message.slice(0, 400)};
      results.push(`${PLATFORM_LABEL[p]}: ไม่สำเร็จ ${(e as Error).message.slice(0, 200)}`);
    }
    save();
  }
  if (meta.publications.length) meta.status = 'published';
  meta.postNow = false;
  meta.updatedAt = nowIso();
  save();
  const failed = Object.values(meta.publish).some((s) => s?.status === 'failed');
  logAutopilot(failed ? 'warn' : 'info', `โพสต์ "${meta.title}"${DRY() ? ' (ทดลอง ไม่ได้อัปโหลดจริง)' : ''}: ${results.join(' · ') || 'ไม่มีแพลตฟอร์มที่เปิดไว้'}`);
  return {results, failed};
}
