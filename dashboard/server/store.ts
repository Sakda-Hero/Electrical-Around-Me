// JSON file store. One person uses this dashboard, so a single file written atomically is enough;
// swap this module for SQLite/Postgres if it ever needs more.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {DEFAULT_AUTOPILOT, type Db} from './types';

export const DASHBOARD_ROOT = path.resolve(import.meta.dirname, '..');
// The clip pipeline (package.json with ideas/script/stock/tts/render/revise) lives one level up.
export const REPO_ROOT = path.resolve(process.env.STUDIO_REPO ?? path.join(DASHBOARD_ROOT, '..'));
export const DATA_DIR = path.resolve(process.env.STUDIO_DATA_DIR ?? path.join(DASHBOARD_ROOT, 'data'));
const FILE = path.join(DATA_DIR, 'studio.json');

export type PipelineMode = 'local' | 'remote' | 'off';
export const PIPELINE: PipelineMode = (['remote', 'off'].includes(process.env.STUDIO_PIPELINE ?? '') ? process.env.STUDIO_PIPELINE : 'local') as PipelineMode;
// Changes on every start, so the worker can tell that the server's disk was wiped (Render free plan).
export const INSTANCE_ID = crypto.randomUUID();

const empty = (): Db => ({
  rev: 0,
  remote: {clips: {}, ideas: {}},
  clips: {},
  income: [],
  views: [],
  jobs: [],
  sampleIdeas: [],
  settings: {ttsEngine: '', usdToThb: 35},
  autopilot: structuredClone(DEFAULT_AUTOPILOT),
  autopilotState: {picks: [], doneSlots: [], log: []},
});

let db: Db | null = null;

export function getDb(): Db {
  if (!db) {
    db = fs.existsSync(FILE) ? {...empty(), ...JSON.parse(fs.readFileSync(FILE, 'utf8'))} : empty();
    // settings added after the file was first written
    db!.autopilot = {...DEFAULT_AUTOPILOT, ...db!.autopilot, platforms: {...DEFAULT_AUTOPILOT.platforms, ...db!.autopilot?.platforms}};
    // first version had one list of times for every platform
    if (Array.isArray(db!.autopilot.postTimes)) db!.autopilot.postTimes = structuredClone(DEFAULT_AUTOPILOT.postTimes);
  }
  return db!;
}

let timer: NodeJS.Timeout | null = null;
export function save(now = false) {
  const write = () => {
    fs.mkdirSync(DATA_DIR, {recursive: true});
    const tmp = `${FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(getDb(), null, 1));
    fs.renameSync(tmp, FILE);
  };
  if (now) return write();
  if (timer) clearTimeout(timer);
  timer = setTimeout(write, 200);
}

export function replaceDb(next: Db) {
  db = next;
  save(true);
}

export const newId = () => crypto.randomUUID().slice(0, 8);
export const nowIso = () => new Date().toISOString();
