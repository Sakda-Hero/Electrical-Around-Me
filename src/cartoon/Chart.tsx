import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {INK} from './Scientist';

// Data charts for the board, drawn like an infographic: a title with its unit, light gridlines, values
// printed on the marks, one highlighted mark, and a source line. Bars grow and lines draw in as the host
// talks about them.

export type BarDatum = {label: string; value: number; highlight?: boolean; note?: string};
export type Series = {name: string; values: number[]; dashed?: boolean};
export type ChartSpec =
  | {kind: 'bar'; title: string; unit: string; data: BarDatum[]; decimals?: number; source?: string}
  | {kind: 'line'; title: string; unit: string; x: string[]; series: Series[]; decimals?: number; source?: string; peak?: boolean};

const C = {ink: INK, muted: '#5B6577', grid: '#E4DFD3', bar: '#3E5C8A', hi: '#F0A500', hiSoft: '#FFC629', line2: '#7A8699', area: 'rgba(240,165,0,0.18)'};
const W = 880;
const H = 560;

const fmt = (v: number, d = 0) => v.toLocaleString('en-US', {minimumFractionDigits: d, maximumFractionDigits: d});
// axis ticks: big numbers in short form (250K, 1M) so they never run into each other
const tick = (v: number, step: number) => (step >= 10000 && v > 0 ? (v >= 1e6 ? `${fmt(v / 1e6, v % 1e6 ? 1 : 0)}M` : `${fmt(v / 1e3)}K`) : fmt(v, step < 1 ? 1 : 0));
const baseLen = (t: string) => t.replace(/[ัิ-ฺ็-๎]/g, '').length;

// "nice" axis maximum and step: 1, 2, 2.5 or 5 times a power of ten, 4-5 gridlines
const niceAxis = (max: number) => {
  const raw = max / 4;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw) ?? 10 * p;
  return {step, top: Math.ceil(max / step) * step};
};

const Header: React.FC<{title: string; unit: string}> = ({title, unit}) => (
  <div style={{marginTop: 6, marginBottom: 12}}>
    <div style={{fontSize: Math.max(32, Math.min(44, Math.floor(840 / (baseLen(title) * 0.72)))), lineHeight: 1.2, fontWeight: 800, color: C.ink, textAlign: 'center'}}>{title}</div>
    <div style={{fontSize: 26, fontWeight: 600, color: C.muted, textAlign: 'right', marginTop: 4}}>หน่วย: {unit}</div>
  </div>
);

const Source: React.FC<{text?: string}> = ({text}) =>
  text ? <div style={{fontSize: 24, color: C.muted, marginTop: 10, whiteSpace: 'nowrap', overflow: 'hidden'}}>ที่มา: {text}</div> : null;

