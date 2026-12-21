// Views and YouTube revenue for every FAILAB post, read from Metricool (one place that already watches
// TikTok, YouTube, Facebook and Instagram). Metricool's REST API needs its paid Advanced plan, so this uses
// the free route: Claude Code on this computer runs once with the owner's Metricool connector
// (claude.ai > Settings > Connectors, or `claude mcp add`), writes what it read to insights/metricool-latest.json,
// and this module puts it into the same views/income tables the rest of the dashboard reads.
import fs from 'node:fs';
import path from 'node:path';
import {spawn, spawnSync} from 'node:child_process';
import {getDb, newId, nowIso, REPO_ROOT} from './store';
import {hasClaudeCli} from './pipeline';
import {postTexts} from './captions';
import type {Platform, ViewStat} from './types';

export const METRICOOL_FILE = path.join(REPO_ROOT, 'insights', 'metricool-latest.json');
const BIN = process.env.CLAUDE_BIN ?? 'claude';
const shell = process.platform === 'win32';

export interface MetricoolPost {
  network: string; // tiktok | youtube | facebook | instagram
  id?: string;
  url?: string;
  published?: string; // ISO date or date-time
  text?: string; // caption / title
  views?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  revenue?: number; // YouTube estimated revenue, lifetime
  revenueCurrency?: string;
}
export interface MetricoolFile {
  fetchedAt?: string;
  posts: MetricoolPost[];
  followers?: Partial<Record<Platform, number>>;
}

// Name of the Metricool MCP server as Claude Code sees it, e.g. "claude.ai Metricool Social Media Management".
// Its tools are then called mcp__<name with every other character turned into _>__<tool>.
let server: string | null | undefined;
export function metricoolServer(): string | null {
  if (process.env.METRICOOL_MCP_SERVER) return process.env.METRICOOL_MCP_SERVER;
  if (server !== undefined) return server;
  server = null;
  if (!hasClaudeCli()) return server;
  const r = spawnSync(BIN, ['mcp', 'list'], {encoding: 'utf8', shell, timeout: 60_000});
  for (const line of `${r.stdout ?? ''}\n${r.stderr ?? ''}`.split(/\r?\n/)) {
    const m = line.match(/^\s*(.+?):\s/);
    if (m && /metricool/i.test(m[1])) {
      server = m[1].trim();
      break;
    }
  }
  return server;
}
export const toolPrefix = (name: string) => `mcp__${name.replace(/[^A-Za-z0-9_-]/g, '_')}`;
export const resetMetricoolDetection = () => (server = undefined);

function prompt(days: number) {
  const to = new Date();
  const from = new Date(Date.now() - days * 86400_000);
  const d = (x: Date) => x.toLocaleDateString('sv-SE');
  return `You are collecting analytics for the FAILAB channel from Metricool. Use ONLY the Metricool tools.
Brand: blogId/brandId 9092233 ("Failab", timezone Asia/Bangkok). If that id is not in your brand list, use the brand named Failab.
Period: posts published from ${d(from)} to ${d(to)} (inclusive).
For each network call the analytics tool that returns per-post data, with these metric ids (call the "available metrics" tool first if an id is rejected and use the closest equivalent):
- tiktok (videos): TKPO02 date, TKPO03 url, TKPO05 description, TKPO07 views, TKPO08 likes, TKPO09 comments, TKPO10 shares
- youtube (all videos): YTVV02 date, YTVV04 id, YTVV05 url, YTVV17 title, YTVV06 views, YTVV09 likes, YTVV11 comments, YTVV12 shares, YTVV18 estimated revenue
- instagram (reels): IGRE02 date, IGRE04 id, IGRE06 url, IGRE03 content, IGRE23 views, IGRE10 likes, IGRE07 comments, IGRE21 shares
- facebook (reels): FBRE02 date, FBRE03 id, FBRE06 url, FBRE05 content, FBRE10 video views, FBRE08 likes
Also get the current follower count per network if a metric gives it cheaply (TikTok TKEV07); skip it otherwise.
Fetch every page. Numbers are lifetime totals per post. Do not post, schedule or change anything in Metricool.
Then write the file insights/metricool-latest.json (overwrite) with exactly this JSON shape and nothing else:
{"fetchedAt":"<ISO time>","posts":[{"network":"tiktok|youtube|instagram|facebook","id":"<post id or empty>","url":"<link>","published":"<date-time>","text":"<caption or title, first 200 characters>","views":0,"likes":0,"comments":0,"shares":0,"revenue":0,"revenueCurrency":"USD"}],"followers":{"tiktok":0}}
Leave out a field you could not get (revenue only for youtube). If a network returns nothing, keep going with the others.
Finish with one line: METRICOOL OK <number of posts>.`;
}

