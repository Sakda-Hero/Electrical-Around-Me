import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import {getDb, save, newId, nowIso, REPO_ROOT, DASHBOARD_ROOT, PIPELINE} from './store';
import {listIdeas, VIDEO_DIR} from './repo';
import {createJob, cancelJob, recoverJobs, activeJobFor} from './jobs';
import {pickWriter} from './pipeline';
import {router as workerApi} from './worker-api';
import {syncClipsFromRepo, clipView} from './clips';
import {ADAPTERS, CONNECTORS, TEMPLATE_CSV, type ImportResult} from './adapters';
import {loadSample, clearSample} from './sample';
import {PLATFORMS, INCOME_SOURCES, type IncomeEntry, type ViewStat, type Platform, type AutopilotConfig} from './types';
import {router as oauthRouter, connectionStatus} from './oauth';
import {startAutopilot, tick, nextSlots} from './autopilot';
import {syncStats} from './sync';
import {metricoolServer, resetMetricoolDetection} from './metricool';
import {startMirror, mirrorState, pushMirror} from './mirror';
import {runQa} from './qa';
import {readCaptions, writeCaptions, postTexts} from './captions';
import {listProducts, saveProducts, upsertProduct, latestResearch, PRODUCTS_FILE} from './products';
import {connected, publishing} from './publish';

// API keys for the pipeline: from the environment, or the repo's .env (git-ignored).
for (const f of [path.join(REPO_ROOT, '.env'), path.join(DASHBOARD_ROOT, '.env')])
  if (fs.existsSync(f)) process.loadEnvFile(f);

const app = express();
app.use('/api/worker', workerApi); // own token auth, before the password check
app.use(express.json({limit: '20mb'}));

// Every change a person makes bumps the data revision (the worker uses it to decide when to back up).
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.path.startsWith('/api/') && !req.path.startsWith('/api/sample'))
    res.on('finish', () => {
      if (res.statusCode < 400) {
        getDb().rev++;
        save();
      }
    });
  next();
});

app.get('/healthz', (_req, res) => res.send('ok'));

// Optional password (set DASHBOARD_PASSWORD when the dashboard is reachable from the internet).
const PASSWORD = process.env.DASHBOARD_PASSWORD;
if (PASSWORD) {
  app.use((req, res, next) => {
    const [, b64] = (req.headers.authorization ?? '').split(' ');
    const pass = Buffer.from(b64 ?? '', 'base64').toString().split(':').slice(1).join(':');
    const a = crypto.createHash('sha256').update(pass).digest();
    const b = crypto.createHash('sha256').update(PASSWORD).digest();
    if (crypto.timingSafeEqual(a, b)) return next();
    res.set('WWW-Authenticate', 'Basic realm="Clip Studio"').status(401).send('ต้องใส่รหัสผ่าน');
  });
}

// The hosted copy that the computer keeps filled is for looking only: work is done on the computer.
app.use((req, res, next) => {
  if (PIPELINE === 'remote' && getDb().mirror && req.method !== 'GET' && req.path.startsWith('/api/'))
    return res.status(403).json({error: 'เว็บออนไลน์นี้ดูได้อย่างเดียว สั่งงานได้ที่หน้าเว็บบนคอมพิวเตอร์ (localhost:8787) หรือ Claude Code'});
  next();
});

app.use('/oauth', oauthRouter);

const KEYS = [
  {key: 'ANTHROPIC_API_KEY', label: 'Claude API (ไม่จำเป็นถ้าใช้ Claude Code บนเครื่อง)', required: false},
  {key: 'PIXABAY_API_KEY', label: 'Pixabay (ภาพ stock)', required: true},
  {key: 'GEMINI_API_KEY', label: 'Gemini TTS (เสียงพากย์)', required: false},
  {key: 'BOTNOI_API_KEY', label: 'Botnoi Voice (เสียงพากย์)', required: false},
  {key: 'AZURE_SPEECH_KEY', label: 'Azure Speech (เสียงพากย์)', required: false},
  {key: 'PEXELS_API_KEY', label: 'Pexels (ภาพ stock สำรอง)', required: false},
  {key: 'CHROME_PATH', label: 'Chrome สำหรับเรนเดอร์', required: false},
  {key: 'GOOGLE_CLIENT_ID', label: 'YouTube: Google OAuth client (โพสต์ + ดึงยอด)', required: false},
  {key: 'META_APP_ID', label: 'Facebook/Instagram: Meta app (โพสต์ + ดึงยอด)', required: false},
  {key: 'TIKTOK_CLIENT_KEY', label: 'TikTok: developer app (โพสต์ + ดึงยอด)', required: false},
];

