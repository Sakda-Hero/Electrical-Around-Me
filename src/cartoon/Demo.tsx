import React from 'react';
import {Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {INK} from './Scientist';
import {SPRITES, SpriteName} from './SpriteHost';

// Animated explainers drawn on the lab board for `demo` scenes (owner, 16 Dec 2026: "when the clip gives an
// example, make a simple but pretty animation so anyone watching gets it"). Every demo is a small story in
// steps; step k starts when the voice reaches phrase `steps[k]` of the scene (default: phrase k), so the
// picture changes exactly as the narrator says it. All drawn here in the channel's flat ink style.

const Y = '#FFC629';
const DEEP = '#F0A500';
const SKY = '#BFE6FF';
const BLUE = '#2F5BD3';
const GOOD = '#3DDC97';
const BAD = '#FF5C5C';
const ICE = '#7FD3FF';
const W = 900;
const H = 620;

export const DEMO_KEYS = ['pv-cell', 'pv-chain', 'day-curve', 'blackout', 'clouds', 'dust', 'shade', 'compass', 'day-vs-use', 'meter-sell', 'payback'] as const;
export type DemoKey = (typeof DEMO_KEYS)[number];

type Cue = {text: string; start: number; end: number};
export type DemoSpec = {demo: DemoKey; params?: Record<string, unknown>; steps?: (number | string)[]; cues?: Cue[]; title?: string};

// A step or act can name the phrase by a word in it ("ไฟดับ") instead of its number: robust to how the
// voice step splits the narration into phrases. Searches forward from `from`.
export const cueIndex = (cues: Cue[], key: number | string, from = 0): number => {
  if (typeof key === 'number') return key;
  const norm = (x: string) => x.replace(/\s+/g, '');
  const k = norm(key);
  for (let i = Math.max(0, from); i < cues.length; i++) if (norm(cues[i].text).includes(k)) return i;
  // the word may straddle two phrases
  for (let i = Math.max(0, from); i < cues.length - 1; i++) if (norm(cues[i].text + cues[i + 1].text).includes(k)) return i;
  return -1;
};

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (p: number) => p * p * (3 - 2 * p);

// ---------- timing ----------
type T = {f: number; fps: number; at: (k: number) => number; on: (k: number, len?: number) => number; step: number};
const useT = (s: DemoSpec, dur: number): T => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const cues = s.cues ?? [];
  const idxs: number[] = [];
  (s.steps ?? []).forEach((key, i) => {
    const prev = i ? idxs[i - 1] : 0;
    const found = cueIndex(cues, key, typeof key === 'string' ? Math.max(0, prev) : 0);
    idxs.push(found < 0 ? (typeof key === 'number' ? key : prev + 1) : found);
  });
  const at = (k: number) => {
    const idx = s.steps ? idxs[k] : k;
    if (idx === undefined) return dur + 999;
    if (cues.length) return Math.round((cues[Math.min(idx, cues.length - 1)].start + (idx >= cues.length ? 1 : 0)) * fps);
    return Math.round((idx * dur * 0.8) / 4);
  };
  const on = (k: number, len = 14) => ease(clamp((f - at(k)) / len));
  let step = 0;
  for (let k = 0; k < 8; k++) if (f >= at(k)) step = k;
  return {f, fps, at, on, step};
};
const popAt = (t: T, k: number, damping = 11) => spring({frame: t.f - t.at(k), fps: t.fps, config: {damping, mass: 0.6}});

// ---------- drawing pieces ----------
const Txt: React.FC<{x: number; y: number; s?: number; c?: string; a?: 'start' | 'middle' | 'end'; o?: number; w?: number; children: React.ReactNode; stroke?: boolean}> = ({x, y, s: s0 = 34, c = INK, a = 'middle', o = 1, w = 700, children, stroke}) => {
  const s = Math.round(s0 * 1.15);
  return (
  <text x={x} y={y} fontSize={s} fontWeight={w} fill={c} textAnchor={a} opacity={o} stroke={stroke ? '#fff' : undefined} strokeWidth={stroke ? 8 : undefined} paintOrder="stroke" strokeLinejoin="round">
    {children}
  </text>
  );
};

const Tag: React.FC<{x: number; y: number; text: string; bg?: string; c?: string; s?: number; p?: number; rot?: number}> = ({x, y, text, bg = Y, c = INK, s: s0 = 34, p = 1, rot = -2}) => {
  const s = Math.round(s0 * 1.15);
  const w = [...text.replace(/[ัิ-ฺ็-๎]/g, '')].reduce((a, ch) => a + (/[฀-๿]/.test(ch) ? 0.62 : ch === ' ' ? 0.3 : 0.58), 0) * s + 36;
  if (p <= 0.01) return null;
  return (
    <g transform={`translate(${x} ${y}) scale(${p}) rotate(${rot})`} opacity={clamp(p * 1.5)}>
      <rect x={-w / 2} y={-s * 0.95} width={w} height={s * 1.5} rx={s * 0.45} fill={bg} stroke={INK} strokeWidth={5} />
      <text x={0} y={s * 0.22} fontSize={s} fontWeight={700} fill={c} textAnchor="middle">{text}</text>
    </g>
  );
};

const Sun: React.FC<{x: number; y: number; r?: number; f: number; o?: number}> = ({x, y, r = 54, f, o = 1}) => (
  <g transform={`translate(${x} ${y})`} opacity={o}>
    <g transform={`rotate(${f * 1.2})`}>
      {Array.from({length: 12}).map((_, i) => (
        <path key={i} d={`M0,${-r - 12} L8,${-r - 34} L-8,${-r - 34} Z`} transform={`rotate(${i * 30})`} fill={Y} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
      ))}
    </g>
    <circle r={r} fill={Y} stroke={INK} strokeWidth={7} />
    <path d={`M${-r * 0.35},${r * 0.05} q${r * 0.35},${r * 0.35} ${r * 0.7},0`} fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
    <circle cx={-r * 0.3} cy={-r * 0.2} r={5} fill={INK} />
    <circle cx={r * 0.3} cy={-r * 0.2} r={5} fill={INK} />
  </g>
);

const Cloud: React.FC<{x: number; y: number; s?: number; c?: string; o?: number}> = ({x, y, s = 1, c = '#fff', o = 1}) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} opacity={o}>
    <path d="M-90,30 Q-110,-10 -70,-18 Q-60,-62 -10,-52 Q20,-80 56,-48 Q100,-50 98,-8 Q122,14 92,32 Z" fill={c} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
  </g>
);

