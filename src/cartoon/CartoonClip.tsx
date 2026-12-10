import React from 'react';
import {AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {useAudioData} from '@remotion/media-utils';
import {loadFont} from '@remotion/fonts';
import {ClipSpec, Scene} from '../schema';
import {INK, Look, Pose, Scientist} from './Scientist';
import {Art} from './Art';

// Cartoon template for the FaiLab (ไฟแลบ) channel: a cartoon scientist presents every clip in his lab.
// Layout (1080x1920): the lab board holds the visual (top), the scientist stands bottom-left, and the
// subtitles are his speech bubble, so the viewer's eye goes board -> bubble -> face.

const font = 'Mali';
for (const w of ['400', '600', '700']) {
  for (const sub of ['thai', 'latin']) {
    loadFont({family: font, url: staticFile(`fonts/mali-${sub}-${w}-normal.woff2`), weight: w});
  }
}

const C = {
  wall: '#14213A',
  wallLine: '#1B2B4A',
  floor: '#1D2D4F',
  board: '#FFF9EC',
  ink: INK,
  yellow: '#FFC629',
  deep: '#F0A500',
  white: '#F5F7FA',
  good: '#3DDC97',
  bad: '#FF5C5C',
  ice: '#7FD3FF',
};

const BOARD = {x: 50, y: 230, w: 980, h: 690};
const BUBBLE = {x: 455, y: 960, w: 500, h: 300};
const HOST = {x: -40, y: 1050, w: 620};
// the chibi mascot has a much bigger head, so he stands a little smaller and lower to clear the speech bubble
const HOST_CHIBI = {x: -10, y: 1090, w: 520};

const pop = (f: number, fps: number, delay = 0, damping = 12) => spring({frame: f - delay, fps, config: {damping, mass: 0.6}});

// Default pose per scene type when the clip doesn't name one.
const DEFAULT_POSE: Record<Scene['type'], Pose> = {
  hook: 'think',
  media: 'point',
  calc: 'point',
  counter: 'shock',
  myth: 'think',
  list: 'idea',
  end: 'wave',
};
const poseOf = (s: Scene): Pose => ((s as {pose?: Pose}).pose ?? DEFAULT_POSE[s.type]);

// Mouth opening from the loudness of the voice around this frame. Quantised to 4 shapes, which reads
// as cartoon lip-flap rather than a jittery puppet.
const useMouth = (src: string, frame: number, fps: number) => {
  const data = useAudioData(staticFile(src));
  if (!data) return 0;
  const ch = data.channelWaveforms[0];
  const center = Math.floor((frame / fps) * data.sampleRate);
  const half = Math.floor(data.sampleRate / fps);
  let sum = 0;
  let n = 0;
  for (let i = Math.max(0, center - half); i < Math.min(ch.length, center + half); i += 4) {
    sum += ch[i] * ch[i];
    n++;
  }
  const rms = n ? Math.sqrt(sum / n) : 0;
  const level = Math.min(1, Math.max(0, (rms - 0.015) * 7));
  return level < 0.08 ? 0 : level < 0.35 ? 0.3 : level < 0.65 ? 0.65 : 1;
};

const Lab: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: `linear-gradient(180deg, #172744 0%, ${C.wall} 70%)`}}>
      <svg width={1080} height={1920} style={{position: 'absolute'}}>
        {/* wall tiles */}
        {Array.from({length: 14}).map((_, i) => (
          <line key={`h${i}`} x1={0} y1={140 * i} x2={1080} y2={140 * i} stroke={C.wallLine} strokeWidth={4} />
        ))}
        {Array.from({length: 9}).map((_, i) => (
          <line key={`v${i}`} x1={140 * i + 40} y1={0} x2={140 * i + 40} y2={1660} stroke={C.wallLine} strokeWidth={4} />
        ))}
        {/* floor */}
        <rect x={0} y={1660} width={1080} height={260} fill={C.floor} />
        <rect x={0} y={1654} width={1080} height={12} fill={C.ink} />
        {/* lab bench with bubbling flasks, bottom right */}
        <g transform="translate(560 1480)">
          <rect x={0} y={120} width={560} height={40} rx={10} fill="#3A4F7A" stroke={C.ink} strokeWidth={8} />
          <rect x={30} y={160} width={30} height={30} fill={C.ink} />
          {[
            {x: 70, c: C.yellow, h: 110},
            {x: 200, c: C.ice, h: 80},
            {x: 310, c: C.good, h: 96},
          ].map((fl, i) => (
            <g key={i} transform={`translate(${fl.x} ${120 - fl.h})`}>
              <path d={`M30,0 L30,${fl.h * 0.35} L0,${fl.h} L90,${fl.h} L60,${fl.h * 0.35} L60,0 Z`} fill="rgba(245,247,250,0.25)" stroke={C.ink} strokeWidth={7} strokeLinejoin="round" />
              <path d={`M${15},${fl.h * 0.65} L75,${fl.h * 0.65} L86,${fl.h - 4} L4,${fl.h - 4} Z`} fill={fl.c} />
              {[0, 1].map((b) => {
                const p = ((f / 40 + b / 2 + i / 3) % 1);
                return <circle key={b} cx={45 + Math.sin(p * 9 + i) * 8} cy={-p * 90} r={7 + b * 3} fill="none" stroke={fl.c} strokeWidth={4} opacity={1 - p} />;
              })}
            </g>
          ))}
        </g>
        {/* sparkles from the logo */}
        {[[990, 160, 28], [960, 1000, 18], [70, 980, 22]].map(([x, y, r], i) => {
          const s = 0.7 + 0.3 * Math.sin(f / 10 + i * 2);
          return (
            <path
              key={i}
              transform={`translate(${x} ${y}) scale(${s * r / 30})`}
              d="M0,-30 Q4.8,-4.8 30,0 Q4.8,4.8 0,30 Q-4.8,4.8 -30,0 Q-4.8,-4.8 0,-30Z"
              fill={C.yellow}
            />
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

const Logo: React.FC<{size: number}> = ({size}) => (
  <svg viewBox="0 0 512 512" width={size} height={size}>
    <circle cx={256} cy={256} r={256} fill={C.ink} />
    <rect x={184} y={104} width={144} height={40} rx={20} fill={C.yellow} />
    <path fill={C.yellow} d="M210 136 L210 206 L120 370 Q98 424 156 424 L356 424 Q414 424 392 370 L302 206 L302 136 Z" />
    <path fill={C.ink} d="M272 236 L208 340 L250 340 L234 404 L304 292 L262 292 L288 236 Z" />
  </svg>
);

// ----- board contents -----

const Hook: React.FC<{s: Extract<Scene, {type: 'hook'}>}> = ({s}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = pop(f, fps, 0, 9);
  return (
    <div style={{textAlign: 'center', transform: `scale(${0.5 + 0.5 * p}) rotate(${(1 - p) * -8}deg)`}}>
      <div style={{fontSize: 230, fontWeight: 700, color: C.ink, lineHeight: 1, textShadow: `8px 8px 0 ${C.yellow}`}}>{s.big}</div>
      {s.sub && (
        <div style={{display: 'inline-block', marginTop: 40, fontSize: 66, fontWeight: 700, color: C.ink, background: C.yellow, padding: '8px 30px', borderRadius: 20, border: `6px solid ${C.ink}`, transform: 'rotate(-2deg)'}}>
          {s.sub}
        </div>
      )}
    </div>
  );
};

const Media: React.FC<{s: Extract<Scene, {type: 'media'}>}> = ({s}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = pop(f, fps);
  const art = (s as {art?: string}).art;
  return (
    <div style={{width: 880, transform: `scale(${0.85 + 0.15 * p})`, opacity: p}}>
      {s.caption && (
        <div style={{textAlign: 'center', marginBottom: 18}}>
          <span style={{fontSize: 58, fontWeight: 700, color: C.ink, background: C.yellow, padding: '4px 26px', borderRadius: 16, border: `5px solid ${C.ink}`}}>{s.caption}</span>
        </div>
      )}
      <div style={{height: s.caption ? 500 : 560, borderRadius: 24, overflow: 'hidden', border: `8px solid ${C.ink}`}}>
        {art ? (
          <Art k={art as 'ac-bedroom'} f={f} text={s.artText} />
        ) : s.src ? (
          <PhotoPanel s={s} w={864} h={s.caption ? 484 : 544} />
        ) : (
          <div style={{fontSize: 48, padding: 60, color: C.ink}}>{s.need}</div>
        )}
      </div>
    </div>
  );
};

// A real photo on the board, fitted whole (contain), with marks drawn in the photo's own 0..1 coordinates:
// `blur` hides brand names and logos, `box` circles the thing to read and points at it with an arrow
// and a label. After the first box appears the camera eases in on it.
type Mark = NonNullable<Extract<Scene, {type: 'media'}>['marks']>[number];

const PhotoPanel: React.FC<{s: Extract<Scene, {type: 'media'}>; w: number; h: number}> = ({s, w, h}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const aspect = s.aspect ?? 4 / 3;
  const iw = Math.min(w, h * aspect);
  const ih = iw / aspect;
  const marks = s.marks ?? [];
  // Ease in on the area covering every box, starting when the first box appears.
  const boxes = marks.filter((m) => m.type === 'box');
  const focus = boxes.length
    ? (() => {
        const x0 = Math.min(...boxes.map((b) => b.x));
        const y0 = Math.min(...boxes.map((b) => b.y));
        const x1 = Math.max(...boxes.map((b) => b.x + b.w));
        const y1 = Math.max(...boxes.map((b) => b.y + b.h));
        return {x: x0, y: y0, w: x1 - x0, h: y1 - y0, at: Math.min(...boxes.map((b) => b.at))};
      })()
    : undefined;
  const zoomP = focus ? interpolate(f, [focus.at * fps + 10, focus.at * fps + 40], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) : 0;
  const ease = zoomP * zoomP * (3 - 2 * zoomP);
  const zoom = 1 + ((s.zoom ?? 1.35) - 1) * ease;
  const fx = focus ? focus.x + focus.w / 2 : 0.5;
  const fy = focus ? focus.y + focus.h / 2 : 0.5;
  // Bring the focus area toward the middle of the panel while zooming, without running far past the photo's edge.
  const clampTo = (v: number, lim: number) => Math.max(-lim, Math.min(lim, v));
  const dx = clampTo(-(fx - 0.5) * iw * zoom, Math.max(0, (iw * zoom - w) / 2) + 80);
  const dy = clampTo(-(fy - 0.5) * ih * zoom, Math.max(0, (ih * zoom - h) / 2) + 40);
  const img = staticFile(s.src!);
  const pct = (m: Mark) => ({left: `${m.x * 100}%`, top: `${m.y * 100}%`, width: `${m.w * 100}%`, height: `${m.h * 100}%`});
  return (
    <div style={{position: 'relative', width: w, height: h, background: '#1b2742', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden'}}>
      {/* the same photo, blurred, fills the bars when its shape differs from the board */}
      <Img src={img} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(24px) brightness(0.7)', transform: 'scale(1.1)'}} />
      <div style={{position: 'relative', width: iw, height: ih, transform: `translate(${dx}px, ${dy}px) scale(${zoom})`}}>
        <Img src={img} style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}} />
        {marks
          .filter((m) => m.type === 'blur')
          .map((m, i) => (
            <div key={`b${i}`} style={{position: 'absolute', ...pct(m), overflow: 'hidden', borderRadius: 10}}>
              <Img
                src={img}
                style={{position: 'absolute', width: iw, height: ih, left: -m.x * iw, top: -m.y * ih, filter: 'blur(14px) saturate(0.6)', transform: 'scale(1.06)'}}
              />
              <div style={{position: 'absolute', inset: 0, background: 'rgba(200,210,225,0.35)'}} />
            </div>
          ))}
        {marks
          .filter((m) => m.type === 'box')
          .map((m, i) => {
            const p = spring({frame: f - m.at * fps, fps, config: {damping: 11, mass: 0.6}});
            if (f < m.at * fps) return null;
            const pulse = 1 + 0.03 * Math.sin((f - m.at * fps) / 4);
            const side = m.labelSide ?? 'top';
            return (
              <div key={`x${i}`} style={{position: 'absolute', ...pct(m), transform: `scale(${(0.6 + 0.4 * p) * pulse})`, opacity: p}}>
                <div style={{position: 'absolute', inset: -6, border: `${7 / zoom}px solid #FF5C5C`, borderRadius: 14, boxShadow: '0 0 0 4px rgba(255,255,255,0.7)'}} />
                {m.label && (
                  <div
                    style={{
                      position: 'absolute',
                      left: '50%',
                      [side === 'top' ? 'bottom' : 'top']: '100%',
                      transform: `translateX(-50%) scale(${1 / zoom})`,
                      transformOrigin: side === 'top' ? 'bottom center' : 'top center',
                      display: 'flex',
                      flexDirection: side === 'top' ? 'column' : 'column-reverse',
                      alignItems: 'center',
                    }}
                  >
                    <span style={{whiteSpace: 'nowrap', fontSize: 44, fontWeight: 700, color: C.ink, background: C.yellow, border: `5px solid ${C.ink}`, borderRadius: 16, padding: '2px 20px'}}>{m.label}</span>
                    <svg width={60} height={70} viewBox="0 0 60 70" style={{transform: side === 'top' ? 'none' : 'rotate(180deg)'}}>
                      <path d="M30,4 L30,52 M12,36 L30,58 L48,36" fill="none" stroke={C.ink} strokeWidth={16} strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M30,4 L30,52 M12,36 L30,58 L48,36" fill="none" stroke={C.yellow} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                )}
              </div>
            );
          })}
      </div>
    </div>
  );
};

const Calc: React.FC<{s: Extract<Scene, {type: 'calc'}>; dur: number}> = ({s, dur}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const step = (dur * 0.72) / s.lines.length;
  return (
    <div style={{width: 860}}>
      {s.lines.map((l, i) => {
        const p = pop(f, fps, i * step);
        const last = i === s.lines.length - 1;
        const mark = interpolate(f, [i * step + 6, i * step + 18], [0, 100], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
        return (
          <div key={i} style={{opacity: p, transform: `translateY(${(1 - p) * 30}px)`, margin: '22px 0', position: 'relative'}}>
            {last && <div style={{position: 'absolute', left: -10, bottom: 6, height: 40, width: `${mark}%`, background: C.yellow, borderRadius: 12}} />}
            <span style={{position: 'relative', fontSize: last ? 70 : 54, fontWeight: 700, color: C.ink, whiteSpace: 'nowrap'}}>{l}</span>
          </div>
        );
      })}
    </div>
  );
};

const Counter: React.FC<{s: Extract<Scene, {type: 'counter'}>; dur: number}> = ({s, dur}) => {
  const f = useCurrentFrame();
  const v = interpolate(f, [0, Math.min(dur * 0.55, 40)], [0, s.to], {extrapolateRight: 'clamp'});
  const done = v >= s.to;
  const text = v.toLocaleString('en-US', {minimumFractionDigits: s.decimals, maximumFractionDigits: s.decimals});
  const burst = done ? 1 + 0.04 * Math.sin(f / 3) : 0.9;
  const pts = Array.from({length: 24}, (_, i) => {
    const r = i % 2 ? 215 : 285;
    const a = (i / 24) * Math.PI * 2;
    return `${Math.cos(a) * r},${Math.sin(a) * r * 0.8}`;
  }).join(' ');
  return (
    <div style={{position: 'relative', width: 900, height: 600, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center'}}>
      <svg width={900} height={600} style={{position: 'absolute', inset: 0}}>
        <polygon points={pts} transform={`translate(450 345) scale(${burst}) rotate(${f / 4})`} fill={C.yellow} stroke={C.ink} strokeWidth={8} strokeLinejoin="round" />
      </svg>
      <div style={{position: 'absolute', top: -20, fontSize: 52, fontWeight: 700, color: C.ink, background: '#fff', border: `6px solid ${C.ink}`, borderRadius: 18, padding: '2px 26px', transform: 'rotate(-2deg)'}}>{s.label}</div>
      <div style={{height: 50}} />
      <div style={{position: 'relative', fontSize: 150, fontWeight: 700, color: C.ink, lineHeight: 1.1}}>
        {s.prefix}
        {text}
      </div>
      <div style={{position: 'relative', fontSize: 60, fontWeight: 700, color: C.ink}}>{s.suffix}</div>
    </div>
  );
};

const List: React.FC<{s: Extract<Scene, {type: 'list'}>; dur: number}> = ({s, dur}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const step = (dur * 0.75) / s.items.length;
  return (
    <div style={{width: 860}}>
      <div style={{fontSize: 74, fontWeight: 700, color: C.ink, marginBottom: 26}}>
        <span style={{background: C.yellow, padding: '0 18px', borderRadius: 14}}>{s.title}</span>
      </div>
      {s.items.map((it, i) => {
        const p = pop(f, fps, i * step);
        const tick = pop(f, fps, i * step + 8, 8);
        return (
          <div key={i} style={{opacity: p, transform: `translateX(${(1 - p) * 60}px)`, display: 'flex', alignItems: 'center', gap: 28, margin: '24px 0'}}>
            <svg width={76} height={76} viewBox="0 0 76 76" style={{flexShrink: 0}}>
              <rect x={5} y={5} width={66} height={66} rx={14} fill="#fff" stroke={C.ink} strokeWidth={7} />
              <path d="M18,40 L32,54 L60,20" fill="none" stroke={C.good} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={70} strokeDashoffset={70 * (1 - tick)} />
            </svg>
            <span style={{fontSize: 60, fontWeight: 700, color: C.ink, whiteSpace: 'nowrap'}}>{it}</span>
          </div>
        );
      })}
    </div>
  );
};

const Myth: React.FC<{s: Extract<Scene, {type: 'myth'}>; dur: number}> = ({s, dur}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const fact = pop(f, fps, dur * 0.35);
  const card = (label: string, text: string, color: string, o: number) => (
    <div style={{opacity: o, background: '#fff', border: `7px solid ${C.ink}`, boxShadow: `10px 10px 0 ${color}`, borderRadius: 26, padding: '28px 40px', margin: '22px 0'}}>
      <div style={{fontSize: 52, fontWeight: 700, color}}>{label}</div>
      <div style={{fontSize: 56, fontWeight: 600, color: C.ink}}>{text}</div>
    </div>
  );
  return (
    <div style={{width: 860}}>
      {card('ความเชื่อ ✗', s.myth, C.bad, 1)}
      {card('ความจริง ✓', s.fact, C.good, fact)}
    </div>
  );
};

const End: React.FC<{s: Extract<Scene, {type: 'end'}>}> = ({s}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = pop(f, fps, 0, 9);
  return (
    <div style={{textAlign: 'center', width: 860, transform: `scale(${0.6 + 0.4 * p})`}}>
      <div style={{fontSize: 150, fontWeight: 700, color: C.yellow, WebkitTextStroke: `6px ${C.ink}`, lineHeight: 1, transform: `rotate(${Math.sin(f / 8) * 8}deg)`}}>?</div>
      <div style={{fontSize: 74, fontWeight: 700, color: C.ink, lineHeight: 1.35, marginTop: 10}}>{s.question}</div>
      <div style={{display: 'inline-block', marginTop: 30, fontSize: 54, fontWeight: 700, color: C.ink, background: C.yellow, padding: '6px 28px', borderRadius: 16, border: `5px solid ${C.ink}`}}>คอมเมนต์บอกหน่อย</div>
    </div>
  );
};

const BoardContent: React.FC<{s: Scene; dur: number}> = ({s, dur}) => {
  switch (s.type) {
    case 'hook':
      return <Hook s={s} />;
    case 'media':
      return <Media s={s} />;
    case 'calc':
      return <Calc s={s} dur={dur} />;
    case 'counter':
      return <Counter s={s} dur={dur} />;
    case 'list':
      return <List s={s} dur={dur} />;
    case 'myth':
      return <Myth s={s} dur={dur} />;
    case 'end':
      return <End s={s} />;
  }
};

// Split narration into short bubble chunks at spaces (Thai separates phrases with spaces).
const chunk = (text: string, max = 26): string[] => {
  const out: string[] = [];
  let cur = '';
  for (const w of text.split(/\s+/).filter(Boolean)) {
    if (cur && (cur + ' ' + w).length > max) {
      out.push(cur);
      cur = w;
    } else cur = cur ? cur + ' ' + w : w;
  }
  if (cur) out.push(cur);
  return out;
};

// With cues from the TTS step, phrases are grouped into bubbles of up to ~26 characters and each bubble
// appears exactly when its first phrase is spoken. Without cues, time is split by text length.
const cueChunks = (cues: {text: string; start: number}[], fps: number, max = 26) => {
  const out: {text: string; from: number}[] = [];
  for (const c of cues) {
    const last = out[out.length - 1];
    if (last && (last.text + ' ' + c.text).length <= max) last.text += ' ' + c.text;
    else out.push({text: c.text, from: Math.round(c.start * fps)});
  }
  return out;
};

const Bubble: React.FC<{text: string; dur: number; cues?: {text: string; start: number; end: number}[]}> = ({text, dur, cues}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  let chunks: string[];
  let idx = 0;
  let start = 0;
  if (cues?.length) {
    const cc = cueChunks(cues, fps);
    chunks = cc.map((c) => c.text);
    cc.forEach((c, i) => {
      if (f >= c.from) idx = i;
    });
    start = cc[idx].from;
  } else {
    chunks = chunk(text);
    const total = chunks.reduce((a, c) => a + c.length, 0);
    let acc = 0;
    chunks.forEach((c, i) => {
      if (f >= (acc / total) * dur) idx = i;
      acc += c.length;
    });
    for (let i = 0; i < idx; i++) start += (chunks[i].length / total) * dur;
  }
  const p = pop(f, fps, start, 10);
  return (
    <div style={{position: 'absolute', left: BUBBLE.x, top: BUBBLE.y, width: BUBBLE.w, height: BUBBLE.h}}>
      <svg width={BUBBLE.w + 40} height={BUBBLE.h + 140} style={{position: 'absolute', left: -20, top: -10}}>
        <path
          d={`M40,10 H${BUBBLE.w} Q${BUBBLE.w + 20},10 ${BUBBLE.w + 20},40 V${BUBBLE.h - 10} Q${BUBBLE.w + 20},${BUBBLE.h + 20} ${BUBBLE.w},${BUBBLE.h + 20} H130 L40,${BUBBLE.h + 120} L80,${BUBBLE.h + 20} H40 Q10,${BUBBLE.h + 20} 10,${BUBBLE.h - 10} V40 Q10,10 40,10 Z`}
          fill="#fff"
          stroke={C.ink}
          strokeWidth={8}
          strokeLinejoin="round"
        />
      </svg>
      <div style={{position: 'absolute', inset: '30px 30px 20px 34px', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center'}}>
        <span style={{fontSize: 52, fontWeight: 700, color: C.ink, lineHeight: 1.35, transform: `scale(${0.85 + 0.15 * p})`, display: 'inline-block'}}>
          {/* break lines only at the script's spaces, never inside a Thai word like กำลังไฟเฉลี่ย */}
          {chunks[idx].split(' ').map((w, i) => (
            <React.Fragment key={i}>
              {i > 0 && ' '}
              <span style={{whiteSpace: 'nowrap'}}>{w}</span>
            </React.Fragment>
          ))}
        </span>
      </div>
    </div>
  );
};

const TalkingHost: React.FC<{s: Scene; prev?: Scene; audio: string}> = ({s, prev, audio}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  return <HostAt s={s} prev={prev} mouth={useMouth(audio, f, fps)} />;
};

const Host: React.FC<{s: Scene; prev?: Scene}> = ({s, prev}) =>
  s.audio ? <TalkingHost s={s} prev={prev} audio={s.audio} /> : <HostAt s={s} prev={prev} mouth={0} />;

const HostLook = React.createContext<Look>('lab');

const HostAt: React.FC<{s: Scene; prev?: Scene; mouth: number}> = ({s, prev, mouth}) => {
  const host = React.useContext(HostLook);
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const H = host === 'chibi' || host === 'young' || host === 'failab' ? HOST_CHIBI : HOST;
  return (
    <div style={{position: 'absolute', left: H.x, top: H.y, width: H.w, height: (H.w * 900) / 600}}>
      <Scientist look={host} pose={poseOf(s)} from={prev ? poseOf(prev) : 'idle'} frame={f} fps={fps} mouth={mouth} />
    </div>
  );
};

const SceneView: React.FC<{s: Scene; prev?: Scene; dur: number}> = ({s, prev, dur}) => {
  const f = useCurrentFrame();
  const shake = s.type === 'counter' ? Math.max(0, 1 - Math.abs(f - 40) / 10) * Math.sin(f * 2.3) * 6 : 0;
  return (
    <AbsoluteFill style={{transform: `translateX(${shake}px)`}}>
      <div
        style={{
          position: 'absolute',
          left: BOARD.x,
          top: BOARD.y,
          width: BOARD.w,
          height: BOARD.h,
          background: C.board,
          border: `10px solid ${C.ink}`,
          borderRadius: 40,
          boxShadow: `14px 16px 0 ${C.ink}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <BoardContent s={s} dur={dur} />
      </div>
      <div style={{position: 'absolute', left: BOARD.x - 26, top: BOARD.y - 34, transform: 'rotate(-8deg)', display: 'flex', alignItems: 'center', gap: 10, background: C.ink, borderRadius: 50, padding: '6px 24px 6px 8px', border: `5px solid ${C.yellow}`}}>
        <Logo size={64} />
        <span style={{fontSize: 40, fontWeight: 700, color: C.yellow}}>ไฟแลบ</span>
      </div>
      <Host s={s} prev={prev} />
      <Bubble text={s.narration.replace(/<[^>]+>/g, ' ')} dur={dur} cues={s.cues} />
    </AbsoluteFill>
  );
};

export const CartoonClip: React.FC<ClipSpec & {sceneFrames: (s: Scene) => number}> = ({sceneFrames, ...clip}) => {
  let from = 0;
  return (
    <HostLook.Provider value={clip.host}>
    <AbsoluteFill style={{fontFamily: font, background: C.wall}}>
      <Lab />
      {clip.scenes.map((s, i) => {
        const dur = sceneFrames(s);
        const seq = (
          <Sequence key={i} from={from} durationInFrames={dur}>
            <SceneView s={s} prev={clip.scenes[i - 1]} dur={dur} />
            {s.audio && <Audio src={staticFile(s.audio)} />}
          </Sequence>
        );
        from += dur;
        return seq;
      })}
      {/* channel credit banner along the bottom */}
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 118, background: '#fff', borderTop: `8px solid ${C.yellow}`, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        <Img src={staticFile('brand/failab-banner.svg')} style={{height: 80}} />
      </div>
      {clip.safetyNote && (
        <div style={{position: 'absolute', top: 180, left: 70, right: 160, textAlign: 'center', fontSize: 32, color: '#9FB0C8'}}>งานไฟฟ้าควรให้ช่างผู้ชำนาญทำ</div>
      )}
    </AbsoluteFill>
    </HostLook.Provider>
  );
};
