import type {IncomeEntry, Platform, ViewStat} from '../../server/types';
import {PLATFORM_ORDER, PLATFORM_COLOR, monthLabel, ym} from './format';
import {PLATFORM_LABEL} from '../../server/types';
import type {Bucket, Series} from './charts';

export const platformSeries = (withNone = false): Series[] => [
  ...PLATFORM_ORDER.map((p) => ({key: p, label: PLATFORM_LABEL[p], color: PLATFORM_COLOR[p]})),
  ...(withNone ? [{key: 'none', label: 'ไม่ระบุแพลตฟอร์ม', color: PLATFORM_COLOR.none}] : []),
];

export function byMonth<T extends {date: string; platform: string}>(rows: T[], months: string[], value: (r: T) => number): Bucket[] {
  return months.map((m) => {
    const values: Record<string, number> = {};
    for (const r of rows) if (ym(r.date) === m) values[r.platform] = (values[r.platform] ?? 0) + value(r);
    return {key: m, label: monthLabel(m), values};
  });
}

export const sum = <T,>(rows: T[], f: (r: T) => number) => rows.reduce((a, r) => a + f(r), 0);
export const inMonth = (m: string) => (r: {date: string}) => ym(r.date) === m;
export const inRange = (from: string | null) => (r: {date: string}) => !from || r.date >= from;

export function totalsBy<T, K extends string>(rows: T[], key: (r: T) => K, value: (r: T) => number) {
  const out = {} as Record<K, number>;
  for (const r of rows) out[key(r)] = (out[key(r)] ?? 0) + value(r);
  return out;
}

export function clipViews(views: ViewStat[], clipId: string) {
  const per = {} as Record<Platform, number>;
  for (const v of views) if (v.clipId === clipId) per[v.platform] = (per[v.platform] ?? 0) + v.views;
  return per;
}
export const clipIncome = (income: IncomeEntry[], clipId: string) => sum(income.filter((i) => i.clipId === clipId), (i) => i.amount);

export function change(cur: number, prev: number) {
  if (!prev) return null;
  return (cur - prev) / prev;
}