// A solar panel seen from the front, as a slanted parallelogram of cells.
const Panel: React.FC<{x: number; y: number; w?: number; h?: number; skew?: number; dark?: number; dirt?: number; shine?: number; cols?: number; rows?: number; seed?: number}> = ({x, y, w = 220, h = 130, skew = 30, dark = 0, dirt = 0, shine = 0, cols = 6, rows = 4, seed = 1}) => {
  const P = (u: number, v: number) => [x + u * w + (1 - v) * skew, y + v * h] as const;
  const quad = (u0: number, v0: number, u1: number, v1: number) => [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)].map((p) => p.join(',')).join(' ');
  const specks = Array.from({length: 40}, (_, i) => {
    const r = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
    const r2 = Math.sin(i * 39.346 + seed * 11.135) * 24634.6345;
    return [r - Math.floor(r), r2 - Math.floor(r2)];
  });
  return (
    <g>
      <polygon points={quad(0, 0, 1, 1)} fill={INK} stroke={INK} strokeWidth={10} strokeLinejoin="round" />
      {Array.from({length: rows}).map((_, j) =>
        Array.from({length: cols}).map((_, i) => (
          <polygon key={`${i}-${j}`} points={quad((i + 0.06) / cols, (j + 0.08) / rows, (i + 0.94) / cols, (j + 0.92) / rows)} fill={dark > 0 ? `rgb(${47 - 30 * dark},${91 - 60 * dark},${211 - 150 * dark})` : BLUE} />
        )),
      )}
      {/* glare */}
      <polygon points={quad(0.08, 0.05, 0.3, 0.95)} fill="#fff" opacity={0.18 + 0.35 * shine} />
      {dirt > 0 && (
        <g opacity={dirt}>
          <polygon points={quad(0, 0, 1, 1)} fill="#A58A5C" opacity={0.45} />
          {specks.map(([u, v], i) => {
            const [px, py] = P(u, v);
            return <circle key={i} cx={px} cy={py} r={3 + (i % 4) * 2} fill="#7A5F3A" opacity={0.8} />;
          })}
        </g>
      )}
    </g>
  );
};

const House: React.FC<{x: number; y: number; lit?: number; s?: number; children?: React.ReactNode}> = ({x, y, lit = 1, s = 1, children}) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x={-120} y={0} width={240} height={170} fill="#F7E6C4" stroke={INK} strokeWidth={8} />
    <path d="M-150,6 L0,-110 L150,6 Z" fill="#D9573B" stroke={INK} strokeWidth={8} strokeLinejoin="round" />
    {children}
    {[-70, 40].map((wx) => (
      <g key={wx}>
        <rect x={wx} y={36} width={56} height={50} rx={6} fill={lit > 0.5 ? '#FFE680' : '#3B4A6B'} stroke={INK} strokeWidth={6} />
        {lit > 0.5 && <circle cx={wx + 28} cy={61} r={40} fill={Y} opacity={0.25 * lit} />}
      </g>
    ))}
    <rect x={-22} y={100} width={46} height={70} rx={6} fill="#8A5A3C" stroke={INK} strokeWidth={6} />
  </g>
);

const Inverter: React.FC<{x: number; y: number; state?: 'on' | 'off' | 'backup'; f: number; label?: string}> = ({x, y, state = 'on', f, label}) => {
  const c = state === 'off' ? BAD : state === 'backup' ? DEEP : GOOD;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-60} y={-70} width={120} height={140} rx={16} fill="#E9EEF6" stroke={INK} strokeWidth={7} />
      <rect x={-42} y={-52} width={84} height={46} rx={6} fill={state === 'off' ? '#3B1B1F' : '#14324A'} stroke={INK} strokeWidth={4} />
      {state === 'off' ? (
        <text x={0} y={-19} fontSize={26} fontWeight={700} fill={BAD} textAnchor="middle" opacity={Math.floor(f / 8) % 2 ? 1 : 0.4}>OFF</text>
      ) : (
        <path d={`M-32,-29 q8,-${14} 16,0 t16,0 t16,0 t16,0`} fill="none" stroke={c} strokeWidth={5} strokeLinecap="round" transform={`translate(${-((f * 1.5) % 16)} 0)`} clipPath="inset(0)" />
      )}
      <circle cx={-26} cy={30} r={9} fill={c} stroke={INK} strokeWidth={3} />
      <text x={-8} y={38} fontSize={22} fontWeight={700} fill={INK}>{label ?? 'INV'}</text>
    </g>
  );
};

const Pole: React.FC<{x: number; y: number; h?: number}> = ({x, y, h = 300}) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x={-10} y={-h} width={20} height={h} fill="#9C7A55" stroke={INK} strokeWidth={6} />
    <rect x={-70} y={-h + 20} width={140} height={16} rx={6} fill="#9C7A55" stroke={INK} strokeWidth={6} />
    {[-55, 0, 55].map((cx) => (
      <rect key={cx} x={cx - 8} y={-h + 2} width={16} height={22} rx={4} fill="#E9EEF6" stroke={INK} strokeWidth={4} />
    ))}
  </g>
);

const Battery: React.FC<{x: number; y: number; level: number; p?: number}> = ({x, y, level, p = 1}) => (
  <g transform={`translate(${x} ${y}) scale(${p})`} opacity={clamp(p * 1.5)}>
    <rect x={-40} y={-70} width={80} height={130} rx={12} fill="#fff" stroke={INK} strokeWidth={7} />
    <rect x={-16} y={-84} width={32} height={16} rx={4} fill={INK} />
    <rect x={-30} y={50 - 110 * level} width={60} height={110 * level} rx={6} fill={GOOD} />
    <path d="M6,-40 L-12,0 L2,0 L-6,30 L14,-12 L0,-12 Z" fill={INK} />
  </g>
);

