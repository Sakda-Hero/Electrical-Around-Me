// Pull views and money from the platform APIs into the dashboard (same tables the CSV import fills).
// Platforms report lifetime counters per post; each sync stores the growth since the previous sync as one
// ViewStat row (periodStart..today), so the Views page can chart it per day/week like imported data.
// Revenue: YouTube estimated revenue per video and day (Partner Program). TikTok/Facebook/Instagram creator
// payouts and affiliate commissions have no usable API for a Thai creator account: import their CSV reports.
import fs from 'node:fs';
import path from 'node:path';
import {getDb, save, newId, nowIso, REPO_ROOT} from './store';
import {logAutopilot} from './autopilot-log';
import {youtubeStats, youtubeRevenueDay, youtubeStatus} from './platforms/youtube';
import {facebookStats, instagramStats, metaStatus, type Counts} from './platforms/meta';
import {tiktokVideos, tiktokStatus} from './platforms/tiktok';
import {postTexts} from './captions';
import {metricoolServer, fetchFromMetricool, importMetricool, readMetricoolFile} from './metricool';
import {hasClaudeCli} from './pipeline';
import {PLATFORM_LABEL} from './types';
import type {Platform, ViewStat} from './types';

export const localDate = (d = new Date()) => d.toLocaleDateString('sv-SE'); // YYYY-MM-DD in the computer's time zone

let skipViews = false; // views already came from Metricool in this sync
function recordLifetime(platform: Platform, clipId: string, c: Counts) {
  if (skipViews) return;
  const db = getDb();
  const today = localDate();
  const origin = `api:${platform}` as const;
  const mine = db.views.filter((v) => v.platform === platform && v.clipId === clipId && v.origin === origin && v.date !== today);
  const sum = (k: 'views' | 'likes' | 'comments' | 'shares') => mine.reduce((a, v) => a + (v[k] ?? 0), 0);
  const last = mine.map((v) => v.date).sort().at(-1);
  const row: ViewStat = {
    id: newId(),
    date: today,
    periodStart: last ?? undefined,
    platform,
    clipId,
    views: Math.max(0, c.views - sum('views')),
    likes: c.likes === undefined ? undefined : Math.max(0, c.likes - sum('likes')),
    comments: c.comments === undefined ? undefined : Math.max(0, c.comments - sum('comments')),
    shares: c.shares === undefined ? undefined : Math.max(0, c.shares - sum('shares')),
    origin,
  };
  db.views = db.views.filter((v) => !(v.platform === platform && v.clipId === clipId && v.origin === origin && v.date === today)).concat(row);
}

const postsOn = (p: Platform) =>
  Object.values(getDb().clips).flatMap((c) => c.publications.filter((x) => x.platform === p && x.postId && !x.draft && !x.postId.startsWith('dry-')).map((x) => ({clip: c.id, postId: x.postId!})));

