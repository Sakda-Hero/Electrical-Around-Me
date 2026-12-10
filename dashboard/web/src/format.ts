import type {Platform} from '../../server/types';

export const baht = (n: number, digits = 0) =>
  '฿' + n.toLocaleString('th-TH', {minimumFractionDigits: digits, maximumFractionDigits: digits});
export const int = (n: number) => Math.round(n).toLocaleString('th-TH');
export const compact = (n: number) =>
  n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e4 ? `${(n / 1e3).toFixed(n >= 1e5 ? 0 : 1)}K` : int(n);
export const pct = (n: number, digits = 0) => `${(n * 100).toFixed(digits)}%`;

const d = (s: string) => new Date(s.length === 10 ? s + 'T00:00:00' : s);
export const monthLabel = (ym: string) => d(ym + '-01').toLocaleDateString('th-TH', {month: 'short', year: '2-digit'});
export const monthLong = (ym: string) => d(ym + '-01').toLocaleDateString('th-TH', {month: 'long', year: 'numeric'});
export const dateLabel = (s: string) => d(s).toLocaleDateString('th-TH', {day: 'numeric', month: 'short', year: '2-digit'});
export const dateTime = (s: string) =>
  d(s).toLocaleString('th-TH', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'});
export const ago = (s: string) => {
  const m = Math.round((Date.now() - d(s).getTime()) / 60000);
  if (m < 1) return 'เมื่อสักครู่';
  if (m < 60) return `${m} นาทีที่แล้ว`;
  if (m < 60 * 24) return `${Math.round(m / 60)} ชม. ที่แล้ว`;
  return `${Math.round(m / 1440)} วันที่แล้ว`;
};
export const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

export const today = () => new Date().toISOString().slice(0, 10);
export const ym = (s: string) => s.slice(0, 7);
export function monthsBack(n: number, from = today()): string[] {
  const [y, m] = from.split('-').map(Number);
  return Array.from({length: n}, (_, i) => {
    const dt = new Date(Date.UTC(y, m - 1 - (n - 1 - i), 1));
    return dt.toISOString().slice(0, 7);
  });
}

// Fixed categorical order (validated palette slots 1-4): colour follows the platform, never its rank.
export const PLATFORM_ORDER: Platform[] = ['facebook', 'youtube', 'tiktok', 'instagram'];
export const PLATFORM_COLOR: Record<Platform | 'none', string> = {
  facebook: '#257de0',
  youtube: '#f47230',
  tiktok: '#00b894',
  instagram: '#f2a600',
  none: '#a3a3a3',
};