// Dots that run along a polyline: electricity (yellow), water or "money" flowing.
const Flow: React.FC<{pts: [number, number][]; f: number; on?: number; c?: string; n?: number; speed?: number; r?: number; dir?: 1 | -1}> = ({pts, f, on = 1, c = Y, n = 6, speed = 1, r = 9, dir = 1}) => {
  if (on <= 0.01) return null;
  const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  const total = seg.reduce((a, b) => a + b, 0);
  const at = (d: number) => {
    let k = 0;
    while (k < seg.length - 1 && d > seg[k]) d -= seg[k++];
    const q = clamp(d / seg[k]);
    return [pts[k][0] + (pts[k + 1][0] - pts[k][0]) * q, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * q];
  };
  return (
    <g opacity={on}>
      <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={INK} strokeWidth={10} strokeLinejoin="round" strokeLinecap="round" />
      <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="#56627A" strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
      {Array.from({length: n}).map((_, i) => {
        let u = ((f * 4 * speed) / total + i / n) % 1;
        if (dir < 0) u = 1 - u;
        const [px, py] = at(u * total);
        return <circle key={i} cx={px} cy={py} r={r} fill={c} stroke={INK} strokeWidth={3} />;
      })}
    </g>
  );
};

// Horizontal meter bar with a value label.
const Gauge: React.FC<{x: number; y: number; w?: number; v: number; label: string; c?: string; unit?: string}> = ({x, y, w = 300, v, label, c, unit = '%'}) => {
  const col = c ?? (v > 80 ? GOOD : v > 45 ? Y : BAD);
  return (
    <g transform={`translate(${x} ${y})`}>
      <Txt x={0} y={-16} s={30} a="start">{label}</Txt>
      <rect x={0} y={0} width={w} height={44} rx={22} fill="#fff" stroke={INK} strokeWidth={6} />
      <rect x={6} y={6} width={Math.max(0, (w - 12) * clamp(v / 100))} height={32} rx={16} fill={col} />
      <Txt x={w + 16} y={36} s={40} a="start">{`${Math.round(v)}${unit}`}</Txt>
    </g>
  );
};

// The host's own picture, small, doing something inside the drawing.
const Mini: React.FC<{name: SpriteName; x: number; y: number; h: number; flip?: boolean; o?: number; rot?: number}> = ({name, x, y, h, flip, o = 1, rot = 0}) => {
  const sp = SPRITES[name];
  const k = h / sp.h;
  return (
    <foreignObject x={x - (sp.w * k) / 2} y={y - h} width={sp.w * k} height={h} opacity={o} style={{transform: `rotate(${rot}deg)`, transformOrigin: `${x}px ${y}px`}}>
      <Img src={staticFile(`characters/changfai/${sp.file}.webp`)} style={{width: '100%', height: '100%', transform: (flip ?? sp.flip) ? 'scaleX(-1)' : undefined}} />
    </foreignObject>
  );
};

const Frame: React.FC<{children: React.ReactNode; sky?: string; title?: string}> = ({children, sky = SKY, title}) => (
  <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10}}>
  {title && (
    <div style={{fontSize: 46, fontWeight: 700, color: INK, background: Y, border: `5px solid ${INK}`, borderRadius: 18, padding: '0 26px', whiteSpace: 'nowrap', maxWidth: 900}}>{title}</div>
  )}
  <svg viewBox={`0 0 ${W} ${H}`} width={title ? (W * 560) / H : W} height={title ? 560 : H} style={{overflow: 'visible'}}>
    <defs>
      <clipPath id="demo-clip">
        <rect x={0} y={0} width={W} height={H} rx={26} />
      </clipPath>
    </defs>
    <g clipPath="url(#demo-clip)">
      <rect x={0} y={0} width={W} height={H} fill={sky} />
      {children}
    </g>
    <rect x={0} y={0} width={W} height={H} rx={26} fill="none" stroke={INK} strokeWidth={8} />
  </svg>
  </div>
);

const P = (s: DemoSpec, k: string, d: number) => (typeof s.params?.[k] === 'number' ? (s.params![k] as number) : d);
const PS = (s: DemoSpec, k: string, d: string) => (typeof s.params?.[k] === 'string' ? (s.params![k] as string) : d);
const PA = <V,>(s: DemoSpec, k: string, d: V[]) => (Array.isArray(s.params?.[k]) ? (s.params![k] as V[]) : d);

// ================= demos =================

// How a solar cell makes electricity: light knocks electrons loose at the N/P junction, they run round the wire.
const PvCell: React.FC<{s: DemoSpec; t: T}> = ({s, t}) => {
  const {f} = t;
  const light = t.on(1);
  const loop = t.on(2);
  const volt = popAt(t, 3);
  const cx = 360;
  return (
    <Frame title={s.title}>
      <rect x={0} y={470} width={W} height={150} fill="#D7EFD0" />
      <Sun x={110} y={100} f={f} />
      {/* photons */}
      {light > 0 &&
        Array.from({length: 5}).map((_, i) => {
          const p = ((f / 26 + i / 5) % 1);
          const x0 = 170 + i * 10;
          const y0 = 140;
          const x1 = 250 + i * 55;
          const y1 = 280;
          const x = x0 + (x1 - x0) * p;
          const y = y0 + (y1 - y0) * p;
          return <path key={i} d={`M${x - 20},${y - 22} l10,6 l-6,8 l14,8`} fill="none" stroke={DEEP} strokeWidth={6} strokeLinecap="round" opacity={light * (1 - p * 0.3)} />;
        })}
      {/* cell cross-section */}
      <g transform={`translate(${cx - 170} 270)`}>
        <rect x={0} y={0} width={340} height={70} fill="#5B8DEF" stroke={INK} strokeWidth={7} />
        <rect x={0} y={70} width={340} height={110} fill="#E87A6A" stroke={INK} strokeWidth={7} />
        <Txt x={170} y={47} s={30} c="#fff">ชั้น N</Txt>
        <Txt x={170} y={140} s={30} c="#fff">ชั้น P</Txt>
        {/* contacts */}
        <rect x={130} y={-14} width={80} height={16} fill="#B8C2D2" stroke={INK} strokeWidth={4} />
        <rect x={-6} y={180} width={352} height={14} fill="#B8C2D2" stroke={INK} strokeWidth={4} />
        {/* electrons jumping up at the junction */}
        {light > 0 &&
          Array.from({length: 6}).map((_, i) => {
            const p = ((f / 22 + i / 6) % 1);
            return (
              <g key={i} opacity={light * (1 - p)}>
                <circle cx={30 + i * 55} cy={70 - p * 60} r={11} fill={ICE} stroke={INK} strokeWidth={3} />
                <Txt x={30 + i * 55} y={78 - p * 60} s={20}>-</Txt>
              </g>
            );
          })}
      </g>
      {/* external wire with a bulb */}
      <Flow pts={[[cx, 256], [cx, 200], [680, 200], [680, 520], [cx + 160, 520], [cx + 160, 458]]} f={f} on={loop} c={ICE} n={9} speed={1.2} />
      <g transform="translate(680 330)" opacity={loop}>
        <circle r={58 + 10 * loop} fill={Y} opacity={0.35 * loop} />
        <path d="M-26,24 Q-48,6 -48,-14 Q-48,-50 0,-50 Q48,-50 48,-14 Q48,6 26,24 Z" fill={loop > 0.5 ? Y : '#fff'} stroke={INK} strokeWidth={6} />
        <rect x={-24} y={24} width={48} height={26} rx={6} fill="#9FB0C8" stroke={INK} strokeWidth={5} />
      </g>
      <Tag x={760} y={130} text={PS(s, 'volt', '1 เซลล์ ≈ 0.6 V')} p={volt} />
      <Tag x={500} y={590} text="ไฟฟ้ากระแสตรง (DC)" bg="#fff" s={30} p={loop} rot={0} />
    </Frame>
  );
};

