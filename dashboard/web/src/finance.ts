// Cost and profit maths, kept in one place so every page agrees.
import type {Expense, IncomeEntry, UsageRecord, ViewStat, Platform} from '../../server/types';
import {PLATFORM_ORDER} from './format';

const monthStart = (m: string) => `${m}-01`;
const monthEnd = (m: string) => {
  const [y, mo] = m.split('-').map(Number);
  return new Date(Date.UTC(y, mo, 0)).toISOString().slice(0, 10);
};

// What one subscription costs in a month (a yearly plan counts 1/12 a month).
export function subscriptionInMonth(e: Expense, m: string) {
  if (e.kind !== 'subscription' || !e.start) return 0;
  if (e.start > monthEnd(m) || (e.end && e.end < monthStart(m))) return 0;
  return e.cycle === 'yearly' ? e.amount / 12 : e.amount;
}

export function costInMonth(expenses: Expense[], m: string) {
  return expenses.reduce((a, e) => a + (e.kind === 'one-off' ? (e.date?.startsWith(m) ? e.amount : 0) : subscriptionInMonth(e, m)), 0);
}

export const incomeInMonth = (income: IncomeEntry[], m: string) => income.filter((i) => i.date.startsWith(m)).reduce((a, i) => a + i.amount, 0);

// Baht per credit for a service, from the plan price and the credits it includes.
export function creditRate(expenses: Expense[], service: string): number | null {
  const plan = expenses.find((e) => e.kind === 'subscription' && e.service === service && e.creditQuota && !e.end) ?? expenses.find((e) => e.service === service && e.creditQuota);
  return plan?.creditQuota ? plan.amount / plan.creditQuota : null;
}

// Cost a clip used: its credits at the plan rate, plus one-off costs tagged with the clip.
export function clipCost(expenses: Expense[], usage: UsageRecord[], clipId: string) {
  let thb = 0;
  let credits = 0;
  let unpriced = 0;
  for (const u of usage.filter((u) => u.clipId === clipId)) {
    credits += u.credits;
    const r = creditRate(expenses, u.service);
    if (r === null) unpriced += u.credits;
    else thb += u.credits * r;
  }
  thb += expenses.filter((e) => e.kind === 'one-off' && e.clipId === clipId).reduce((a, e) => a + e.amount, 0);
  return {thb, credits, unpriced};
}

// Which platforms have real numbers in the dashboard, and from where.
export function platformSources(views: ViewStat[]) {
  return Object.fromEntries(
    PLATFORM_ORDER.map((p) => {
      const rows = views.filter((v) => v.platform === p && v.origin !== 'sample');
      const last = rows.map((v) => v.date).sort().pop();
      const origins = [...new Set(rows.map((v) => v.origin.replace(/^csv:/, '')))];
      return [p, {rows: rows.length, last, origins}];
    }),
  ) as Record<Platform, {rows: number; last?: string; origins: string[]}>;
}

export const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
