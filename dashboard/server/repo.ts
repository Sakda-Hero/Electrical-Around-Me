// Where clip specs, idea files and videos come from.
// - local / off: straight from the repo on disk (clips/<id>/clip.json, ideas/*.json, out/<id>.mp4).
// - remote (hosted dashboard): from what the worker on the owner's computer last uploaded.
import fs from 'node:fs';
import path from 'node:path';
import {REPO_ROOT, DATA_DIR, PIPELINE, getDb} from './store';
import type {Idea} from './types';

export interface ClipFile {
  id: string;
  title: string;
  style: string;
  safetyNote?: boolean;
  scenes: {type: string; narration: string; duration?: number; src?: string; real?: boolean; need?: string; audio?: string}[];
  factChecks: {claim: string; source: string}[];
  caption: string;
  hashtags: string[];
}

const REMOTE = PIPELINE === 'remote';
export const VIDEO_DIR = REMOTE ? path.join(DATA_DIR, 'videos') : path.join(REPO_ROOT, 'out');
const validId = (id: string) => /^[a-z0-9][a-z0-9-]*$/i.test(id);

export function readClipFile(id: string): ClipFile | null {
  if (!validId(id)) return null;
  if (REMOTE) return getDb().remote.clips[id]?.json ?? null;
  const file = path.join(REPO_ROOT, 'clips', id, 'clip.json');
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

export function listClipIds(): string[] {
  if (REMOTE) return Object.keys(getDb().remote.clips);
  const dir = path.join(REPO_ROOT, 'clips');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, 'clip.json')));
}

export function videoInfo(id: string): {url: string; renderedAt: string} | null {
  if (!validId(id)) return null;
  const file = path.join(VIDEO_DIR, `${id}.mp4`);
  if (!fs.existsSync(file)) return null;
  const st = fs.statSync(file);
  return {url: `/media/out/${id}.mp4?v=${Math.floor(st.mtimeMs)}`, renderedAt: st.mtime.toISOString()};
}

// First stock/real image of the clip (local only; images stay on the owner's computer in remote mode).
export function thumbnail(clip: ClipFile | null): string | undefined {
  if (REMOTE) return undefined;
  const src = clip?.scenes.find((s) => s.type === 'media' && s.src)?.src;
  return src ? `/media/public/${src}` : undefined;
}

export function estDuration(clip: ClipFile | null): number | undefined {
  if (!clip) return undefined;
  // Same fallback as the template: about 6 Thai characters a second when TTS has not measured it.
  return clip.scenes.reduce((a, s) => a + (s.duration ?? Math.max(2, s.narration.length / 6)), 0);
}

function ideaFiles(): [string, any][] {
  if (REMOTE) return Object.entries(getDb().remote.ideas).map(([f, v]) => [f, v.content]);
  const dir = path.join(REPO_ROOT, 'ideas');
  if (!fs.existsSync(dir)) return [];
  const out: [string, any][] = [];
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.json')))
    try {
      out.push([f, JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))]);
    } catch {
      /* half-written file: skip */
    }
  return out;
}

export function listIdeas(): Idea[] {
  const picked = new Map(Object.values(getDb().clips).filter((c) => c.ideaKey).map((c) => [c.ideaKey!, c.id]));
  const existing = new Set(listClipIds());
  const out: Idea[] = [];
  for (const [f, data] of ideaFiles().sort((a, b) => b[0].localeCompare(a[0])))
    (data?.ideas ?? []).forEach((i: Omit<Idea, 'key' | 'file' | 'n'>, idx: number) => {
      const key = `${f}#${idx + 1}`;
      // An idea whose clip already exists counts as picked even if it was scripted outside the dashboard.
      out.push({...i, key, file: `ideas/${f}`, n: idx + 1, pickedClipId: picked.get(key) ?? (existing.has(i.id) ? i.id : undefined)});
    });
  for (const i of getDb().sampleIdeas) out.push({...i, pickedClipId: picked.get(i.key) ?? i.pickedClipId});
  return out;
}