// Runs Claude Code once (takes a minute or two). Resolves with its last lines of output.
export function fetchFromMetricool(days = 120): Promise<string> {
  const name = metricoolServer();
  if (!name) return Promise.reject(new Error('ไม่พบ Metricool ใน Claude Code บนเครื่องนี้ (เพิ่ม connector Metricool ที่ claude.ai แล้วล็อกอิน Claude Code ด้วยบัญชีเดียวกัน)'));
  fs.mkdirSync(path.dirname(METRICOOL_FILE), {recursive: true});
  const before = fs.existsSync(METRICOOL_FILE) ? fs.statSync(METRICOOL_FILE).mtimeMs : 0;
  const args = ['-p', prompt(days), '--permission-mode', 'acceptEdits', '--allowedTools', `Write,Read,${toolPrefix(name)}`];
  return new Promise((resolve, reject) => {
    const child = spawn(BIN, args, {cwd: REPO_ROOT, shell, stdio: ['ignore', 'pipe', 'pipe'], env: {...process.env, FORCE_COLOR: '0'}});
    let out = '';
    child.stdout.on('data', (b) => (out = (out + b).slice(-4000)));
    child.stderr.on('data', (b) => (out = (out + b).slice(-4000)));
    const timer = setTimeout(() => child.kill(), 10 * 60_000);
    child.on('close', (code) => {
      clearTimeout(timer);
      const fresh = fs.existsSync(METRICOOL_FILE) && fs.statSync(METRICOOL_FILE).mtimeMs > before;
      if (code === 0 && fresh) resolve(out.trim().split('\n').slice(-2).join(' '));
      else reject(new Error(`Claude Code ดึงข้อมูล Metricool ไม่สำเร็จ (code ${code}): ${out.trim().slice(-300)}`));
    });
    child.on('error', reject);
  });
}

const NET: Record<string, Platform> = {tiktok: 'tiktok', youtube: 'youtube', facebook: 'facebook', instagram: 'instagram'};
const normUrl = (u?: string) => (u ?? '').replace(/^https?:\/\/(www\.|m\.)?/, '').replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase();
const norm = (s: string) => s.replace(/#\S+/g, '').replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase();
const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(0, x) : typeof x === 'string' && x.trim() && !isNaN(+x) ? Math.max(0, +x) : undefined);

function matchClip(p: Platform, post: MetricoolPost): string | undefined {
  const clips = Object.values(getDb().clips).filter((c) => !c.sample);
  const u = normUrl(post.url);
  const byPub = clips.find((c) => c.publications.some((x) => x.platform === p && ((u && normUrl(x.url) === u) || (post.id && x.postId === post.id))));
  if (byPub) return byPub.id;
  const text = norm(post.text ?? '');
  if (text.length < 8) return undefined;
  const byTitle = clips.find((c) => norm(c.title).length >= 8 && text.includes(norm(c.title)));
  if (byTitle) return byTitle.id;
  return clips.find((c) => {
    const key = norm(postTexts(c.id, c.productId)[p].text).slice(0, 25);
    return key.length >= 10 && text.includes(key);
  })?.id;
}