export async function syncStats(): Promise<string> {
  const db = getDb();
  const done: string[] = [];
  const errors: string[] = [];
  const step = async (name: string, fn: () => Promise<string | void>) => {
    try {
      const r = await fn();
      if (r) done.push(r);
    } catch (e) {
      errors.push(`${name}: ${(e as Error).message.slice(0, 200)}`);
    }
  };

  // Metricool first: one source for all four platforms, including posts made outside this dashboard.
  const src = db.autopilot.statsSource ?? 'auto';
  skipViews = false;
  if (src !== 'direct' && (src === 'metricool' || (hasClaudeCli() && metricoolServer()))) {
    await step('Metricool', async () => {
      await fetchFromMetricool();
      const r = importMetricool(readMetricoolFile(), {revenue: !youtubeStatus().connected});
      db.autopilotState.lastMetricoolAt = nowIso();
      skipViews = true;
      const per = Object.entries(r.perPlatform).map(([p, n]) => `${PLATFORM_LABEL[p as Platform]} ${n}`).join(', ');
      return `Metricool ${r.posts} โพสต์ (${per || 'ไม่มี'}) จับคู่กับคลิปในระบบได้ ${r.matched}${r.revenueRows ? `, รายได้ YouTube ${r.revenueRows} แถว` : ''}`;
    });
  }

  if (youtubeStatus().connected) {
    await step('YouTube', async () => {
      const posts = postsOn('youtube');
      const stats = posts.length ? await youtubeStats(posts.map((p) => p.postId)) : {};
      for (const p of posts) if (stats[p.postId]) recordLifetime('youtube', p.clip, stats[p.postId]);
      // Revenue: YouTube finalises a day about 2-3 days later.
      const st = db.autopilotState;
      const end = localDate(new Date(Date.now() - 3 * 86400_000));
      let day = st.ytRevenueDay ? localDate(new Date(Date.parse(st.ytRevenueDay) + 86400_000)) : localDate(new Date(Date.now() - 30 * 86400_000));
      let added = 0;
      const byVideo = new Map(posts.map((p) => [p.postId, p.clip]));
      while (day <= end) {
        const rows = await youtubeRevenueDay(day);
        if (rows === null) break; // not monetized yet
        db.income = db.income.filter((i) => !(i.origin === 'api:youtube' && i.date === day));
        for (const r of rows) {
          db.income.push({id: newId(), date: day, platform: 'youtube', source: 'platform', amount: Math.round(r.thb * 100) / 100, clipId: byVideo.get(r.videoId), note: `YouTube ${r.videoId}`, origin: 'api:youtube'});
          added++;
        }
        st.ytRevenueDay = day;
        day = localDate(new Date(Date.parse(day) + 86400_000));
      }
      return `YouTube ${posts.length} คลิป${added ? `, รายได้ ${added} แถว` : ''}`;
    });
  }

  const meta = metaStatus();
  if (meta.connected) {
    await step('Facebook', async () => {
      const posts = postsOn('facebook');
      const stats = await facebookStats(posts.map((p) => p.postId));
      for (const p of posts) if (stats[p.postId]) recordLifetime('facebook', p.clip, stats[p.postId]);
      return `Facebook ${posts.length} คลิป`;
    });
    if (meta.instagram)
      await step('Instagram', async () => {
        const posts = postsOn('instagram');
        const stats = await instagramStats(posts.map((p) => p.postId));
        for (const p of posts) if (stats[p.postId]) recordLifetime('instagram', p.clip, stats[p.postId]);
        return `Instagram ${posts.length} คลิป`;
      });
  }

  if (tiktokStatus().connected) {
    await step('TikTok', async () => {
      const videos = await tiktokVideos();
      const norm = (s: string) => s.replace(/#\S+/g, '').replace(/[^\p{L}\p{N}]+/gu, '');
      let matched = 0;
      for (const c of Object.values(db.clips)) {
        const pub = c.publications.find((x) => x.platform === 'tiktok');
        if (!pub) continue;
        // Drafts sent to the inbox get their real id once the owner posts them in the app: match by caption.
        let v = videos.find((x) => x.id === pub.postId);
        if (!v) {
          const key = norm(postTexts(c.id, c.productId).tiktok.text).slice(0, 25);
          v = key.length >= 10 ? videos.find((x) => norm(x.description).includes(key)) : undefined;
          if (v) {
            Object.assign(pub, {postId: v.id, url: v.url, draft: false});
            c.publish = {...c.publish, tiktok: {status: 'done', at: nowIso()}};
            if (c.status !== 'published') c.status = 'published';
          }
        }
        if (v) {
          recordLifetime('tiktok', c.id, v);
          matched++;
        }
      }
      return `TikTok ${matched}/${videos.length} คลิปที่จับคู่ได้`;
    });
  }

  skipViews = false;
  writeInsights();
  const st = db.autopilotState;
  st.lastSyncAt = nowIso();
  st.lastSyncResult = [...done, ...errors.map((e) => `ผิดพลาด ${e}`)].join(' · ') || 'ยังไม่ได้เชื่อมต่อแพลตฟอร์มใด';
  save();
  logAutopilot(errors.length ? 'warn' : 'info', `ดึงยอดวิว/รายได้: ${st.lastSyncResult}`);
  return st.lastSyncResult;
}

// What worked: read by Claude when it proposes the next ideas (see the ideas prompt in pipeline.ts).
function writeInsights() {
  const db = getDb();
  const per = new Map<string, number>();
  // posts made before this dashboard existed count too (by their caption), so Claude learns from EP01 onwards
  for (const v of db.views) {
    const k = v.clipId ?? (v.clipLabel ? `post:${v.clipLabel}` : null);
    if (k) per.set(k, (per.get(k) ?? 0) + v.views);
  }
  if (!per.size) return;
  const rows = [...per]
    .map(([id, views]) => ({id, title: db.clips[id]?.title ?? id.replace(/^post:/, ''), kind: db.clips[id]?.kind ?? 'edu', views, income: db.income.filter((i) => i.clipId === id).reduce((a, i) => a + i.amount, 0)}))
    .sort((a, b) => b.views - a.views);
  const dir = path.join(REPO_ROOT, 'insights');
  fs.mkdirSync(dir, {recursive: true});
  fs.writeFileSync(path.join(dir, 'top-clips.json'), JSON.stringify({updatedAt: nowIso(), note: 'views = all platforms since posting; income in THB', top: rows.slice(0, 10), bottom: rows.slice(-5)}, null, 1));
}