const bad = (res: express.Response, msg: string, code = 400) => res.status(code).json({error: msg});
const clipOr404 = (req: express.Request, res: express.Response) => {
  const c = getDb().clips[req.params.id as string];
  if (!c) bad(res, 'ไม่พบคลิป', 404);
  return c;
};

app.get('/api/state', (_req, res) => {
  syncClipsFromRepo();
  const db = getDb();
  res.json({
    clips: Object.values(db.clips).map((c) => clipView(c)),
    ideas: listIdeas(),
    income: db.income,
    views: db.views,
    jobs: db.jobs.slice(0, 30).map(({log, ...j}) => ({...j, logTail: log.slice(-400)})),
    settings: db.settings,
    keys: KEYS.map((k) => ({...k, set: PIPELINE === 'remote' ? Boolean(db.worker?.keys.includes(k.key)) : Boolean(process.env[k.key])})),
    connectors: CONNECTORS.map(({sync, configured, ...c}) => ({...c, configured: configured()})),
    adapters: ADAPTERS.map(({parse, ...a}) => a),
    dryRun: process.env.STUDIO_DRY_RUN === '1',
    pipeline: PIPELINE,
    writer: PIPELINE === 'local' ? pickWriter() : db.worker?.writer ?? null,
    mirror: db.mirror ?? null,
    mirrorPush: PIPELINE === 'local' ? mirrorState : null,
    worker: db.worker ? {...db.worker, online: Date.now() - Date.parse(db.worker.lastSeen) < 60_000} : null,
    hasSample: db.income.some((i) => i.origin === 'sample') || Object.values(db.clips).some((c) => c.sample),
  });
});

// ---- clip production -------------------------------------------------------------------------------
app.post('/api/ideas/generate', (req, res) => {
  const count = Math.min(20, Math.max(1, Number(req.body.count) || 10));
  res.json(createJob('ideas', {count}));
});

app.post('/api/ideas/pick', (req, res) => {
  const idea = listIdeas().find((i) => i.key === req.body.key);
  if (!idea) return bad(res, 'ไม่พบไอเดีย');
  if (idea.sample) return bad(res, 'ไอเดียตัวอย่างใช้สั่งงานจริงไม่ได้ กด "ขอไอเดียใหม่" เพื่อให้ Claude เสนอไอเดียจริง');
  if (idea.pickedClipId) return bad(res, 'ไอเดียนี้ถูกเลือกไปแล้ว');
  res.json(createJob('script', {file: idea.file, n: idea.n, ideaKey: idea.key}));
});

app.get('/api/clips/:id', (req, res) => {
  const c = clipOr404(req, res);
  if (c) res.json(clipView(c, true));
});

for (const kind of ['produce', 'render'] as const)
  app.post(`/api/clips/:id/${kind}`, (req, res) => {
    const c = clipOr404(req, res);
    if (!c) return;
    if (c.sample) return bad(res, 'คลิปตัวอย่างสั่งผลิตไม่ได้');
    if (activeJobFor(c.id)) return bad(res, 'คลิปนี้มีงานค้างอยู่แล้ว');
    res.json(createJob(kind, {clipId: c.id}));
  });

app.post('/api/clips/:id/comments', (req, res) => {
  const c = clipOr404(req, res);
  if (!c) return;
  const text = String(req.body.text ?? '').trim();
  if (!text) return bad(res, 'พิมพ์คอมเมนต์ก่อน');
  const t = req.body.t === null || req.body.t === undefined ? null : Number(req.body.t);
  c.comments.push({id: newId(), t, text, createdAt: nowIso()});
  c.updatedAt = nowIso();
  save();
  res.json(clipView(c, true));
});

app.delete('/api/clips/:id/comments/:cid', (req, res) => {
  const c = clipOr404(req, res);
  if (!c) return;
  c.comments = c.comments.filter((x) => x.id !== req.params.cid);
  save();
  res.json(clipView(c, true));
});

