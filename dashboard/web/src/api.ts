import {useEffect, useState, useCallback} from 'react';
import type {ClipMeta, ClipStatus, Expense, Idea, IncomeEntry, Job, Settings, UsageRecord, ViewStat} from '../../server/types';

export type ClipView = Omit<ClipMeta, 'status'> & {
  status: ClipStatus;
  hasScript: boolean;
  style?: string;
  sceneCount?: number;
  duration?: number;
  video: {url: string; renderedAt: string} | null;
  thumb?: string;
  missingFootage: {need?: string; real?: boolean}[];
  activeJob: {id: string; kind: string; status: string; step?: string} | null;
  scenes?: {type: string; narration: string; duration?: number; need?: string; real?: boolean; src?: string}[];
  factChecks?: {claim: string; source: string}[];
  caption?: string;
  hashtags?: string[];
  safetyNote?: boolean;
};
export type JobSummary = Omit<Job, 'log'> & {logTail: string};
export interface State {
  clips: ClipView[];
  ideas: Idea[];
  income: IncomeEntry[];
  views: ViewStat[];
  expenses: Expense[];
  usage: UsageRecord[];
  jobs: JobSummary[];
  settings: Settings;
  keys: {key: string; label: string; required: boolean; set: boolean}[];
  pulls: {id: string; label: string; needs: string; configured: boolean; lastRun?: string; ok?: boolean; message?: string}[];
  connectors: {id: string; platform: string; label: string; needs: string; configured: boolean}[];
  adapters: {id: string; label: string; platform?: string; hint: string; columns: string}[];
  dryRun: boolean;
  pipeline: 'local' | 'remote' | 'off';
  writer: 'api' | 'claude-code' | null;
  worker: {lastSeen: string; host: string; writer: string | null; keys: string[]; online: boolean} | null;
  hasSample: boolean;
}

export async function api<T = any>(path: string, body?: unknown, method?: string): Promise<T> {
  const res = await fetch(path, {
    method: method ?? (body === undefined ? 'GET' : 'POST'),
    headers: body === undefined ? undefined : {'Content-Type': 'application/json'},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `เกิดข้อผิดพลาด (${res.status})`);
  return data;
}

let listeners: (() => void)[] = [];
export const refreshAll = () => listeners.forEach((l) => l());

export function useStudio() {
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    api<State>('/api/state')
      .then((s) => (setState(s), setError(null)))
      .catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    load();
    listeners.push(load);
    return () => void (listeners = listeners.filter((l) => l !== load));
  }, [load]);
  // Poll faster while a job is running so the board moves on its own.
  const busy = state?.jobs.some((j) => j.status === 'running' || j.status === 'queued');
  useEffect(() => {
    const t = setInterval(load, busy ? 2500 : 15000);
    return () => clearInterval(t);
  }, [busy, load]);
  return {state, error, reload: load};
}
