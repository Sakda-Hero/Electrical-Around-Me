// Online view: the computer that makes the clips sends a copy of the dashboard's data to the hosted
// dashboard (Render) every few minutes, so the owner can check views, income, the queue and the
// autopilot log from a phone. The hosted copy is read-only; all work still happens on the computer.
// Set STUDIO_SERVER_URL (the hosted address) and STUDIO_WORKER_TOKEN (same value as on the server) in .env.
import os from 'node:os';
import crypto from 'node:crypto';
import {getDb, nowIso, PIPELINE} from './store';
import {listClipIds, readClipFile} from './repo';
import {connectionStatus} from './oauth';
import {metricoolServer} from './metricool';
import {logAutopilot} from './autopilot-log';

const URL_ = process.env.STUDIO_SERVER_URL?.replace(/\/+$/, '');
const TOKEN = process.env.STUDIO_WORKER_TOKEN;
let lastHash = '';
let lastOk = 0;
let failing = false;
export const mirrorState = {enabled: false, lastOkAt: null as string | null, error: null as string | null, url: URL_ ?? null};

function snapshot() {
  const {remote, worker, mirror, jobs, ...db} = getDb();
  const specs: Record<string, {json: unknown; hash: string}> = {};
  for (const id of listClipIds()) {
    const f = readClipFile(id);
    if (f) {
      const text = JSON.stringify(f);
      specs[id] = {json: f, hash: crypto.createHash('sha1').update(text).digest('hex')};
    }
  }
  return {
    db: {
      ...db,
      jobs: jobs.slice(0, 30).map((j) => ({...j, log: j.log.slice(-2000)})),
      autopilotState: {...db.autopilotState, log: db.autopilotState.log.slice(0, 150)},
    },
    specs,
    host: os.hostname().slice(0, 60),
    connections: connectionStatus(),
    metricool: Boolean(metricoolServer()),
  };
}

export async function pushMirror(force = false) {
  if (!URL_ || !TOKEN) return;
  const body = JSON.stringify(snapshot());
  const hash = crypto.createHash('sha1').update(body).digest('hex');
  // unchanged data still goes every 10 minutes: keeps the free server awake and refills it after a restart
  if (!force && hash === lastHash && Date.now() - lastOk < 10 * 60_000) return;
  try {
    const r = await fetch(`${URL_}/api/worker/mirror`, {
      method: 'POST',
      headers: {'content-type': 'application/json', authorization: `Bearer ${TOKEN}`, 'x-worker-host': os.hostname().slice(0, 60)},
      body,
      signal: AbortSignal.timeout(90_000), // a sleeping free server takes up to a minute to wake
    });
    if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 200)}`);
    lastHash = hash;
    lastOk = Date.now();
    mirrorState.lastOkAt = nowIso();
    mirrorState.error = null;
    if (failing) logAutopilot('info', 'ส่งข้อมูลขึ้นเว็บออนไลน์ได้อีกครั้ง');
    failing = false;
  } catch (e) {
    mirrorState.error = (e as Error).message;
    if (!failing) logAutopilot('warn', `ส่งข้อมูลขึ้นเว็บออนไลน์ไม่สำเร็จ: ${mirrorState.error}`);
    failing = true;
  }
}

export function startMirror() {
  if (PIPELINE !== 'local' || !URL_ || !TOKEN) return;
  mirrorState.enabled = true;
  setTimeout(() => void pushMirror(true), 20_000);
  setInterval(() => void pushMirror(), 3 * 60_000).unref();
}