const stamp = (t: number | null) => (t === null ? 'ทั้งคลิป' : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`);

app.post('/api/clips/:id/revise', (req, res) => {
  const c = clipOr404(req, res);
  if (!c) return;
  if (c.sample) return bad(res, 'คลิปตัวอย่างสั่งแก้ไม่ได้');
  if (activeJobFor(c.id)) return bad(res, 'คลิปนี้มีงานค้างอยู่แล้ว');
  const open = c.comments.filter((x) => !x.sentAt).sort((a, b) => (a.t ?? -1) - (b.t ?? -1));
  if (!open.length) return bad(res, 'ยังไม่มีคอมเมนต์ใหม่ที่จะส่งแก้');
  const comments = open.map((x) => `${stamp(x.t)} ${x.text}`).join('\n');
  res.json(createJob('revise', {clipId: c.id, comments, commentIds: open.map((x) => x.id)}));
});

app.post('/api/clips/:id/status', (req, res) => {
  const c = clipOr404(req, res);
  if (!c) return;
  const to = req.body.status;
  if (!['picked', 'review', 'approved', 'published'].includes(to)) return bad(res, 'สถานะไม่ถูกต้อง');
  c.status = to;
  if (to === 'approved') c.approvedAt = nowIso();
  c.updatedAt = nowIso();
  save();
  res.json(clipView(c, true));
});

app.post('/api/clips/:id/publications', (req, res) => {
  const c = clipOr404(req, res);
  if (!c) return;
  const platform = req.body.platform as Platform;
  const url = String(req.body.url ?? '').trim();
  if (!PLATFORMS.includes(platform)) return bad(res, 'เลือกแพลตฟอร์ม');
  if (!/^https?:\/\//.test(url)) return bad(res, 'ใส่ลิงก์โพสต์ (https://...)');
  c.publications = c.publications.filter((p) => p.platform !== platform);
  c.publications.push({platform, url, publishedAt: req.body.publishedAt || nowIso().slice(0, 10)});
  c.status = 'published';
  c.updatedAt = nowIso();
  save();
  res.json(clipView(c, true));
});

app.delete('/api/clips/:id/publications/:platform', (req, res) => {
  const c = clipOr404(req, res);
  if (!c) return;
  c.publications = c.publications.filter((p) => p.platform !== req.params.platform);
  if (!c.publications.length && c.status === 'published') c.status = 'approved';
  save();
  res.json(clipView(c, true));
});

app.get('/api/jobs/:id', (req, res) => {
  const j = getDb().jobs.find((j) => j.id === req.params.id);
  j ? res.json(j) : bad(res, 'ไม่พบงาน', 404);
});
app.post('/api/jobs/:id/cancel', (req, res) => res.json({ok: cancelJob(req.params.id)}));

// ---- money and views -------------------------------------------------------------------------------
app.post('/api/income', (req, res) => {
  const b = req.body;
  const amount = Number(b.amount);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date ?? '')) return bad(res, 'ใส่วันที่');
  if (!(amount > 0)) return bad(res, 'ใส่จำนวนเงินมากกว่า 0');
  if (!INCOME_SOURCES.includes(b.source)) return bad(res, 'เลือกแหล่งรายได้');
  const platform = PLATFORMS.includes(b.platform) ? b.platform : 'none';
  const e: IncomeEntry = {id: newId(), date: b.date, platform, source: b.source, amount, clipId: b.clipId || undefined, note: b.note || undefined, origin: 'manual'};
  getDb().income.push(e);
  save();
  res.json(e);
});

app.delete('/api/income/:id', (req, res) => {
  const db = getDb();
  db.income = db.income.filter((e) => e.id !== req.params.id);
  save();
  res.json({ok: true});
});

app.post('/api/views', (req, res) => {
  const b = req.body;
  const views = Number(b.views);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date ?? '')) return bad(res, 'ใส่วันที่');
  if (!PLATFORMS.includes(b.platform)) return bad(res, 'เลือกแพลตฟอร์ม');
  if (!(views >= 0)) return bad(res, 'ใส่ยอดวิว');
  const v: ViewStat = {id: newId(), date: b.date, periodStart: b.periodStart || undefined, platform: b.platform, clipId: b.clipId || undefined, views, origin: 'manual'};
  upsertViews([v]);
  save();
  res.json(v);
});

function upsertViews(rows: ViewStat[]) {
  const db = getDb();
  const key = (v: ViewStat) => `${v.platform}|${v.clipId ?? v.clipLabel}|${v.date}`;
  const incoming = new Set(rows.map(key));
  db.views = db.views.filter((v) => !incoming.has(key(v))).concat(rows);
}

// Match an imported row to one of our clips by its post link, then by title.
function matchClip(label: string | undefined, platform: Platform | 'none'): string | undefined {
  if (!label) return undefined;
  const clips = Object.values(getDb().clips);
  const norm = (s: string) => s.replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase();
  const byUrl = clips.find((c) => c.publications.some((p) => (platform === 'none' || p.platform === platform) && label.includes(p.url.replace(/[?#].*$/, ''))));
  if (byUrl) return byUrl.id;
  const byTitle = clips.find((c) => norm(label).includes(norm(c.title)) || c.id === label);
  return byTitle?.id;
}

function runImport(body: any): {result: ImportResult; error?: string} {
  const adapter = ADAPTERS.find((a) => a.id === body.adapter);
  const empty = {views: [], income: [], warnings: [], skipped: 0};
  if (!adapter) return {result: empty, error: 'เลือกรูปแบบไฟล์'};
  if (!body.text) return {result: empty, error: 'เลือกไฟล์ CSV'};
  const result = adapter.parse(String(body.text), {
    periodStart: body.periodStart || undefined,
    periodEnd: body.periodEnd || nowIso().slice(0, 10),
    usdToThb: Number(body.usdToThb) || getDb().settings.usdToThb,
  });
  for (const v of result.views) v.clipId ??= matchClip(v.clipLabel, v.platform);
  for (const i of result.income) i.clipId ??= matchClip(i.note, i.platform);
  return {result};
}

app.post('/api/import/preview', (req, res) => {
  const {result, error} = runImport(req.body);
  if (error) return bad(res, error);
  res.json({...result, views: result.views.slice(0, 200), income: result.income.slice(0, 200), totalViews: result.views.length, totalIncome: result.income.length});
});

app.post('/api/import/commit', (req, res) => {
  const {result, error} = runImport(req.body);
  if (error) return bad(res, error);
  const origin = `csv:${req.body.adapter}` as const;
  upsertViews(result.views.map((v) => ({...v, id: newId(), origin})));
  const db = getDb();
  // Same platform + date + amount + note from the same adapter = the same row imported twice.
  const seen = new Set(db.income.map((i) => `${i.origin}|${i.platform}|${i.date}|${i.amount}|${i.note}`));
  let added = 0;
  for (const i of result.income) {
    const e = {...i, id: newId(), origin};
    const k = `${origin}|${e.platform}|${e.date}|${e.amount}|${e.note}`;
    if (seen.has(k)) continue;
    seen.add(k);
    db.income.push(e);
    added++;
  }
  if (req.body.usdToThb) db.settings.usdToThb = Number(req.body.usdToThb);
  save();
  res.json({views: result.views.length, income: added});
});

app.get('/api/template.csv', (_req, res) => {
  res.type('text/csv').attachment('clip-studio-template.csv').send('﻿' + TEMPLATE_CSV);
});

app.post('/api/sample/load', (_req, res) => {
  loadSample();
  res.json({ok: true});
});
app.post('/api/sample/clear', (_req, res) => {
  clearSample();
  res.json({ok: true});
});

app.put('/api/settings', (req, res) => {
  const s = getDb().settings;
  if (typeof req.body.ttsEngine === 'string' && ['', 'gemini', 'botnoi', 'edge', 'azure', 'chirp'].includes(req.body.ttsEngine))
    s.ttsEngine = req.body.ttsEngine;
  if (Number(req.body.usdToThb) > 0) s.usdToThb = Number(req.body.usdToThb);
  save();
  res.json(s);
});

// ---- autopilot -------------------------------------------------------------------------------------
app.get('/api/autopilot', (_req, res) => {
  const db = getDb();
  res.json({
    config: db.autopilot,
    state: {...db.autopilotState, log: db.autopilotState.log.slice(0, 120)},
    nextSlots: nextSlots(),
    connections: connectionStatus(),
    dryPublish: process.env.STUDIO_PUBLISH_DRY_RUN === '1',
    publishing: publishing(),
    products: listProducts(),
    productsFile: PRODUCTS_FILE,
    active: PIPELINE === 'local' && process.env.STUDIO_AUTOPILOT !== '0',
    metricool: PIPELINE === 'local' ? {server: metricoolServer(), lastAt: db.autopilotState.lastMetricoolAt ?? null, followers: db.autopilotState.followers ?? null} : {server: db.mirror?.metricool ? 'computer' : null, lastAt: db.autopilotState.lastMetricoolAt ?? null, followers: db.autopilotState.followers ?? null},
    mirror: db.mirror ?? null,
    mirrorPush: PIPELINE === 'local' ? mirrorState : null,
  });
});

app.put('/api/autopilot', (req, res) => {
  const cfg = getDb().autopilot;
  const b = req.body as Partial<AutopilotConfig>;
  if (typeof b.enabled === 'boolean') cfg.enabled = b.enabled;
  if (typeof b.autoProduce === 'boolean') cfg.autoProduce = b.autoProduce;
  if (typeof b.autoPublish === 'boolean') cfg.autoPublish = b.autoPublish;
  if (b.clipsPerDay !== undefined) cfg.clipsPerDay = Math.min(5, Math.max(0, Math.round(Number(b.clipsPerDay) || 0)));
  if (b.sellRatio !== undefined) cfg.sellRatio = Math.min(1, Math.max(0, Number(b.sellRatio) || 0));
  if (b.minIdeas !== undefined) cfg.minIdeas = Math.min(30, Math.max(0, Math.round(Number(b.minIdeas) || 0)));
  if (b.syncEveryHours !== undefined) cfg.syncEveryHours = Math.min(48, Math.max(1, Number(b.syncEveryHours) || 6));
  if (b.postTimes && typeof b.postTimes === 'object')
    for (const p of PLATFORMS)
      if (Array.isArray(b.postTimes[p])) cfg.postTimes[p] = [...new Set(b.postTimes[p].filter((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)))].sort();
  if (b.researchEveryDays !== undefined) cfg.researchEveryDays = Math.min(60, Math.max(0, Math.round(Number(b.researchEveryDays) || 0)));
  if (b.platforms) for (const p of PLATFORMS) if (typeof b.platforms[p] === 'boolean') cfg.platforms[p] = b.platforms[p];
  if (b.tiktokMode === 'draft' || b.tiktokMode === 'direct') cfg.tiktokMode = b.tiktokMode;
  if (b.statsSource === 'auto' || b.statsSource === 'metricool' || b.statsSource === 'direct') cfg.statsSource = b.statsSource;
  if (['public', 'unlisted', 'private'].includes(b.youtubePrivacy as string)) cfg.youtubePrivacy = b.youtubePrivacy!;
  save();
  res.json(cfg);
});

// ---- briefs: "make a clip about X (and sell Y)" from the web page or `npm run brief` / Claude Code /clip ----
app.post('/api/brief', (req, res) => {
  const b = req.body ?? {};
  const topic = String(b.topic ?? '').trim();
  if (!topic) return bad(res, 'ใส่หัวข้อคลิป');
  let productId: string | undefined = b.productId || undefined;
  if (productId && !listProducts().some((p) => p.id === productId)) return bad(res, 'ไม่พบสินค้านี้');
  if (!productId && String(b.productName ?? '').trim())
    productId = upsertProduct({
      name: String(b.productName).trim(),
      links: {tiktokShop: b.tiktokShop || undefined, shopee: b.shopee || undefined, lazada: b.lazada || undefined},
      features: String(b.features ?? '').split(/\n|,/).map((x: string) => x.trim()).filter(Boolean),
    }).id;
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12);
  const id = `brief-${stamp}`;
  const idea = {
    id,
    title: topic,
    style: productId ? 'รีวิวสินค้า' : '',
    pillar: b.pillar === 'โซลาร์เซลล์' ? 'โซลาร์เซลล์' : 'ไฟฟ้าในบ้าน',
    kind: productId ? 'sell' : 'edu',
    productId,
    brief: true,
    hook: '',
    outline: [],
    notes: String(b.notes ?? '').trim(),
    realFootage: 'none',
    whyNow: 'เจ้าของช่องสั่งเอง',
  };
  const file = `brief-${stamp}.json`;
  fs.mkdirSync(path.join(REPO_ROOT, 'ideas'), {recursive: true});
  fs.writeFileSync(path.join(REPO_ROOT, 'ideas', file), JSON.stringify({ideas: [idea]}, null, 2));
  const job = createJob('script', {file: `ideas/${file}`, n: 1, ideaKey: `${file}#1`, auto: true, brief: true});
  res.json({job, productId});
});

