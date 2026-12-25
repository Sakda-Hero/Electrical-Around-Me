// The posting feed: clip status per platform, the posting calendar and the owner's daily to-do list.
// Built hourly by the cloud refresh (failab/status-refresh/*.py) and delivered here two ways:
//   1. pulled from FEED_URL (a folder holding status.json, calendar.json, todo.json), every 15 minutes;
//   2. pushed by the worker on the owner's computer: POST /api/worker/feed {status, calendar, todo}.
// Holds no money figures. Kept in DATA_DIR/feed.json so a restart shows the last copy at once.
import fs from 'node:fs';
import path from 'node:path';
import {DATA_DIR, nowIso} from './store';

export const FEED_URL = (process.env.FEED_URL ?? 'https://raw.githubusercontent.com/Sakda-Hero/electrical-around-me/failab-feed/feed').replace(/\/$/, '');
const FILE = path.join(DATA_DIR, 'feed.json');
const PARTS = ['status', 'calendar', 'todo'] as const;
type Part = (typeof PARTS)[number];

export interface Feed {
  status: unknown[];
  calendar: unknown[];
  todo: unknown[];
  asOf: Partial<Record<Part, string>>; // when the refresh built each part (Bangkok time)
  receivedAt: string | null; // when this server got it
  source: 'url' | 'worker' | null;
  lastTry?: {at: string; ok: boolean; message: string};
}

let feed: Feed = {status: [], calendar: [], todo: [], asOf: {}, receivedAt: null, source: null};
try {
  feed = {...feed, ...JSON.parse(fs.readFileSync(FILE, 'utf8'))};
} catch {}

const persist = () => {
  fs.mkdirSync(DATA_DIR, {recursive: true});
  fs.writeFileSync(FILE, JSON.stringify(feed));
};

export const getFeed = () => feed;

/** Accepts {status, calendar, todo}, each either an array of rows or the {rows, asOf} file the scripts write. */
export function setFeed(body: Record<string, unknown>, source: Feed['source']) {
  let got = 0;
  for (const p of PARTS) {
    const v = body[p] as {rows?: unknown[]; asOf?: string} | unknown[] | undefined;
    const rows = Array.isArray(v) ? v : Array.isArray(v?.rows) ? v.rows : null;
    if (!rows) continue;
    feed[p] = rows;
    if (!Array.isArray(v) && v?.asOf) feed.asOf[p] = v.asOf;
    got++;
  }
  if (!got) return 'ไม่มีข้อมูล status, calendar หรือ todo';
  feed.receivedAt = nowIso();
  feed.source = source;
  persist();
  return null;
}

export async function pullFeed() {
  const at = nowIso();
  if (!FEED_URL || FEED_URL === 'off') return;
  try {
    const body: Record<string, unknown> = {};
    for (const p of PARTS) {
      const r = await fetch(`${FEED_URL}/${p}.json?t=${Date.now()}`, {signal: AbortSignal.timeout(20000)});
      if (r.ok) body[p] = await r.json();
      else if (r.status !== 404) throw new Error(`${p}.json: HTTP ${r.status}`);
    }
    const err = setFeed(body, 'url');
    feed.lastTry = {at, ok: !err, message: err ?? 'ok'};
  } catch (e) {
    feed.lastTry = {at, ok: false, message: (e as Error).message};
  }
  persist();
}

export function scheduleFeed() {
  void pullFeed();
  setInterval(() => void pullFeed(), 15 * 60 * 1000).unref();
}
