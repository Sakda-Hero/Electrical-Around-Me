// Scheduled pulls from platform APIs, run by the server itself (on Render too). Each one is off until its
// keys are set in the environment, and a failed pull is shown as an error, never as zero numbers.
import crypto from 'node:crypto';
import {getDb, save, newId} from './store';
import type {IncomeEntry, ViewStat} from './types';

export interface PullStatus {
  id: string;
  label: string;
  needs: string;
  configured: boolean;
  lastRun?: string;
  ok?: boolean;
  message?: string;
}

interface Puller {
  id: string;
  label: string;
  needs: string;
  configured(): boolean;
  run(): Promise<string>; // returns a short Thai summary
}

const status: Record<string, Omit<PullStatus, 'id' | 'label' | 'needs' | 'configured'>> = {};
const today = () => new Date().toISOString().slice(0, 10);

// ---- YouTube Data API v3: public view / like / comment counts of our Shorts -------------------------
// Needs only an API key (free quota 10,000 units a day; one call covers 50 videos for 1 unit).
const ytId = (url: string) => url.match(/(?:v=|shorts\/|youtu\.be\/)([\w-]{11})/)?.[1];

async function pullYoutube(): Promise<string> {
  const db = getDb();
  const key = process.env.YOUTUBE_API_KEY!;
  // Every YouTube link we know: from imported rows and from the clips' publications.
  const posts = new Map<string, {url: string; date: string; clipId?: string; label?: string}>();
  for (const v of db.views)
    if (v.platform === 'youtube' && v.url && ytId(v.url)) posts.set(ytId(v.url)!, {url: v.url, date: v.date, clipId: v.clipId, label: v.clipLabel});
  for (const c of Object.values(db.clips))
    for (const p of c.publications)
      if (p.platform === 'youtube' && p.url && ytId(p.url) && !posts.has(ytId(p.url)!))
        posts.set(ytId(p.url)!, {url: p.url, date: p.publishedAt?.slice(0, 10) || today(), clipId: c.id, label: c.title});
  if (!posts.size) return 'ยังไม่มีลิงก์ YouTube ในระบบ (นำเข้าไฟล์จาก Metricool หรือใส่ลิงก์ในคลิปก่อน)';
  const ids = [...posts.keys()];
  const rows: ViewStat[] = [];
  for (let i = 0; i < ids.length; i += 50) {
    const q = new URLSearchParams({part: 'statistics,snippet', id: ids.slice(i, i + 50).join(','), key});
    const r = await fetch(`https://www.googleapis.com/youtube/v3/videos?${q}`);
    const j: any = await r.json();
    if (!r.ok) throw new Error(j?.error?.message ?? `HTTP ${r.status}`);
    for (const it of j.items ?? []) {
      const p = posts.get(it.id)!;
      rows.push({
        id: newId(),
        date: it.snippet?.publishedAt?.slice(0, 10) ?? p.date,
        periodStart: it.snippet?.publishedAt?.slice(0, 10) ?? p.date,
        postedAt: it.snippet?.publishedAt?.slice(0, 16),
        platform: 'youtube',
        url: p.url,
        clipId: p.clipId,
        clipLabel: p.label ?? it.snippet?.title,
        views: Number(it.statistics?.viewCount ?? 0),
        likes: it.statistics?.likeCount !== undefined ? Number(it.statistics.likeCount) : undefined,
        comments: it.statistics?.commentCount !== undefined ? Number(it.statistics.commentCount) : undefined,
        origin: 'api:youtube',
      });
    }
  }
  // One row per post holds its lifetime count; replace by link.
  const urls = new Set(rows.map((r) => r.url));
  db.views = db.views.filter((v) => !(v.platform === 'youtube' && v.url && urls.has(v.url))).concat(rows);
  return `อัปเดตยอดวิว YouTube ${rows.length} คลิป`;
}

// ---- Shopee Affiliate Open API (GraphQL): commission per day from the conversion report ---------------
// Keys come from the Open API page of the Shopee affiliate portal (affiliate.shopee.co.th/open_api).
const SHOPEE_URL = () => process.env.SHOPEE_AFFILIATE_ENDPOINT || 'https://open-api.affiliate.shopee.co.th/graphql';

