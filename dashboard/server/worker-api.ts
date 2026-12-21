// API for the worker that runs on the owner's computer (see worker/index.ts).
// The hosted dashboard queues jobs; the worker claims them, runs the pipeline locally and reports back,
// uploads clip specs / idea files / rendered videos, and keeps a backup of the dashboard's data
// so a wiped server (Render free plan) gets its data back.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import {getDb, save, nowIso, INSTANCE_ID, PIPELINE} from './store';
import {VIDEO_DIR} from './repo';
import {appendLog, finishJob} from './jobs';
import {syncClipsFromRepo} from './clips';
import type {Db} from './types';

const TOKEN = process.env.STUDIO_WORKER_TOKEN;
export const router = express.Router();

router.use((req, res, next) => {
  if (PIPELINE !== 'remote' || !TOKEN) return res.status(404).json({error: 'worker API ปิดอยู่ (ต้องตั้ง STUDIO_PIPELINE=remote และ STUDIO_WORKER_TOKEN)'});
  const got = (req.headers.authorization ?? '').replace(/^Bearer\s+/i, '');
  const a = crypto.createHash('sha256').update(got).digest();
  const b = crypto.createHash('sha256').update(TOKEN).digest();
  if (!crypto.timingSafeEqual(a, b)) return res.status(401).json({error: 'worker token ไม่ถูกต้อง'});
  const db = getDb();
  db.worker = {
    lastSeen: nowIso(),
    host: String(req.headers['x-worker-host'] ?? 'worker').slice(0, 60),
    writer: (req.headers['x-worker-writer'] as string) || null,
    keys: String(req.headers['x-worker-keys'] ?? '').split(',').filter(Boolean),
  };
  next();
});

const realData = (db: Db) =>
  db.rev > 0 || db.income.some((i) => i.origin !== 'sample') || db.views.some((v) => v.origin !== 'sample');

router.get('/status', (_req, res) => {
  const db = getDb();
  const videos: Record<string, number> = {};
  if (fs.existsSync(VIDEO_DIR))
    for (const f of fs.readdirSync(VIDEO_DIR)) if (f.endsWith('.mp4')) videos[f.slice(0, -4)] = db.remote.clips[f.slice(0, -4)]?.video?.mtime ?? 0;
  res.json({
    instanceId: INSTANCE_ID,
    rev: db.rev,
    realData: realData(db),
    clips: Object.fromEntries(Object.entries(db.remote.clips).map(([id, c]) => [id, c.hash])),
    ideas: Object.fromEntries(Object.entries(db.remote.ideas).map(([f, c]) => [f, c.hash])),
    videos,
  });
});

// Changed clip specs / idea files, plus the full list of names so deleted ones disappear.
router.post('/sync', express.json({limit: '50mb'}), (req, res) => {
  const db = getDb();
  const {clips = {}, ideas = {}, clipIds, ideaFiles} = req.body;
  for (const [id, c] of Object.entries<any>(clips)) {
    if (!/^[a-z0-9][a-z0-9-]*$/i.test(id)) continue;
    db.remote.clips[id] = {json: c.json, hash: c.hash, video: c.video ?? db.remote.clips[id]?.video};
  }
  for (const [f, c] of Object.entries<any>(ideas)) if (/^[\w.-]+\.json$/.test(f)) db.remote.ideas[f] = c;
  if (Array.isArray(clipIds)) for (const id of Object.keys(db.remote.clips)) if (!clipIds.includes(id)) delete db.remote.clips[id];
  if (Array.isArray(ideaFiles)) for (const f of Object.keys(db.remote.ideas)) if (!ideaFiles.includes(f)) delete db.remote.ideas[f];
  save();
  syncClipsFromRepo();
  res.json({ok: true});
});

router.put('/video/:id', express.raw({type: '*/*', limit: '500mb'}), (req, res) => {
  const id = req.params.id;
  if (!/^[a-z0-9][a-z0-9-]*$/i.test(id) || !Buffer.isBuffer(req.body)) return res.status(400).json({error: 'bad request'});
  fs.mkdirSync(VIDEO_DIR, {recursive: true});
  fs.writeFileSync(path.join(VIDEO_DIR, `${id}.mp4`), req.body);
  const db = getDb();
  const mtime = Number(req.headers['x-mtime']) || Date.now();
  if (db.remote.clips[id]) db.remote.clips[id].video = {mtime, size: req.body.length, uploaded: true};
  // A new video for a clip still waiting on production means it was rendered on the computer: ready to review.
  if (db.clips[id]?.status === 'picked') db.clips[id].status = 'review';
  save();
  res.json({ok: true});
});

