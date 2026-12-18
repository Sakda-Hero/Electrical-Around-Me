// Job queue for the clip pipeline. Jobs run one at a time, either here (STUDIO_PIPELINE=local, the default)
// or on the owner's computer through the worker (STUDIO_PIPELINE=remote, used on the hosted dashboard).
import {spawn, type ChildProcess} from 'node:child_process';
import {getDb, save, newId, nowIso, REPO_ROOT} from './store';
import {readClipFile, listClipIds} from './repo';
import {planSteps, stepCommand, pickWriter, lastError} from './pipeline';
import type {Job, JobKind} from './types';
import {JOB_KIND_LABEL} from './types';

import {PIPELINE} from './store';
export const PIPELINE_OFF = PIPELINE === 'off';
const DRY_RUN = process.env.STUDIO_DRY_RUN === '1';
const MAX_LOG = 200_000;
let running: {job: Job; child: ChildProcess | null} | null = null;

export function createJob(kind: JobKind, payload: Record<string, any>): Job {
  if (PIPELINE_OFF) throw new Error('เซิร์ฟเวอร์นี้ปิดการสั่งผลิตคลิปไว้');
  const db = getDb();
  const id = payload.clipId as string | undefined;
  const title = id ? `${JOB_KIND_LABEL[kind]}: ${db.clips[id]?.title ?? readClipFile(id)?.title ?? id}` : JOB_KIND_LABEL[kind];
  const job: Job = {id: newId(), kind, clipId: id, title, steps: planSteps(kind, payload), currentStep: 0, status: 'queued', log: '', createdAt: nowIso(), payload};
  db.jobs.unshift(job);
  db.jobs = db.jobs.slice(0, 100);
  save();
  pump();
  return job;
}

export function cancelJob(jobId: string) {
  const job = getDb().jobs.find((j) => j.id === jobId);
  if (!job || (job.status !== 'queued' && job.status !== 'running')) return false;
  const wasRunning = job.status === 'running';
  job.status = 'cancelled';
  job.endedAt = nowIso();
  if (wasRunning && running?.job === job) running.child?.kill('SIGTERM');
  // A remote worker sees the cancellation on its next log/heartbeat call and stops the process.
  save();
  return true;
}

export const activeJobFor = (clipId: string) =>
  getDb().jobs.find((j) => j.clipId === clipId && (j.status === 'queued' || j.status === 'running'));

export function appendLog(job: Job, text: string) {
  job.log = (job.log + text).slice(-MAX_LOG);
  save();
}

// ---- local runner ------------------------------------------------------------------------------------
function pump() {
  if (PIPELINE !== 'local' || running) return;
  const job = [...getDb().jobs].reverse().find((j) => j.status === 'queued');
  if (!job) return;
  job.status = 'running';
  job.startedAt = nowIso();
  running = {job, child: null};
  save();
  const before = new Set(listClipIds());
  runStep(job, 0, before);
}

function runStep(job: Job, i: number, before: Set<string>) {
  const done = (ok: boolean, error?: string) => {
    finishJob(job, ok, error, ok ? {clipId: listClipIds().find((c) => !before.has(c))} : {});
    running = null;
    setImmediate(pump);
  };
  if (job.status !== 'running') return done(false);
  if (i >= job.steps.length) return done(true);
  job.currentStep = i;
  const step = job.steps[i];
  let cmd: string[];
  try {
    cmd = stepCommand(step, {ttsEngine: getDb().settings.ttsEngine, writer: pickWriter()});
  } catch (e) {
    return done(false, `${step.label}: ${(e as Error).message}`);
  }
  appendLog(job, `\n▶ ${step.label}\n$ ${cmd.map((a) => (/\s/.test(a) ? JSON.stringify(a.length > 80 ? a.slice(0, 77) + '…' : a) : a)).join(' ')}\n`);
  if (DRY_RUN) {
    setTimeout(() => (appendLog(job, '(ทดลอง: STUDIO_DRY_RUN=1 ไม่ได้รันจริง)\n'), runStep(job, i + 1, before)), 1500);
    return;
  }
  const [bin, ...args] = cmd;
  const child = spawn(bin, args, {stdio: ['ignore', 'pipe', 'pipe'], cwd: REPO_ROOT, env: {...process.env, FORCE_COLOR: '0'}, shell: process.platform === 'win32'});
  running!.child = child;
  child.stdout.on('data', (d) => appendLog(job, d.toString()));
  child.stderr.on('data', (d) => appendLog(job, d.toString()));
  child.on('error', (e) => done(false, e.message));
  child.on('close', (code) => {
    if (code === 0) runStep(job, i + 1, before);
    else done(false, job.status === 'cancelled' ? undefined : `${step.label} ล้มเหลว${lastError(job.log)}`);
  });
}

// Other modules (autopilot) react to finished jobs.
type DoneListener = (job: Job) => void;
const listeners: DoneListener[] = [];
export const onJobDone = (fn: DoneListener) => listeners.push(fn);

// ---- shared ending -------------------------------------------------------------------------------------
export function finishJob(job: Job, ok: boolean, error?: string, result: {clipId?: string} = {}) {
  if (job.status === 'running') job.status = ok ? 'done' : 'failed';
  job.error = error;
  job.endedAt = nowIso();
  if (job.status === 'done') afterSuccess(job, result);
  save();
  for (const fn of listeners)
    try {
      fn(job);
    } catch (e) {
      console.error(e);
    }
}

// Move the clip along the production board once a job has worked.
function afterSuccess(job: Job, result: {clipId?: string}) {
  const db = getDb();
  const now = nowIso();
  if (job.kind === 'script') {
    const id = result.clipId ?? job.log.match(/saved clips\/([^/\s]+)\/clip\.json/)?.[1];
    if (!id) return;
    const clip = readClipFile(id);
    db.clips[id] = {
      id,
      title: clip?.title ?? id,
      status: 'picked',
      createdAt: now,
      updatedAt: now,
      comments: [],
      publications: [],
      ideaKey: job.payload?.ideaKey as string,
    };
    job.clipId = id;
  }
  if ((job.kind === 'produce' || job.kind === 'render' || job.kind === 'revise') && job.clipId) {
    const meta = db.clips[job.clipId];
    if (!meta) return;
    if (meta.status !== 'published') meta.status = 'review';
    if (job.kind === 'revise') {
      const sent = (job.payload?.commentIds as string[]) ?? [];
      meta.comments.forEach((c) => sent.includes(c.id) && (c.sentAt = now));
      const clip = readClipFile(meta.id);
      if (clip) meta.title = clip.title;
    }
    meta.updatedAt = now;
  }
}

// A job that was running when this server stopped will never finish here: mark it.
// (In remote mode the worker may still be on it; it reports back and the job is closed then.)
export function recoverJobs() {
  if (PIPELINE === 'local')
    for (const j of getDb().jobs)
      if (j.status === 'running') {
        j.status = 'failed';
        j.error = 'เซิร์ฟเวอร์หยุดระหว่างทำงาน';
      }
  save();
  pump();
}