async function shopeeQuery(query: string) {
  const appId = process.env.SHOPEE_AFFILIATE_APP_ID!;
  const secret = process.env.SHOPEE_AFFILIATE_SECRET!;
  const payload = JSON.stringify({query});
  const ts = Math.floor(Date.now() / 1000);
  const sig = crypto.createHash('sha256').update(`${appId}${ts}${payload}${secret}`).digest('hex');
  const r = await fetch(SHOPEE_URL(), {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Authorization: `SHA256 Credential=${appId}, Timestamp=${ts}, Signature=${sig}`},
    body: payload,
  });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok || j.errors?.length) throw new Error(j.errors?.[0]?.message ?? `HTTP ${r.status}`);
  return j.data;
}

async function pullShopee(): Promise<string> {
  const db = getDb();
  const end = Math.floor(Date.now() / 1000);
  const start = end - 89 * 86400; // the report covers up to the last 3 months
  const byDay = new Map<string, {amount: number; orders: number}>();
  let scrollId = '';
  for (let page = 0; page < 50; page++) {
    const data = await shopeeQuery(
      `{conversionReport(purchaseTimeStart:${start},purchaseTimeEnd:${end},limit:500${scrollId ? `,scrollId:"${scrollId}"` : ''}){` +
        `nodes{purchaseTime totalCommission orders{orderId}} pageInfo{hasNextPage scrollId}}}`,
    );
    const rep = data?.conversionReport;
    for (const n of rep?.nodes ?? []) {
      const day = new Date((Number(n.purchaseTime) + 7 * 3600) * 1000).toISOString().slice(0, 10); // Bangkok day
      const d = byDay.get(day) ?? {amount: 0, orders: 0};
      d.amount += Number(n.totalCommission ?? 0);
      d.orders += n.orders?.length ?? 1;
      byDay.set(day, d);
    }
    if (!rep?.pageInfo?.hasNextPage || !rep.pageInfo.scrollId) break;
    scrollId = rep.pageInfo.scrollId;
  }
  const from = new Date(start * 1000).toISOString().slice(0, 10);
  const rows: IncomeEntry[] = [...byDay].map(([date, d]) => ({
    id: newId(),
    date,
    platform: 'none',
    source: 'affiliate',
    program: 'shopee',
    amount: Math.round(d.amount * 100) / 100,
    orders: d.orders,
    note: 'ค่าคอมก่อนตรวจสอบ (Shopee Open API)',
    origin: 'api:shopee',
  }));
  db.income = db.income.filter((i) => !(i.origin === 'api:shopee' && i.date >= from)).concat(rows);
  const total = rows.reduce((s, r) => s + r.amount, 0);
  return rows.length ? `ดึงค่าคอม Shopee ${rows.length} วัน รวม ฿${total.toLocaleString('th-TH')}` : 'เชื่อมต่อ Shopee ได้ ยังไม่มีคำสั่งซื้อใน 90 วัน';
}

const PULLERS: Puller[] = [
  {
    id: 'youtube',
    label: 'YouTube Data API (ยอดวิว)',
    needs: 'YOUTUBE_API_KEY จาก Google Cloud Console (ฟรี)',
    configured: () => Boolean(process.env.YOUTUBE_API_KEY),
    run: pullYoutube,
  },
  {
    id: 'shopee',
    label: 'Shopee Affiliate Open API (ค่าคอม)',
    needs: 'SHOPEE_AFFILIATE_APP_ID และ SHOPEE_AFFILIATE_SECRET จากหน้า Open API ใน affiliate.shopee.co.th',
    configured: () => Boolean(process.env.SHOPEE_AFFILIATE_APP_ID && process.env.SHOPEE_AFFILIATE_SECRET),
    run: pullShopee,
  },
];

export function pullStatus(): PullStatus[] {
  return PULLERS.map((p) => ({id: p.id, label: p.label, needs: p.needs, configured: p.configured(), ...status[p.id]}));
}

export async function runPull(id?: string, after?: () => void) {
  for (const p of PULLERS) {
    if ((id && p.id !== id) || !p.configured()) continue;
    try {
      const message = await p.run();
      status[p.id] = {lastRun: new Date().toISOString(), ok: true, message};
      save();
    } catch (e) {
      status[p.id] = {lastRun: new Date().toISOString(), ok: false, message: (e as Error).message};
    }
    console.log(`pull ${p.id}: ${status[p.id].message}`);
  }
  after?.();
}

// On boot, then every PULL_EVERY_HOURS (default 6) while the server is awake.
export function schedulePulls(after: () => void) {
  if (!PULLERS.some((p) => p.configured())) return;
  const hours = Number(process.env.PULL_EVERY_HOURS ?? 6);
  setTimeout(() => void runPull(undefined, after), 15_000);
  setInterval(() => void runPull(undefined, after), hours * 3600_000);
}