// Next job. The worker only asks when it is idle, so a job still marked running was cut off.
router.post('/claim', (_req, res) => {
  const db = getDb();
  for (const j of db.jobs)
    if (j.status === 'running') {
      j.status = 'failed';
      j.error = 'เครื่องที่รันงานหยุดระหว่างทำงาน';
      j.endedAt = nowIso();
    }
  const job = [...db.jobs].reverse().find((j) => j.status === 'queued');
  if (!job) return save(), res.json({job: null});
  job.status = 'running';
  job.startedAt = nowIso();
  job.currentStep = 0;
  save();
  res.json({job: {id: job.id, kind: job.kind, clipId: job.clipId, steps: job.steps}, ttsEngine: db.settings.ttsEngine});
});

router.post('/jobs/:id/progress', express.json({limit: '5mb'}), (req, res) => {
  const job = getDb().jobs.find((j) => j.id === req.params.id);
  if (!job) return res.json({cancelled: true});
  if (typeof req.body.step === 'number') job.currentStep = req.body.step;
  if (req.body.log) appendLog(job, String(req.body.log));
  else save();
  res.json({cancelled: job.status === 'cancelled'});
});

router.post('/jobs/:id/finish', express.json({limit: '5mb'}), (req, res) => {
  const job = getDb().jobs.find((j) => j.id === req.params.id);
  if (!job) return res.json({ok: false});
  if (req.body.log) appendLog(job, String(req.body.log));
  finishJob(job, Boolean(req.body.ok), req.body.error || undefined, {clipId: req.body.clipId || undefined});
  res.json({ok: true});
});

// Backup of everything a person entered (the worker keeps it on the owner's computer).
router.get('/backup', (_req, res) => {
  const {remote, worker, ...rest} = getDb();
  res.json({instanceId: INSTANCE_ID, db: rest});
});

// Put a backup back, only into a server that has nothing of its own yet.
router.post('/restore', express.json({limit: '50mb'}), (req, res) => {
  const db = getDb();
  if (realData(db)) return res.status(409).json({error: 'server already has data'});
  const b = req.body.db as Partial<Db>;
  if (!b || typeof b.rev !== 'number') return res.status(400).json({error: 'bad backup'});
  for (const k of ['clips', 'income', 'views', 'jobs', 'sampleIdeas', 'settings', 'rev'] as const) if (b[k] !== undefined) (db as any)[k] = b[k];
  for (const j of db.jobs) if (j.status === 'running') j.status = 'queued'; // the worker will pick it up again
  save(true);
  syncClipsFromRepo();
  res.json({ok: true, rev: db.rev});
});

// Read-only online copy sent by the computer that makes the clips (see server/mirror.ts).
router.post('/mirror', express.json({limit: '50mb'}), (req, res) => {
  const db = getDb();
  const b = req.body?.db as Partial<Db> | undefined;
  if (!b || typeof b.rev !== 'number' || typeof b.clips !== 'object') return res.status(400).json({error: 'bad mirror'});
  for (const k of ['clips', 'income', 'views', 'jobs', 'sampleIdeas', 'settings', 'autopilot', 'autopilotState', 'rev'] as const) if (b[k] !== undefined) (db as any)[k] = b[k];
  const specs = req.body.specs ?? {};
  db.remote.clips = Object.fromEntries(
    Object.entries<any>(specs)
      .filter(([id]) => /^[a-z0-9][a-z0-9-]*$/i.test(id))
      .map(([id, c]) => [id, {json: c.json, hash: String(c.hash), video: db.remote.clips[id]?.video}]),
  );
  db.mirror = {at: nowIso(), host: String(req.body.host ?? 'computer').slice(0, 60), connections: req.body.connections, metricool: Boolean(req.body.metricool)};
  save();
  res.json({ok: true});
});
