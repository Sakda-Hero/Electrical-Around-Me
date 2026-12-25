import {useEffect, useState, type ReactNode} from 'react';
import type {ClipStatus} from '../../server/types';
import {CLIP_STATUS_LABEL, PLATFORM_LABEL, type Platform} from '../../server/types';
import {PLATFORM_COLOR, pct} from './format';

export function Card({title, sub, action, children, className = ''}: {title?: ReactNode; sub?: ReactNode; action?: ReactNode; children: ReactNode; className?: string}) {
  return (
    <section className={`card ${className}`}>
      {(title || action) && (
        <header className="card-head">
          <div>
            {title && <h2>{title}</h2>}
            {sub && <p>{sub}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function Stat({label, value, delta, deltaLabel, foot, children}: {label: string; value: ReactNode; delta?: number | null; deltaLabel?: string; foot?: ReactNode; children?: ReactNode}) {
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-foot">
        {delta !== undefined && delta !== null && (
          <span className={`delta ${delta >= 0 ? 'up' : 'down'}`}>
            {delta >= 0 ? '▲' : '▼'} {pct(Math.abs(delta))}
          </span>
        )}
        {deltaLabel && <span className="muted">{deltaLabel}</span>}
        {foot}
      </div>
      {children}
    </div>
  );
}

export const SampleTag = () => <span className="tag tag-sample" title="ข้อมูลตัวอย่าง ไม่ใช่ตัวเลขจริง">ตัวอย่าง</span>;

export function PlatformDot({p}: {p: Platform | 'none'}) {
  return (
    <span className="pdot">
      <i style={{background: PLATFORM_COLOR[p]}} />
      {p === 'none' ? 'ไม่ระบุ' : PLATFORM_LABEL[p]}
    </span>
  );
}

const STATUS_TONE: Record<ClipStatus, string> = {
  idea: 'gray',
  picked: 'blue',
  producing: 'violet',
  review: 'amber',
  approved: 'green',
  published: 'teal',
};
export function StatusPill({s}: {s: ClipStatus}) {
  return <span className={`pill pill-${STATUS_TONE[s]}`}>{CLIP_STATUS_LABEL[s]}</span>;
}

export function Segmented<T extends string>({value, options, onChange}: {value: T; options: [T, string][]; onChange: (v: T) => void}) {
  return (
    <div className="segmented" role="tablist">
      {options.map(([v, l]) => (
        <button key={v} role="tab" aria-selected={v === value} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>
          {l}
        </button>
      ))}
    </div>
  );
}

export function Empty({children}: {children: ReactNode}) {
  return <div className="empty">{children}</div>;
}

// Toast for action results/errors.
let push: (m: {text: string; tone: 'ok' | 'err'}) => void = () => {};
export const toast = (text: string, tone: 'ok' | 'err' = 'ok') => push({text, tone});
export function Toasts() {
  const [items, setItems] = useState<{id: number; text: string; tone: string}[]>([]);
  useEffect(() => {
    push = (m) => {
      const id = Date.now() + Math.random();
      setItems((x) => [...x, {...m, id}]);
      setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), m.tone === 'err' ? 7000 : 3500);
    };
  }, []);
  return (
    <div className="toasts" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`toast toast-${t.tone}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

// Wraps an async action with busy state + toast.
export function useAction() {
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try {
      await fn();
      if (ok) toast(ok);
      return true;
    } catch (e) {
      toast((e as Error).message, 'err');
      return false;
    } finally {
      setBusy(false);
    }
  };
  return [busy, run] as const;
}

export const Icon = {
  plan: <path d="M7 2v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2zM5 9h14v11H5zm2 2v2h2v-2zm4 0v2h6v-2zm-4 4v2h2v-2zm4 0v2h6v-2z" />,
  overview: <path d="M3 13h8V3H3zm0 8h8v-6H3zm10 0h8V11h-8zm0-18v6h8V3z" />,
  money: <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20m1 15.9V19h-2v-1.1c-1.7-.3-3-1.3-3.1-3h2c.1.8.8 1.4 2.1 1.4 1.4 0 1.7-.7 1.7-1.1 0-.6-.3-1.1-2-1.5-1.9-.5-3.2-1.2-3.2-2.8 0-1.3 1.1-2.2 2.5-2.5V7h2v1.4c1.5.4 2.3 1.5 2.3 2.7h-2c0-.8-.5-1.4-1.7-1.4-1.1 0-1.7.5-1.7 1.1 0 .6.5.9 2 1.3s3.2 1 3.2 3c0 1.4-1 2.3-2.4 2.6" />,
  views: <path d="M12 5C7 5 2.7 8.1 1 12.5 2.7 16.9 7 20 12 20s9.3-3.1 11-7.5C21.3 8.1 17 5 12 5m0 12.5a5 5 0 1 1 0-10 5 5 0 0 1 0 10m0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6" />,
  studio: <path d="M18 4l2 4h-3l-2-4h-2l2 4h-3l-2-4H8l2 4H7L5 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V4zm-8 12V10l5 3z" />,
  status: <path d="M3 5h4v4H3zm6 1h12v2H9zM3 11h4v4H3zm6 1h12v2H9zM3 17h4v4H3zm6 1h12v2H9z" />,
  products: <path d="M7 4V3h10v1h4v4l-2 1v11H5V9L3 8V4zm2 0h6V5H9zM5 6v1l2 1v10h10V8l2-1V6z" />,
  pnl: <path d="M3 3h2v16h16v2H3zm4 10h3v4H7zm5-6h3v10h-3zm5 3h3v7h-3z" />,
  insights: <path d="M9 21h6v-1H9zm3-19a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2m2.9 11.1-.9.6V15h-4v-1.3l-.9-.6a5 5 0 1 1 5.8 0" />,
  jobs: <path d="M4 5h16v2H4zm0 6h10v2H4zm0 6h16v2H4zm14-7 4 2-4 2z" />,
  import: <path d="M5 20h14v-2H5zm7-17-5 5h3v6h4V8h3z" transform="rotate(180 12 12)" />,
  settings: <path d="M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3h-4l-.4 2.9a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.7 1.7 1L11 21h4l.4-2.9c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7" />,
};
export function Svg({d, size = 18}: {d: ReactNode; size?: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      {d}
    </svg>
  );
}
