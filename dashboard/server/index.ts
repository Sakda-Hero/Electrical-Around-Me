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
import {PLATFORMS, INCOME_SOURCES, type IncomeEntry, type ViewStat, type Platform} from './types';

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

const KEYS = [
  {key: 'ANTHROPIC_API_KEY', label: 'Claude API (ไม่จำเป็นถ้าใช้ Claude Code บนเครื่อง)', required: false},
  {key: 'PIXABAY_API_KEY', label: 'Pixabay (ภาพ stock)', required: true},
  {key: 'GEMINI_API_KEY', label: 'Gemini TTS (เสียงพากย์)', required: false},
  {key: 'BOTNOI_API_KEY', label: 'Botnoi Voice (เสียงพากย์)', required: false},
  {key: 'AZURE_SPEECH_KEY', label: 'Azure Speech (เสียงพากย์)', required: false},
  {key: 'PEXELS_API_KEY', label: 'Pexels (ภาพ stock สำรอง)', required: false},
  {key: 'CHROME_PATH', label: 'Chrome สำหรับเรนเดอร์', required: false},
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
// First start: fill the dashboard with clearly labelled sample data so every screen has something to show.
if (process.env.STUDIO_SAMPLE !== '0') {
  const db = getDb();
  if (!db.income.length && !db.views.length && !Object.keys(db.clips).length) loadSample();
}
const port = Number(process.env.PORT ?? 8787);
app.listen(port, () => console.log(`Clip Studio dashboard: http://localhost:${port}  (pipeline: ${REPO_ROOT})`));