// From one cell to the house: cells -> panel -> panels on the roof -> inverter (DC to AC) -> appliances.
const PvChain: React.FC<{s: DemoSpec; t: T}> = ({s, t}) => {
  const {f} = t;
  const a = popAt(t, 0);
  const b = popAt(t, 1);
  const c = t.on(2);
  const d = t.on(3);
  return (
    <Frame title={s.title}>
      <rect x={0} y={500} width={W} height={120} fill="#D7EFD0" />
      <Sun x={820} y={80} f={f} r={44} />
      {/* step 0: one cell, then many cells make a panel */}
      <g transform={`translate(110 150) scale(${a})`} opacity={clamp(a * 1.5)}>
        <rect x={-34} y={-34} width={68} height={68} fill={BLUE} stroke={INK} strokeWidth={6} />
        <Txt x={0} y={70} s={26}>1 เซลล์</Txt>
      </g>
      <g opacity={clamp(b * 1.5)} transform={`translate(${220 + (1 - b) * 40} 70)`}>
        <Txt x={60} y={-6} s={40}>→</Txt>
        <Panel x={100} y={10} w={170} h={140} skew={0} cols={6} rows={10} />
        <Txt x={185} y={190} s={26}>{PS(s, 'cells', '1 แผง = 60–144 เซลล์')}</Txt>
      </g>
      {/* step 2: house with panels, DC cable into the inverter */}
      <g opacity={clamp(c * 1.4)}>
        <House x={250} y={420} s={0.8} lit={d}>
          <g transform="translate(-112 -76) rotate(-37)">
            <Panel x={0} y={0} w={120} h={40} skew={0} cols={4} rows={2} shine={0.3} />
          </g>
        </House>
        <Inverter x={520} y={430} f={f} state={d > 0.5 ? 'on' : 'off'} label="DC→AC" />
        <Flow pts={[[300, 352], [380, 352], [380, 400], [460, 400]]} f={f} on={c} n={4} />
        <Tag x={410} y={300} text="ไฟ DC" bg="#fff" s={28} p={c} rot={0} />
      </g>
      {/* step 3: AC out to the appliances */}
      <g opacity={d}>
        <Flow pts={[[580, 430], [660, 430], [660, 470], [840, 470]]} f={f} on={d} n={5} c={GOOD} />
        <Tag x={720} y={380} text="ไฟ AC 220 V" bg={GOOD} s={28} p={d} rot={0} />
        {[0, 1, 2].map((i) => (
          <g key={i} transform={`translate(${700 + i * 70} 540)`}>
            <circle r={26} fill={d > 0.5 ? Y : '#fff'} stroke={INK} strokeWidth={5} />
            <Txt x={0} y={10} s={28}>{['💡', '❄', '📺'][i]}</Txt>
          </g>
        ))}
      </g>
    </Frame>
  );
};

// A day of production: the sun crosses the sky, the kW curve fills in, the units counter runs up.
// Then the same area as a box "5 kW x 4 full-sun hours".
const DayCurve: React.FC<{s: DemoSpec; t: T}> = ({s, t}) => {
  const {f} = t;
  const kw = P(s, 'kw', 5);
  const peak = P(s, 'peak', 4);
  const total = P(s, 'total', 20);
  const psh = P(s, 'psh', 4);
  const x0 = 110;
  const x1 = 820;
  const yb = 520;
  const sc = 300 / kw; // px per kW
  const run = t.on(0, Math.max(30, t.at(1) - t.at(0)));
  const box = t.on(2, 20);
  // bell curve 6:00..18:00, scaled so its area = total kWh
  const N = 60;
  const shape = (u: number) => Math.pow(Math.sin(Math.PI * u), 2.2);
  const raw = Array.from({length: N + 1}, (_, i) => shape(i / N));
  const area = (raw.reduce((a, b) => a + b, 0) / N) * 12; // kWh for unit peak
  const k = Math.min(peak, total / area);
  const pts = raw.map((v, i) => [x0 + ((x1 - x0) * i) / N, yb - v * k * sc] as [number, number]);
  const upto = Math.round(run * N);
  const shown = pts.slice(0, upto + 1);
  const made = (raw.slice(0, upto + 1).reduce((a, b) => a + b, 0) / N) * 12 * k;
  const sunU = run;
  const sx = x0 + (x1 - x0) * sunU;
  const sy = 330 - Math.sin(Math.PI * sunU) * 230;
  return (
    <Frame title={s.title} sky={'#E6F5FF'}>
      {/* axes */}
      <line x1={x0} y1={yb} x2={x1 + 20} y2={yb} stroke={INK} strokeWidth={6} />
      <line x1={x0} y1={yb} x2={x0} y2={yb - kw * sc - 20} stroke={INK} strokeWidth={6} />
      {[6, 9, 12, 15, 18].map((h) => (
        <Txt key={h} x={x0 + ((x1 - x0) * (h - 6)) / 12} y={yb + 44} s={28}>{`${h}:00`}</Txt>
      ))}
      <line x1={x0} y1={yb - kw * sc} x2={x1} y2={yb - kw * sc} stroke={BAD} strokeWidth={4} strokeDasharray="14 10" />
      <Txt x={x0 + 10} y={yb - kw * sc - 12} s={26} a="start" c={BAD}>{`ขนาดแผง ${kw} kW`}</Txt>
      {/* area so far */}
      {shown.length > 1 && <polygon points={[[x0, yb], ...shown, [shown[shown.length - 1][0], yb]].map((p) => p.join(',')).join(' ')} fill={Y} opacity={0.75 - 0.45 * box} />}
      {shown.length > 1 && <polyline points={shown.map((p) => p.join(',')).join(' ')} fill="none" stroke={DEEP} strokeWidth={7} strokeLinejoin="round" />}
      {run < 1 && <Sun x={sx} y={sy} r={34} f={f} />}
      {/* the same energy as a box */}
      {box > 0 && (
        <g opacity={box}>
          <rect x={(x0 + x1) / 2 - ((x1 - x0) * psh) / 24} y={yb - kw * sc * box} width={((x1 - x0) * psh) / 12} height={kw * sc * box} fill={GOOD} opacity={0.55} stroke={INK} strokeWidth={5} />
          <Txt x={(x0 + x1) / 2} y={yb - 40} s={34} stroke>{`แดดเต็ม ${psh} ชม.`}</Txt>
        </g>
      )}
      <g transform="translate(700 120)">
        <rect x={-130} y={-60} width={260} height={110} rx={20} fill="#fff" stroke={INK} strokeWidth={6} />
        <Txt x={0} y={8} s={60}>{made.toFixed(0)}</Txt>
        <Txt x={0} y={42} s={26}>หน่วย (kWh)</Txt>
      </g>
    </Frame>
  );
};