app.get('/api/products', (_req, res) => {
  const r = latestResearch();
  res.json({products: listProducts(), research: {file: r.file, at: r.at, tips: r.tips}, lastResearchAt: getDb().autopilotState.lastResearchAt});
});

app.put('/api/products/:id', (req, res) => {
  const all = listProducts();
  const p = all.find((x) => x.id === req.params.id);
  if (!p) return bad(res, 'ไม่พบสินค้า', 404);
  const b = req.body ?? {};
  if (typeof b.active === 'boolean') {
    p.active = b.active;
    if (b.active) p.candidate = false;
  }
  if (b.links) for (const k of ['tiktokShop', 'shopee', 'lazada'] as const) if (typeof b.links[k] === 'string') p.links[k] = b.links[k].trim();
  if (typeof b.name === 'string' && b.name.trim()) p.name = b.name.trim();
  saveProducts(all);
  res.json(p);
});

app.post('/api/research', (_req, res) => {
  if (getDb().jobs.some((j) => j.kind === 'research' && (j.status === 'queued' || j.status === 'running'))) return bad(res, 'กำลังรีเสิร์ชอยู่แล้ว');
  getDb().autopilotState.lastResearchAt = nowIso();
  res.json(createJob('research', {auto: true}));
});

app.post('/api/autopilot/run', (_req, res) => {
  void tick(true);
  res.json({ok: true});
});