const Bars: React.FC<{s: Extract<ChartSpec, {kind: 'bar'}>; dur: number}> = ({s, dur}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const n = s.data.length;
  const max = Math.max(...s.data.map((d) => d.value));
  const {step, top} = niceAxis(max);
  const em = (t: string) => [...t.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '')].reduce((a, ch) => a + (/[\u0E00-\u0E7F]/.test(ch) ? 0.72 : ch === ' ' ? 0.3 : 0.6), 0);
  const labelW = Math.min(360, Math.max(...s.data.map((d) => em(d.label))) * 34 + 24);
  const plotW = W - labelW - 150;
  const rowH = Math.min(92, (H - 160) / n);
  const gap = Math.max(8, rowH * 0.24);
  const spread = Math.min(dur * 0.5, n * 12);
  return (
    <div style={{width: W}}>
      <Header title={s.title} unit={s.unit} />
      <div style={{position: 'relative', height: rowH * n + 34}}>
        {Array.from({length: Math.round(top / step) + 1}, (_, i) => (
          <React.Fragment key={i}>
            <div style={{position: 'absolute', left: labelW + (plotW * i * step) / top, top: 0, bottom: 34, width: 2, background: C.grid}} />
            <div style={{position: 'absolute', left: labelW + (plotW * i * step) / top - 40, width: 80, bottom: 0, textAlign: 'center', fontSize: 22, color: C.muted}}>{tick(i * step, step)}</div>
          </React.Fragment>
        ))}
        {s.data.map((d, i) => {
          const at = (i * spread) / Math.max(1, n - 1);
          const g = spring({frame: f - at, fps, config: {damping: 16, mass: 0.7}});
          const w = (plotW * d.value * g) / top;
          const color = d.highlight ? C.hi : C.bar;
          const y = i * rowH + gap / 2;
          return (
            <div key={i} style={{position: 'absolute', top: y, left: 0, height: rowH - gap, width: W, opacity: Math.min(1, g * 2)}}>
              <div style={{position: 'absolute', left: 0, width: labelW - 16, top: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', fontSize: Math.min(34, rowH * 0.42, (labelW - 20) / Math.max(1, em(d.label))), fontWeight: d.highlight ? 700 : 600, color: C.ink, whiteSpace: 'nowrap'}}>{d.label}</div>
              <div style={{position: 'absolute', left: labelW, top: 0, bottom: 0, width: Math.max(4, w), background: color, borderRadius: '0 10px 10px 0', boxShadow: d.highlight ? `0 0 0 4px ${C.hiSoft}` : 'none'}} />
              <div style={{position: 'absolute', left: labelW + w + 12, top: 0, bottom: 0, display: 'flex', alignItems: 'center', fontSize: Math.min(36, rowH * 0.44), fontWeight: 700, color: d.highlight ? C.hi : C.ink, whiteSpace: 'nowrap'}}>
                {fmt(d.value * Math.min(1, g), s.decimals ?? 0)}
                {d.note ? <span style={{fontSize: 24, fontWeight: 600, color: C.muted, marginLeft: 8}}>{d.note}</span> : null}
              </div>
            </div>
          );
        })}
      </div>
      <Source text={s.source} />
    </div>
  );
};

const Lines: React.FC<{s: Extract<ChartSpec, {kind: 'line'}>; dur: number}> = ({s, dur}) => {
  const f = useCurrentFrame();
  const all = s.series.flatMap((x) => x.values);
  const max = Math.max(...all);
  const lo = Math.min(0, ...all);
  // negative values (e.g. an AC wave) get an axis symmetric around zero
  const minv = Math.min(...all);
  // values that sit in a narrow band far from zero (temperature, voltage) get a zoomed axis so the change is visible
  const zoom = lo >= 0 && max > minv && minv > max * 0.5;
  const z = niceAxis((max - minv) * 1.6);
  const {step, top} = zoom ? {step: z.step, top: Math.ceil((max + (max - minv) * 0.35) / z.step) * z.step} : niceAxis(Math.max(max, -lo) * 1.18);
  const bot = zoom ? Math.max(0, Math.floor((minv - (max - minv) * 0.3) / z.step) * z.step) : lo < 0 ? -top : 0;
  const L = 80;
  const B = 44;
  const pw = W - L - 20;
  const ph = H - 190;
  const n = s.x.length;
  const px = (i: number) => L + (pw * i) / Math.max(1, n - 1);
  const py = (v: number) => ph - (ph * (v - bot)) / (top - bot);
  const draw = interpolate(f, [4, Math.max(20, dur * 0.55)], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const labelEvery = Math.ceil(n / 7);
  return (
    <div style={{width: W}}>
      <Header title={s.title} unit={s.unit} />
      <svg width={W} height={ph + B} style={{overflow: 'visible'}}>
        <defs>
          <clipPath id="reveal">
            <rect x={0} y={-40} width={L + pw * draw + 2} height={ph + 80} />
          </clipPath>
        </defs>
        {Array.from({length: Math.round((top - bot) / step) + 1}, (_, i) => (
          <g key={i}>
            <line x1={L} x2={L + pw} y1={py(bot + i * step)} y2={py(bot + i * step)} stroke={bot + i * step === 0 && bot < 0 ? C.muted : C.grid} strokeWidth={2} />
            <text x={L - 12} y={py(bot + i * step) + 8} textAnchor="end" fontSize={22} fill={C.muted}>
              {fmt(bot + i * step, step < 1 ? 1 : 0)}
            </text>
          </g>
        ))}
        {s.x.map((x, i) =>
          i % labelEvery === 0 || i === n - 1 ? (
            <text key={i} x={px(i)} y={ph + 34} textAnchor={i === n - 1 && n > 2 ? 'end' : i === 0 ? 'start' : 'middle'} fontSize={22} fill={C.muted}>
              {x}
            </text>
          ) : null,
        )}
        <g clipPath="url(#reveal)">
          {s.series.map((se, k) => {
            const d = se.values.map((v, i) => `${i ? 'L' : 'M'}${px(i)},${py(v)}`).join(' ');
            const main = k === 0;
            return (
              <g key={k}>
                {main && <path d={`${d} L${px(n - 1)},${py(Math.max(bot, 0))} L${px(0)},${py(Math.max(bot, 0))} Z`} fill={C.area} />}
                <path d={d} fill="none" stroke={main ? C.hi : C.line2} strokeWidth={main ? 7 : 5} strokeDasharray={se.dashed ? '14 10' : undefined} strokeLinejoin="round" strokeLinecap="round" />
              </g>
            );
          })}
        </g>
        {s.peak !== false &&
          (() => {
            const v = s.series[0].values;
            const i = v.indexOf(Math.max(...v));
            const show = draw >= i / Math.max(1, n - 1);
            return show ? (
              <g>
                <circle cx={px(i)} cy={py(v[i])} r={11} fill="#fff" stroke={C.hi} strokeWidth={6} />
                <text x={i === 0 ? px(i) - 6 : i === n - 1 ? px(i) + 6 : px(i)} y={py(v[i]) - 24} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'} fontSize={32} fontWeight={700} fill={C.ink}>
                  {fmt(v[i], s.decimals ?? 0)}
                </text>
              </g>
            ) : null;
          })()}
      </svg>
      {s.series.length > 1 && (
        <div style={{display: 'flex', gap: 30, fontSize: 26, color: C.ink, marginTop: 2}}>
          {s.series.map((se, k) => (
            <div key={k} style={{display: 'flex', alignItems: 'center', gap: 10}}>
              <div style={{width: 40, height: 0, borderTop: `${k ? 5 : 7}px ${se.dashed ? 'dashed' : 'solid'} ${k ? C.line2 : C.hi}`}} />
              {se.name}
            </div>
          ))}
        </div>
      )}
      <Source text={s.source} />
    </div>
  );
};

export const Chart: React.FC<{s: ChartSpec; dur: number}> = ({s, dur}) => (s.kind === 'bar' ? <Bars s={s} dur={dur} /> : <Lines s={s} dur={dur} />);