// Grid goes down: on-grid inverter switches itself off (house dark, the lineman stays safe);
// hybrid with a battery keeps the important things on.
const Blackout: React.FC<{s: DemoSpec; t: T}> = ({s, t}) => {
  const {f} = t;
  const hybrid = PS(s, 'mode', 'ongrid') === 'hybrid';
  const down = t.on(1, 6);
  const react = t.on(2);
  const why = popAt(t, 3);
  const flash = down > 0 && t.f - t.at(1) < 14 ? 1 - (t.f - t.at(1)) / 14 : 0;
  const invState = !down ? 'on' : hybrid ? (react > 0.5 ? 'backup' : 'off') : 'off';
  const lit = !down ? 1 : hybrid ? react : 0;
  const pv = hybrid || !down ? 1 : 0;
  return (
    <Frame title={s.title} sky={down && !hybrid ? '#9DB4CF' : SKY}>
      <rect x={0} y={500} width={W} height={120} fill="#D7EFD0" />
      <Sun x={90} y={80} f={f} r={44} />
      <House x={330} y={330} lit={lit}>
        <g transform="translate(-118 -70) rotate(-37)">
          <Panel x={0} y={0} w={130} h={44} skew={0} cols={4} rows={2} shine={0.3} />
        </g>
      </House>
      <Inverter x={100} y={hybrid ? 340 : 420} f={f} state={invState as 'on' | 'off' | 'backup'} />
      <Flow pts={[[250, 270], [190, 270], [190, hybrid ? 300 : 380], [160, hybrid ? 300 : 380]]} f={f} on={pv} n={4} />
      <Flow pts={[[160, hybrid ? 370 : 450], [210, hybrid ? 370 : 450]]} f={f} on={lit} n={2} c={GOOD} />
      {hybrid && <Battery x={100} y={530} level={0.8 - 0.2 * react} p={popAt(t, 2)} />}
      {hybrid && <Flow pts={[[140, 520], [190, 520], [190, 400], [160, 400]]} f={f} on={react} n={3} c={GOOD} />}
      {/* the grid */}
      <Pole x={760} y={520} h={330} />
      <polyline points="705,200 600,250 455,300" fill="none" stroke={INK} strokeWidth={6} />
      <Flow pts={[[700, 210], [600, 255], [460, 300]]} f={f} on={1 - down} n={4} c={ICE} dir={-1} />
      {down > 0 && (
        <g opacity={down}>
          <path d="M600,40 L560,120 L600,120 L560,210" fill="none" stroke={Y} strokeWidth={12} strokeLinejoin="round" />
          <g transform="translate(600 250)">
            <circle r={46} fill="#fff" stroke={BAD} strokeWidth={10} />
            <path d="M-24,-24 L24,24 M24,-24 L-24,24" stroke={BAD} strokeWidth={12} strokeLinecap="round" />
          </g>
          <Tag x={760} y={120} text="ไฟดับ!" bg={BAD} c="#fff" s={40} p={down} />
        </g>
      )}
      {flash > 0 && <rect x={0} y={0} width={W} height={H} fill="#fff" opacity={flash * 0.8} />}
      {!hybrid && (
        <>
          <Tag x={330} y={110} text={PS(s, 'stop', 'อินเวอร์เตอร์ตัดเอง')} bg={BAD} c="#fff" s={32} p={popAt(t, 2)} />
          <g opacity={clamp(why * 1.5)}>
            <Mini name="ladderClimb" x={815} y={430} h={190} flip />
            <Tag x={720} y={470} text="ช่างซ่อมสาย ปลอดภัย" bg={GOOD} s={28} p={why} rot={0} />
          </g>
        </>
      )}
      {hybrid && <Tag x={330} y={110} text="แบตจ่ายไฟแทน" bg={GOOD} s={34} p={popAt(t, 2)} />}
      {hybrid && (
        <g opacity={clamp(why * 1.5)}>
          {['ตู้เย็น', 'ไฟ', 'Wi-Fi'].map((n, i) => (
            <Tag key={n} x={520 + i * 0} y={410 + i * 52} text={`✓ ${n}`} bg="#fff" s={28} p={popAt(t, 3, 12 + i)} rot={0} />
          ))}
        </g>
      )}
    </Frame>
  );
};