app.post('/api/autopilot/sync', async (_req, res) => {
  resetMetricoolDetection(); // the owner may have just added the connector
  const result = await syncStats();
  void pushMirror(true);
  res.json({result});
});

app.post('/api/clips/:id/qa', async (req, res) => {
  const c = clipOr404(req, res);
  if (!c) return;
  c.qa = await runQa(c.id, c.productId);
  save();
  res.json(clipView(c, true));
});

app.get('/api/clips/:id/captions', (req, res) => {
  const c = clipOr404(req, res);
  if (!c) return;
  res.json({captions: readCaptions(c.id), final: postTexts(c.id, c.productId)});
});

app.put('/api/clips/:id/captions', (req, res) => {
  const c = clipOr404(req, res);
  if (!c) return;
  const b = req.body;
  if (!b?.youtube?.title) return bad(res, 'ต้องมีชื่อคลิป YouTube');
  writeCaptions(c.id, {youtube: {title: String(b.youtube.title), description: String(b.youtube.description ?? '')}, tiktok: String(b.tiktok ?? ''), facebook: String(b.facebook ?? ''), instagram: String(b.instagram ?? ''), hashtags: Array.isArray(b.hashtags) ? b.hashtags.map(String) : []});
  res.json({captions: readCaptions(c.id), final: postTexts(c.id, c.productId)});
});