// Metricool gives lifetime totals; one row per sync holds the growth since the previous one.
// The first row of a post is dated on the day it went up, so the charts show older posts where they belong.
function recordPost(p: Platform, postKey: string, clipId: string | undefined, label: string, published: string | undefined, c: {views: number; likes?: number; comments?: number; shares?: number}) {
  const db = getDb();
  const today = new Date().toLocaleDateString('sv-SE');
  const mine = db.views.filter((v) => v.origin === 'api:metricool' && v.postKey === postKey && v.date !== today);
  const sum = (k: 'views' | 'likes' | 'comments' | 'shares') => mine.reduce((a, v) => a + (v[k] ?? 0), 0);
  const last = mine.map((v) => v.date).sort().at(-1);
  const pubDay = published && !isNaN(Date.parse(published)) ? new Date(published).toLocaleDateString('sv-SE') : undefined;
  const date = last || !pubDay || pubDay > today ? today : pubDay;
  const d = (now: number | undefined, k: 'likes' | 'comments' | 'shares') => (now === undefined ? undefined : Math.max(0, now - sum(k)));
  const row: ViewStat = {
    id: newId(),
    date,
    periodStart: last ?? pubDay,
    platform: p,
    clipId,
    clipLabel: clipId ? undefined : label,
    postKey,
    views: Math.max(0, c.views - sum('views')),
    likes: d(c.likes, 'likes'),
    comments: d(c.comments, 'comments'),
    shares: d(c.shares, 'shares'),
    origin: 'api:metricool',
  };
  // a post that got matched to a clip later: older rows follow it
  for (const v of mine) if (clipId && !v.clipId) Object.assign(v, {clipId, clipLabel: undefined});
  if (last && !row.views && !row.likes && !row.comments && !row.shares) return; // nothing new since the last sync
  db.views = db.views.filter((v) => !(v.origin === 'api:metricool' && v.postKey === postKey && v.date === date)).concat(row);
}

export function importMetricool(file: MetricoolFile, opt: {revenue: boolean}): {posts: number; matched: number; revenueRows: number; perPlatform: Record<string, number>} {
  const db = getDb();
  let matched = 0;
  let revenueRows = 0;
  const perPlatform: Record<string, number> = {};
  for (const post of file.posts ?? []) {
    const p = NET[String(post.network ?? '').toLowerCase()];
    const views = num(post.views);
    if (!p || views === undefined) continue;
    const postKey = `${p}:${post.id || normUrl(post.url) || norm(post.text ?? '').slice(0, 40)}`;
    if (postKey.endsWith(':')) continue;
    const clipId = matchClip(p, post);
    if (clipId) {
      matched++;
      const c = db.clips[clipId];
      if (!c.publications.some((x) => x.platform === p && !x.draft) && post.url) {
        // posted outside the dashboard (or a TikTok draft the owner finished in the app)
        c.publications = c.publications.filter((x) => x.platform !== p).concat({platform: p, url: post.url, publishedAt: post.published ?? nowIso(), postId: post.id || undefined});
        c.publish = {...c.publish, [p]: {status: 'done', at: nowIso()}};
        c.status = 'published';
      }
    }
    const label = (post.text ?? '').split('\n')[0].trim().slice(0, 80) || post.url || postKey;
    recordPost(p, postKey, clipId, label, post.published, {views, likes: num(post.likes), comments: num(post.comments), shares: num(post.shares)});
    perPlatform[p] = (perPlatform[p] ?? 0) + 1;

    const rev = num(post.revenue);
    if (opt.revenue && p === 'youtube' && rev !== undefined) {
      const rate = (post.revenueCurrency ?? 'USD').toUpperCase() === 'THB' ? 1 : db.settings.usdToThb || 35;
      const thb = Math.round(rev * rate * 100) / 100;
      const note = `Metricool ${postKey}`;
      const today = new Date().toLocaleDateString('sv-SE');
      const prev = db.income.filter((i) => i.origin === 'api:metricool' && i.note === note && i.date !== today).reduce((a, i) => a + i.amount, 0);
      db.income = db.income.filter((i) => !(i.origin === 'api:metricool' && i.note === note && i.date === today));
      const add = Math.round((thb - prev) * 100) / 100;
      if (add > 0) {
        db.income.push({id: newId(), date: today, platform: 'youtube', source: 'platform', amount: add, clipId, note, origin: 'api:metricool'});
        revenueRows++;
      }
    }
  }
  if (file.followers) db.autopilotState.followers = {...db.autopilotState.followers, ...file.followers, at: file.fetchedAt ?? nowIso()};
  return {posts: (file.posts ?? []).length, matched, revenueRows, perPlatform};
}

export function readMetricoolFile(): MetricoolFile {
  const j = JSON.parse(fs.readFileSync(METRICOOL_FILE, 'utf8'));
  if (!j || !Array.isArray(j.posts)) throw new Error('ไฟล์ metricool-latest.json ไม่มีรายการ posts');
  return j;
}
