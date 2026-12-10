// Runs the existing command-line pipeline one job at a time and keeps each job's log.
// A job is a list of steps (npm scripts in the repo root); a failing step stops the job.
import {spawn, type ChildProcess} from 'node:child_process';
import {getDb, save, newId, nowIso, REPO_ROOT} from './store';
import {readClipFile} from './repo';
import type {Job, JobKind} from './types';
import {JOB_KIND_LABEL} from './types';

const DRY_RUN = process.env.STUDIO_DRY_RUN === '1';
const MAX_LOG = 200_000;
let running: {job: Job; child: ChildProcess | null} | null = null;

const npm = (script: string, ...args: string[]) => ['npm', 'run', '--silent', script, '--', ...args];

function tts(id: string) {
  const engine = getDb().settings.ttsEngine;
  return npm('tts', id, ...(engine ? ['--engine', engine] : []));
}

// On a host without the pipeline's dependencies (e.g. Render), STUDIO_PIPELINE=off keeps the dashboard read-only.
export const PIPELINE_OFF = process.env.STUDIO_PIPELINE === 'off';

export function createJob(kind: JobKind, payload: Record<string, any>): Job {
  if (PIPELINE_OFF) throw new Error('เซิร์ฟเวอร์นี้ปิดการสั่งผลิตคลิปไว้ สั่งงานจากแดชบอร์ดที่รันบนเครื่องของคุณ');
  const db = getDb();
  const id = payload.clipId as string | undefined;
  let steps: Job['steps'];
  switch (kind) {
    case 'ideas':
      steps = [{label: 'Claude เสนอไอเดีย', cmd: npm('ideas', String(payload.count ?? 10))}];
      break;
    case 'script':
      steps = [{label: 'Claude เขียนสคริปต์', cmd: npm('script', payload.file, String(payload.n))}];
      break;
    case 'produce':
      steps = [
        {label: 'หาภาพ stock', cmd: npm('stock', id!)},
        {label: 'ทำเสียงพากย์', cmd: tts(id!)},
        {label: 'เรนเดอร์วิดีโอ', cmd: npm('render', id!)},
      ];
      break;
    case 'revise':
      steps = [
        {label: 'Claude แก้สคริปต์ตามคอมเมนต์', cmd: npm('revise', id!, payload.comments)},
        {label: 'หาภาพ stock (ฉากใหม่)', cmd: npm('stock', id!)},
        {label: 'ทำเสียงพากย์ (ประโยคที่แก้)', cmd: tts(id!)},
        {label: 'เรนเดอร์วิดีโอ', cmd: npm('render', id!)},
      ];
      break;
    case 'render':
      steps = [{label: 'เรนเดอร์วิดีโอ', cmd: npm('render', id!)}];
      break;
  }
  const title = id ? `${JOB_KIND_LABEL[kind]}: ${db.clips[id]?.title ?? readClipFile(id)?.title ?? id}` : JOB_KIND_LABEL[kind];
  const job: Job = {id: newId(), kind, clipId: id, title, steps, currentStep: 0, status: 'queued', log: '', createdAt: nowIso(), payload};
  db.jobs.unshift(job);
  db.jobs = db.jobs.slice(0, 100);
  save();
  pump();
  return job;
}

export function cancelJob(jobId: string) {
  const job = getDb().jobs.find((j) => j.id === jobId);
  if (!job) return false;
  if (job.status === 'queued') job.status = 'cancelled';
  else if (job.status === 'running' && running?.job === job) {
    job.status = 'cancelled';
    running.child?.kill('SIGTERM');
  } else return false;
  job.endedAt = nowIso();
  save();
  return true;
}

export const activeJobFor = (clipId: string) =>
  getDb().jobs.find((j) => j.clipId === clipId && (j.status === 'queued' || j.status === 'running'));

function append(job: Job, text: string) {
  job.log = (job.log + text).slice(-MAX_LOG);
  save();
}

function pump() {
  if (running) return;
  // Jobs are stored newest first; run the oldest queued one.
  const job = [...getDb().jobs].reverse().find((j) => j.status === 'queued');
  if (!job) return;
  job.status = 'running';
  job.startedAt = nowIso();
  running = {job, child: null};
  save();
  runStep(job, 0);
}

function finish(job: Job, ok: boolean, error?: string) {
  if (job.status === 'running') job.status = ok ? 'done' : 'failed';
  job.error = error;
  job.endedAt = nowIso();
  if (job.status === 'done') afterSuccess(job);
  running = null;
  save();
  setImmediate(pump);
}

function runStep(job: Job, i: number) {
  if (job.status !== 'running') return finish(job, false);
  if (i >= job.steps.length) return finish(job, true);
  job.currentStep = i;
  const step = job.steps[i];
  append(job, `\n▶ ${step.label}\n$ ${step.cmd.map((a) => (/\s/.test(a) ? JSON.stringify(a) : a)).join(' ')}\n`);
  if (DRY_RUN) {
    setTimeout(() => {
      append(job, '(ทดลอง: STUDIO_DRY_RUN=1 ไม่ได้รันจริง)\n');
      runStep(job, i + 1);
    }, 1500);
    return;
  }
  const [bin, ...args] = step.cmd;
  const child = spawn(bin, args, {cwd: REPO_ROOT, env: {...process.env, FORCE_COLOR: '0'}});
  running!.child = child;
  child.stdout.on('data', (d) => append(job, d.toString()));
  child.stderr.on('data', (d) => append(job, d.toString()));
  child.on('error', (e) => finish(job, false, e.message));
  child.on('close', (code) => {
    if (code === 0) runStep(job, i + 1);
    else finish(job, false, job.status === 'cancelled' ? undefined : `${step.label} ล้มเหลว${lastError(job.log)}`);
  });
}

// The most useful line of a failed step, e.g. "Gemini TTS 429: ... limit: 10 requests per day".
function lastError(log: string) {
  const lines = log.trim().split('\n').reverse();
  const line = lines.find((l) => /^\s*(Error|error)\b|Error:/.test(l) && !/^\s+at /.test(l));
  return line ? `: ${line.replace(/^\s*(Error:\s*)?/, '').slice(0, 300)}` : '';
}

// Move the clip along the production board once a job has worked.
function afterSuccess(job: Job) {
  const db = getDb();
  const now = nowIso();
  if (job.kind === 'script') {
    const m = job.log.match(/saved clips\/([^/\s]+)\/clip\.json/);
    if (!m) return;
    const clip = readClipFile(m[1]);
    db.clips[m[1]] = {
      id: m[1],
      title: clip?.title ?? m[1],
      status: 'picked',
      createdAt: now,
      updatedAt: now,
      comments: [],
      publications: [],
      ideaKey: job.payload?.ideaKey as string,
    };
    job.clipId = m[1];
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

// A job that was running when the server stopped will never finish: mark it.
export function recoverJobs() {
  for (const j of getDb().jobs)
    if (j.status === 'running') {
      j.status = 'failed';
      j.error = 'เซิร์ฟเวอร์หยุดระหว่างทำงาน';
    }
  save();
  pump();
}