app.post('/api/clips/:id/captions/generate', (req, res) => {
  const c = clipOr404(req, res);
  if (!c) return;
  if (activeJobFor(c.id)) return bad(res, 'คลิปนี้มีงานค้างอยู่แล้ว');
  res.json(createJob('captions', {clipId: c.id}));
});

// "Post now": approve and publish on the next autopilot tick (within seconds), ignoring the time slots.
app.post('/api/clips/:id/publish', (req, res) => {
  const c = clipOr404(req, res);
  if (!c) return;
  if (c.sample) return bad(res, 'คลิปตัวอย่างโพสต์ไม่ได้');
  if (!c.publications.length && !PLATFORMS.some((p) => getDb().autopilot.platforms[p] && connected(p))) return bad(res, 'ยังไม่ได้เชื่อมต่อแพลตฟอร์มใดเลย ไปที่หน้า Autopilot เพื่อเชื่อมต่อ');
  if (c.status !== 'published') c.status = 'approved';
  c.approvedAt ??= nowIso();
  c.postNow = true;
  save();
  setTimeout(() => void tick(), 500);
  res.json(clipView(c, true));
});

// ---- files -----------------------------------------------------------------------------------------
app.use('/media/out', express.static(VIDEO_DIR));
app.use('/media/public', express.static(path.join(REPO_ROOT, 'public')));
const dist = path.join(DASHBOARD_ROOT, 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api|media).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  bad(res, err.message, 500);
});

recoverJobs();
syncClipsFromRepo();
startAutopilot();
startMirror();
// First start: fill the dashboard with clearly labelled sample data so every screen has something to show.
if (process.env.STUDIO_SAMPLE !== '0') {
  const db = getDb();
  if (!db.income.length && !db.views.length && !Object.keys(db.clips).length) loadSample();
}
const port = Number(process.env.PORT ?? 8787);
// On the owner's computer (tokens on disk) only this computer may open it, unless a password is set.
const host = process.env.HOST ?? (PIPELINE === 'local' && !PASSWORD ? '127.0.0.1' : '0.0.0.0');
app.listen(port, host, () => console.log(`Clip Studio dashboard: http://localhost:${port}  (pipeline: ${REPO_ROOT})`));