// Clouds roll in step by step and the output meter drops with them.
const Clouds: React.FC<{s: DemoSpec; t: T}> = ({s, t}) => {
  const {f} = t;
  const levels = PA<number>(s, 'levels', [100, 70, 25, 10]);
  const labels = PA<string>(s, 'labels', ['แดดจัด', 'เมฆบาง', 'ครึ้มทั้งวัน', 'ฝนตก']);
  let v = levels[0];
  for (let k = 1; k < levels.length; k++) v = v + (levels[k] - v) * t.on(k, 20);
  const c1 = t.on(1, 24);
  const c2 = t.on(2, 24);
  const rain = t.on(3);
  const dim = 0.15 * c1 + 0.35 * c2 + 0.15 * rain;
  return (
    <Frame title={s.title} sky={`rgb(${191 - 90 * dim},${230 - 110 * dim},${255 - 100 * dim})`}>
      <rect x={0} y={470} width={W} height={150} fill="#CFE6C6" />
      <Sun x={450} y={130} f={f} r={60} o={1 - 0.3 * c2} />
      <Cloud x={-150 + 470 * c1 + Math.sin(f / 30) * 10} y={140} s={1.2} o={c1} />
      <Cloud x={1050 - 430 * c2} y={110} s={1.5} c="#C9D2DF" o={c2} />
      <Cloud x={1050 - 700 * c2} y={170} s={1.3} c="#B7C1D0" o={c2} />
      {rain > 0 &&
        Array.from({length: 26}).map((_, i) => {
          const y = ((f * 14 + i * 53) % 330) + 200;
          return <line key={i} x1={40 + i * 33} y1={y} x2={30 + i * 33} y2={y + 26} stroke="#4A78C9" strokeWidth={5} strokeLinecap="round" opacity={rain} />;
        })}
      <Panel x={120} y={380} w={300} h={130} skew={50} shine={v / 100} />
      <Gauge x={500} y={430} w={240} v={v} label="ผลิตไฟได้" />
      <Tag x={620} y={340} text={labels[Math.min(t.step, labels.length - 1)]} s={36} p={1} />
    </Frame>
  );
};

// Dust builds up and the output drops; then the host hoses the panel down at a cool hour.
const Dust: React.FC<{s: DemoSpec; t: T}> = ({s, t}) => {
  const {f} = t;
  const loss = P(s, 'loss', 10);
  const dirt = t.on(1, 30);
  const wash = t.on(2, Math.max(20, t.at(3) - t.at(2) - 10));
  const v = 100 - loss * dirt * (1 - wash);
  const host = popAt(t, 2);
  return (
    <Frame title={s.title}>
      <rect x={0} y={470} width={W} height={150} fill="#D7EFD0" />
      <Sun x={110} y={90} f={f} r={44} />
      <Panel x={240} y={250} w={420} h={190} skew={70} dirt={dirt * (1 - wash)} shine={1 - dirt * (1 - wash)} seed={3} />
      {/* spray of water */}
      {wash > 0 && wash < 1 &&
        Array.from({length: 14}).map((_, i) => {
          const p = ((f / 10 + i / 14) % 1);
          return <circle key={i} cx={720 - p * (240 + (i % 5) * 40)} cy={300 + (i % 4) * 30 - Math.sin(p * Math.PI) * 60} r={7} fill={ICE} stroke={INK} strokeWidth={2} opacity={1 - p * 0.5} />;
        })}
      <g opacity={clamp(host * 1.4)}>
        <Mini name="cables" x={790} y={560} h={300} flip />
      </g>
      <Gauge x={60} y={540} w={260} v={v} label="ผลิตไฟได้" />
      <Tag x={470} y={190} text={`ฝุ่นเกาะ ไฟหาย ~${loss}%`} bg={DEEP} s={32} p={popAt(t, 1) * (1 - wash)} />
      <Tag x={470} y={190} text={PS(s, 'tip', 'ล้างด้วยน้ำเปล่า ตอนเช้า/เย็น')} bg={GOOD} s={32} p={popAt(t, 3)} />
    </Frame>
  );
};

// Shade on one panel slows the whole string, like a pinched hose; trimming the branch brings it back.
const Shade: React.FC<{s: DemoSpec; t: T}> = ({s, t}) => {
  const {f} = t;
  const drop = P(s, 'drop', 50);
  const shade = t.on(1, 20);
  const fix = t.on(2, 24);
  const sh = shade * (1 - fix);
  const v = 100 - drop * sh;
  const xs = [90, 330, 570];
  return (
    <Frame title={s.title}>
      <rect x={0} y={470} width={W} height={150} fill="#D7EFD0" />
      {/* tree */}
      <g transform={`translate(${820} 470)`}>
        <rect x={-18} y={-230} width={36} height={230} fill="#8A5A3C" stroke={INK} strokeWidth={6} />
        <circle cx={0} cy={-260} r={90} fill="#57B36A" stroke={INK} strokeWidth={7} />
        {/* branch reaching over the last panel */}
        <g opacity={1 - fix} transform={`translate(${-fix * 40} ${fix * 120}) rotate(${-fix * 30})`}>
          <path d="M-40,-210 L-160,-250" stroke="#8A5A3C" strokeWidth={18} strokeLinecap="round" />
          <circle cx={-170} cy={-255} r={44} fill="#57B36A" stroke={INK} strokeWidth={6} />
        </g>
      </g>
      {xs.map((x, i) => (
        <Panel key={i} x={x} y={250} w={200} h={110} skew={30} dark={i === 2 ? sh * 0.8 : 0} />
      ))}
      {/* shadow patch */}
      <ellipse cx={680} cy={300} rx={80} ry={40} fill={INK} opacity={0.35 * sh} />
      <Flow pts={[[60, 420], [860, 420]]} f={f} n={12} speed={1 - 0.75 * sh} r={10} />
      <Txt x={460} y={460} s={26}>ไฟต่อกันเป็นสาย ไหลช้าเท่าแผงที่แย่ที่สุด</Txt>
      <Gauge x={70} y={550} w={300} v={v} label="ผลิตไฟทั้งสาย" />
      <g opacity={clamp(popAt(t, 2) * 1.4)}>
        <Mini name="ladderCut" x={720} y={470} h={230} flip />
      </g>
      <Tag x={330} y={150} text="เงาบังแค่แผงเดียว" bg={DEEP} s={34} p={popAt(t, 1) * (1 - fix)} />
      <Tag x={330} y={150} text="ตัดกิ่งไม้ ไฟกลับมา" bg={GOOD} s={34} p={popAt(t, 2)} />
    </Frame>
  );
};

