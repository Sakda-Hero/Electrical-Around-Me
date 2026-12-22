import {useLayoutEffect, useRef, useState, type ReactNode} from 'react';

export interface Series {
  key: string;
  label: string;
  color: string;
}
export interface Bucket {
  key: string;
  label: string;
  values: Record<string, number>;
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(600);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

export function Legend({series}: {series: Series[]}) {
  return (
    <div className="legend">
      {series.map((s) => (
        <span key={s.key}>
          <i style={{background: s.color}} />
          {s.label}
        </span>
      ))}
    </div>
  );
}

// Stacked columns, one per bucket, with a hover tooltip listing every series.
export function StackedBars({
  buckets,
  series,
  format,
  axisFormat = format,
  height = 240,
  highlightLast,
  grouped,
}: {
  buckets: Bucket[];
  series: Series[];
  format: (n: number) => string;
  axisFormat?: (n: number) => string;
  height?: number;
  highlightLast?: string;
  grouped?: boolean; // series side by side instead of stacked
}) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const totals = buckets.map((b) => series.reduce((a, s) => a + (b.values[s.key] ?? 0), 0));
  const max = niceMax(grouped ? Math.max(0, ...buckets.flatMap((b) => series.map((s) => b.values[s.key] ?? 0))) : Math.max(...totals, 0));
  const padL = 52, padR = 8, padT = 12, padB = 26;
  const plotW = Math.max(10, width - padL - padR);
  const plotH = height - padT - padB;
  const step = plotW / Math.max(1, buckets.length);
  const barW = Math.min(44, step * 0.62);
  const y = (v: number) => padT + plotH - (v / max) * plotH;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const labelEvery = Math.ceil(buckets.length / Math.max(1, Math.floor(plotW / 54)));

  if (!totals.some((t) => t > 0))
    return (
      <div ref={ref} className="chart chart-empty" style={{height}}>
        ยังไม่มีข้อมูลในช่วงนี้
      </div>
    );
  return (
    <div ref={ref} className="chart" onMouseLeave={() => setHover(null)}>
      <svg width={width} height={height} role="img">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={width - padR} y1={y(t)} y2={y(t)} className={t === 0 ? 'axis' : 'grid'} />
            <text x={padL - 8} y={y(t) + 4} textAnchor="end" className="tick">
              {axisFormat(t)}
            </text>
          </g>
        ))}
        {buckets.map((b, i) => {
          const cx = padL + step * i + step / 2;
          let acc = 0;
          const segs = series
            .map((s) => ({s, v: b.values[s.key] ?? 0}))
            .filter((x) => x.v > 0);
          const sub = barW / series.length;
          const roundTop = (x0: number, w: number, yy: number, h: number) => {
            const r = Math.min(4, h, w / 2);
            return `M${x0},${yy + h} V${yy + r} Q${x0},${yy} ${x0 + r},${yy} H${x0 + w - r} Q${x0 + w},${yy} ${x0 + w},${yy + r} V${yy + h} Z`;
          };
          return (
            <g key={b.key} opacity={hover === null || hover === i ? 1 : 0.45}>
              {grouped &&
                series.map((s, k) => {
                  const v = b.values[s.key] ?? 0;
                  if (v <= 0) return null;
                  const h = Math.max(1, y(0) - y(v));
                  return <path key={s.key} fill={s.color} d={roundTop(cx - barW / 2 + k * sub + 1, sub - 2, y(v), h)} />;
                })}
              {!grouped && segs.map(({s, v}, k) => {
                const y0 = y(acc);
                acc += v;
                const y1 = y(acc);
                const top = k === segs.length - 1;
                const h = Math.max(0, y0 - y1 - (k > 0 ? 2 : 0));
                const yy = y1;
                const r = top ? Math.min(4, h, barW / 2) : 0;
                return (
                  <path
                    key={s.key}
                    fill={s.color}
                    d={`M${cx - barW / 2},${yy + h} V${yy + r} Q${cx - barW / 2},${yy} ${cx - barW / 2 + r},${yy} H${cx + barW / 2 - r} Q${cx + barW / 2},${yy} ${cx + barW / 2},${yy + r} V${yy + h} Z`}
                  />
                );
              })}
              {i % labelEvery === 0 || i === buckets.length - 1 ? (
                <text x={cx} y={height - 8} textAnchor="middle" className={`tick ${b.key === highlightLast ? 'strong' : ''}`}>
                  {b.label}
                </text>
              ) : null}
              <rect x={cx - step / 2} y={padT} width={step} height={plotH} fill="transparent" onMouseEnter={() => setHover(i)} />
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <Tooltip x={padL + step * hover + step / 2} width={width} top={padT}>
          <div className="tt-title">{buckets[hover].label}</div>
          {series
            .filter((s) => (buckets[hover].values[s.key] ?? 0) > 0)
            .map((s) => (
              <div key={s.key} className="tt-row">
                <i style={{background: s.color}} />
                <span>{s.label}</span>
                <b>{format(buckets[hover].values[s.key] ?? 0)}</b>
              </div>
            ))}
          {!grouped && (
            <div className="tt-row tt-total">
              <span>รวม</span>
              <b>{format(totals[hover])}</b>
            </div>
          )}
        </Tooltip>
      )}
    </div>
  );
}

function Tooltip({x, width, top, children}: {x: number; width: number; top: number; children: ReactNode}) {
  const left = x > width - 200 ? x - 196 : x + 14;
  return (
    <div className="tooltip" style={{left, top}}>
      {children}
    </div>
  );
}

// Ranked horizontal bars: label, bar, value and share.
export function BarList({
  rows,
  format,
  color = '#2370cd',
  share = true,
}: {
  rows: {key: string; label: ReactNode; value: number; color?: string; sub?: ReactNode}[];
  format: (n: number) => string;
  color?: string;
  share?: boolean; // show each row's % of the total (off when values are averages or rates)
}) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  const total = rows.reduce((a, r) => a + r.value, 0) || 1;
  return (
    <div className="barlist">
      {rows.map((r) => (
        <div key={r.key} className="barlist-row" title={`${format(r.value)} (${((r.value / total) * 100).toFixed(1)}%)`}>
          <div className="barlist-label">
            {r.label}
            {r.sub && <small>{r.sub}</small>}
          </div>
          <div className="barlist-value">
            <b>{format(r.value)}</b>
            {share && <span>{((r.value / total) * 100).toFixed(0)}%</span>}
          </div>
          <div className="barlist-track">
            <div style={{width: `${(r.value / max) * 100}%`, background: r.color ?? color}} />
          </div>
        </div>
      ))}
    </div>
  );
}

// Tiny trend line for stat tiles.
export function Sparkline({values, color = '#2370cd'}: {values: number[]; color?: string}) {
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  const w = 96, h = 28;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - 2 - (v / max) * (h - 4)}`).join(' ');
  return (
    <svg width={w} height={h} className="spark" aria-hidden>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