// Top view compass: the sun runs along the southern sky in Thailand, each roof direction gets its own %.
const Compass: React.FC<{s: DemoSpec; t: T}> = ({s, t}) => {
  const {f} = t;
  const pct = PA<number>(s, 'pct', [100, 93, 92, 85]); // S, E, W, N
  const sunP = t.on(0, Math.max(30, t.at(1) - t.at(0)));
  const cx = 450;
  const cy = 330;
  const sa = Math.PI * (1 - sunP); // east (right) -> west (left) through the south (down)
  const sx = cx + Math.cos(sa) * 250;
  const sy = cy + Math.sin(sa) * 170 * 1;
  const dirs = [
    {n: 'ใต้', x: cx, y: cy + 200, v: pct[0], k: 1},
    {n: 'ตะวันออก', x: cx + 300, y: cy, v: pct[1], k: 2},
    {n: 'ตะวันตก', x: cx - 300, y: cy, v: pct[2], k: 2},
    {n: 'เหนือ', x: cx, y: cy - 220, v: pct[3], k: 3},
  ];
  return (
    <Frame title={s.title} sky="#E8F3E2">
      {/* sun path */}
      <path d={`M${cx + 250},${cy} A250,170 0 0 1 ${cx - 250},${cy}`} fill="none" stroke={DEEP} strokeWidth={6} strokeDasharray="16 12" />
      {/* house roof from above */}
      <g transform={`translate(${cx} ${cy})`}>
        <rect x={-120} y={-90} width={240} height={180} fill="#D9573B" stroke={INK} strokeWidth={8} />
        <line x1={-120} y1={0} x2={120} y2={0} stroke={INK} strokeWidth={6} />
        <Panel x={-100} y={12} w={200} h={66} skew={0} cols={6} rows={2} shine={0.5} />
        <Txt x={0} y={-30} s={28} c="#fff">หลังคา</Txt>
      </g>
      <Sun x={sx} y={sy} r={34} f={f} />
      {dirs.map((d) => {
        const p = popAt(t, d.k);
        const best = d.n === 'ใต้';
        return (
          <g key={d.n} opacity={clamp(p * 1.5)} transform={`translate(${d.x} ${d.y}) scale(${0.6 + 0.4 * p})`}>
            <rect x={-95} y={-44} width={190} height={88} rx={20} fill={best ? GOOD : '#fff'} stroke={INK} strokeWidth={6} />
            <Txt x={0} y={-6} s={28}>{d.n}</Txt>
            <Txt x={0} y={32} s={34}>{`~${d.v}%`}</Txt>
          </g>
        );
      })}
    </Frame>
  );
};

// 24 hours: the solar hump in the day vs the family's use in the evening; then the chores move to noon.
const DayVsUse: React.FC<{s: DemoSpec; t: T}> = ({s, t}) => {
  const x0 = 80;
  const x1 = 840;
  const yb = 500;
  const X = (h: number) => x0 + ((x1 - x0) * h) / 24;
  const sol = (h: number) => (h > 6 && h < 18 ? Math.pow(Math.sin((Math.PI * (h - 6)) / 12), 2) * 260 : 0);
  const base = (h: number) => 40 + (h >= 18 && h <= 23 ? 190 * Math.sin((Math.PI * (h - 18)) / 5) : 0) + (h >= 6 && h <= 8 ? 50 : 0);
  const shift = t.on(3, 30);
  const use = (h: number) => base(h) * (1 - 0.55 * shift * (h >= 18 && h <= 23 ? 1 : 0)) + shift * (h >= 10 && h <= 15 ? 110 * Math.sin((Math.PI * (h - 10)) / 5) : 0);
  const showSol = t.on(0, 24);
  const showUse = t.on(1, 24);
  const overlap = t.on(2);
  const H24 = Array.from({length: 97}, (_, i) => i / 4);
  const line = (fn: (h: number) => number) => H24.map((h) => `${X(h)},${yb - fn(h)}`).join(' ');
  const both = H24.map((h) => `${X(h)},${yb - Math.min(sol(h), use(h))}`).join(' ');
  return (
    <Frame title={s.title} sky="#F4F8FF">
      <rect x={X(0)} y={120} width={X(6) - X(0)} height={yb - 120} fill="#1E2A4A" opacity={0.12} />
      <rect x={X(18)} y={120} width={X(24) - X(18)} height={yb - 120} fill="#1E2A4A" opacity={0.12} />
      <line x1={x0} y1={yb} x2={x1} y2={yb} stroke={INK} strokeWidth={6} />
      {[0, 6, 12, 18, 24].map((h) => (
        <Txt key={h} x={X(h)} y={yb + 42} s={28}>{`${h}:00`}</Txt>
      ))}
      <g opacity={showSol}>
        <polygon points={`${X(0)},${yb} ${line(sol)} ${X(24)},${yb}`} fill={Y} opacity={0.7} />
        <Txt x={X(12)} y={yb - 275} s={30} c={DEEP}>☀ โซลาร์ผลิต</Txt>
      </g>
      {overlap > 0 && <polygon points={`${X(0)},${yb} ${both} ${X(24)},${yb}`} fill={GOOD} opacity={0.85 * overlap} />}
      <g opacity={showUse}>
        <polyline points={line(use)} fill="none" stroke={BLUE} strokeWidth={8} strokeLinejoin="round" />
        <Txt x={X(20.5)} y={yb - 250} s={30} c={BLUE}>บ้านใช้ไฟ</Txt>
      </g>
      <Tag x={X(12)} y={yb - 60} text="ส่วนนี้ใช้ไฟฟรี" bg={GOOD} s={30} p={popAt(t, 2)} rot={0} />
      <Tag x={X(20.5)} y={yb - 320} text="กลางคืน ต้องซื้อไฟ" bg={BAD} c="#fff" s={28} p={popAt(t, 2) * (1 - shift)} rot={0} />
      {/* chores moving from night to midday */}
      {shift > 0 &&
        ['🧺', '👕', '❄'].map((e, i) => {
          const hx = X(20 + i * 0.8) + (X(11 + i * 1.2) - X(20 + i * 0.8)) * shift;
          return (
            <g key={i} transform={`translate(${hx} ${150 + i * 10})`}>
              <circle r={30} fill="#fff" stroke={INK} strokeWidth={5} />
              <Txt x={0} y={11} s={30}>{e}</Txt>
            </g>
          );
        })}
    </Frame>
  );
};

// Buy vs sell: power bought from the grid costs ~4.13 a unit, extra power sold back earns 2.20.
const MeterSell: React.FC<{s: DemoSpec; t: T}> = ({s, t}) => {
  const {f} = t;
  const buy = P(s, 'buy', 4.13);
  const sell = P(s, 'sell', 2.2);
  const a = t.on(0);
  const b = t.on(1);
  const c = popAt(t, 2);
  return (
    <Frame title={s.title}>
      <rect x={0} y={500} width={W} height={120} fill="#D7EFD0" />
      <House x={230} y={330} lit={1}>
        <g transform="translate(-118 -70) rotate(-37)">
          <Panel x={0} y={0} w={130} h={44} skew={0} cols={4} rows={2} shine={0.4} />
        </g>
      </House>
      <Pole x={760} y={520} h={330} />
      {/* meter on the wall */}
      <g transform="translate(470 300)">
        <rect x={-50} y={-70} width={100} height={140} rx={14} fill="#E9EEF6" stroke={INK} strokeWidth={6} />
        <rect x={-34} y={-50} width={68} height={34} rx={4} fill="#BFEBD3" stroke={INK} strokeWidth={4} />
        <circle cx={0} cy={26} r={22} fill="#fff" stroke={INK} strokeWidth={4} />
        <line x1={0} y1={26} x2={Math.cos(f / 6) * 18} y2={26 + Math.sin(f / 6) * 18} stroke={BAD} strokeWidth={4} />
        <Txt x={0} y={100} s={24}>มิเตอร์</Txt>
      </g>
      <Flow pts={[[700, 210], [560, 260], [525, 280]]} f={f} on={a} n={4} c={BAD} dir={1} />
      <Flow pts={[[525, 330], [600, 330], [700, 250]]} f={f} on={b} n={4} c={GOOD} />
      <Tag x={640} y={150} text={`ซื้อ ${buy.toFixed(2)} บาท/หน่วย`} bg={BAD} c="#fff" s={32} p={popAt(t, 0)} />
      <Tag x={640} y={420} text={`ขาย ${sell.toFixed(2)} บาท/หน่วย`} bg={GOOD} s={32} p={popAt(t, 1)} />
      {/* coin stacks */}
      <g transform="translate(130 555)" opacity={clamp(c * 1.5)}>
        {Array.from({length: Math.round(buy * 2)}).map((_, i) => (
          <ellipse key={`b${i}`} cx={0} cy={-i * 12 * c} rx={34} ry={10} fill={Y} stroke={INK} strokeWidth={4} />
        ))}
        {Array.from({length: Math.round(sell * 2)}).map((_, i) => (
          <ellipse key={`s${i}`} cx={110} cy={-i * 12 * c} rx={34} ry={10} fill={Y} stroke={INK} strokeWidth={4} />
        ))}
        <Txt x={0} y={30} s={24}>ใช้เอง</Txt>
        <Txt x={110} y={30} s={24}>ขายคืน</Txt>
      </g>
      <Tag x={520} y={570} text={PS(s, 'note', 'ใช้เองคุ้มกว่าเกือบเท่าตัว')} bg={Y} s={30} p={c} rot={0} />
    </Frame>
  );
};

// Savings pile up year by year until they pass the cost line: the payback year, then years of free power.
const Payback: React.FC<{s: DemoSpec; t: T}> = ({s, t}) => {
  const cost = P(s, 'cost', 150000);
  const perYear = P(s, 'perYear', 26000);
  const years = P(s, 'years', 10);
  const x0 = 110;
  const x1 = 840;
  const yb = 520;
  const max = perYear * years;
  const Y_ = (v: number) => yb - (v / max) * 380;
  const grow = t.on(1, Math.max(30, t.at(2) - t.at(1)));
  const payYear = cost / perYear;
  const bw = (x1 - x0) / years;
  const shownYears = grow * years;
  const hit = popAt(t, 2);
  return (
    <Frame title={s.title} sky="#F4F8FF">
      <line x1={x0} y1={yb} x2={x1} y2={yb} stroke={INK} strokeWidth={6} />
      {Array.from({length: years}).map((_, i) => {
        const p = clamp(shownYears - i);
        const v = perYear * (i + 1);
        const paid = i + 1 >= payYear;
        return (
          <g key={i}>
            <rect x={x0 + i * bw + 8} y={Y_(v * p)} width={bw - 16} height={yb - Y_(v * p)} rx={8} fill={paid ? GOOD : Y} stroke={INK} strokeWidth={4} opacity={p > 0 ? 1 : 0} />
            <Txt x={x0 + i * bw + bw / 2} y={yb + 36} s={24}>{`ปี ${i + 1}`}</Txt>
          </g>
        );
      })}
      <g opacity={t.on(0)}>
        <line x1={x0} y1={Y_(cost)} x2={x1} y2={Y_(cost)} stroke={BAD} strokeWidth={6} strokeDasharray="16 10" />
        <Tag x={x0 + 170} y={Y_(cost) - 30} text={`ค่าติดตั้ง ~${cost.toLocaleString('en-US')} บาท`} bg="#fff" s={28} p={popAt(t, 0)} rot={0} />
      </g>
      <g opacity={clamp(hit * 1.4)}>
        <line x1={x0 + payYear * bw} y1={120} x2={x0 + payYear * bw} y2={yb} stroke={GOOD} strokeWidth={6} />
        <Tag x={x0 + payYear * bw} y={110} text={`คืนทุน ~ปีที่ ${Math.round(payYear)}`} bg={GOOD} s={34} p={hit} rot={0} />
      </g>
      <Tag x={700} y={190} text={PS(s, 'after', 'หลังจากนั้น ไฟฟรีอีกหลายปี')} bg={Y} s={30} p={popAt(t, 3)} />
    </Frame>
  );
};

export const Demo: React.FC<{s: DemoSpec; dur: number}> = ({s, dur}) => {
  const t = useT(s, dur);
  const props = {s, t};
  switch (s.demo) {
    case 'pv-cell':
      return <PvCell {...props} />;
    case 'pv-chain':
      return <PvChain {...props} />;
    case 'day-curve':
      return <DayCurve {...props} />;
    case 'blackout':
      return <Blackout {...props} />;
    case 'clouds':
      return <Clouds {...props} />;
    case 'dust':
      return <Dust {...props} />;
    case 'shade':
      return <Shade {...props} />;
    case 'compass':
      return <Compass {...props} />;
    case 'day-vs-use':
      return <DayVsUse {...props} />;
    case 'meter-sell':
      return <MeterSell {...props} />;
    case 'payback':
      return <Payback {...props} />;
  }
};

export {interpolate};
