import React from 'react';
import {AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {useAudioData} from '@remotion/media-utils';
import {loadFont} from '@remotion/fonts';
import {ClipSpec, Scene} from '../schema';
import {INK, Look, Pose, Scientist} from './Scientist';
import {Art, ArtKey} from './Art';
import {SpriteHost, SPRITES, POSE_SPRITE, SpriteName} from './SpriteHost';
import {Demo, DemoSpec, cueIndex} from './Demo';
import {Chart, ChartSpec} from './Chart';
import {Cover} from './Cover';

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
// TikTok safe zone (owner's EP.1 screenshot, Dec 2026): phones taller than 9:16 crop ~55 px off each side, the
// search bar covers the top ~200 px, the like/comment column starts at x ~905 and the caption + promo bar cover
// y > ~1650. Everything but the full-bleed background is drawn on a 1080x1920 layer scaled into that box.
const SAFE = {x: 60, y: 90, s: 0.78};
const Safe: React.FC<{children: React.ReactNode}> = ({children}) => (
  <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, transform: `translate(${SAFE.x}px, ${SAFE.y}px) scale(${SAFE.s})`, transformOrigin: '0 0'}}>{children}</div>
);
const BUBBLE = {x: 455, y: 960, w: 500, h: 300};
const HOST = {x: -40, y: 1050, w: 620};
// the chibi mascot has a much bigger head, so he stands a little smaller and lower to clear the speech bubble
const HOST_CHIBI = {x: -10, y: 1090, w: 520};

// Sound effects made for the channel with ffmpeg (public/sfx/README.md); played quietly under the voice.
const Sfx: React.FC<{name: 'whoosh' | 'pop' | 'tick' | 'ding'; at?: number; volume?: number}> = ({name, at = 0, volume = 0.35}) => (
  <Sequence from={Math.max(0, Math.round(at))} durationInFrames={30} layout="none">
    <Audio src={staticFile(`sfx/${name}.mp3`)} volume={volume} />
  </Sequence>
);
const ClipCtx = React.createContext<{teaser?: string; next?: string; karaoke?: boolean}>({});

const pop = (f: number, fps: number, delay = 0, damping = 12) => spring({frame: f - delay, fps, config: {damping, mass: 0.6}});

// Default pose per scene type when the clip doesn't name one.
const DEFAULT_POSE: Record<Scene['type'], Pose> = {
  hook: 'think',
  media: 'point',
  calc: 'point',
  counter: 'shock',
  myth: 'think',
  list: 'idea',
  chart: 'point',
  demo: 'point',
  end: 'wave',
};
const poseOf = (s: Scene): Pose => ((s as {pose?: Pose}).pose ?? DEFAULT_POSE[s.type]);

// Mouth opening from the loudness of the voice around this frame. Quantised to 4 shapes, which reads
// as cartoon lip-flap rather than a jittery puppet.
// Voice loudness per video frame, scaled to the file's own loud syllables (so quiet and loud voices
// both open the mouth), then snapped to 4 mouth shapes: closed, small, open, wide.
const levelCache = new Map<string, Float32Array>();
const useMouth = (src: string, frame: number, fps: number) => {
  const data = useAudioData(staticFile(src));
  if (!data) return 0;
  let lv = levelCache.get(src);
  if (!lv) {
    const ch = data.channelWaveforms[0];
    const step = data.sampleRate / fps;
    const n = Math.ceil(ch.length / step);
    const rms = new Float32Array(n);
    for (let f = 0; f < n; f++) {
      const a = Math.max(0, Math.floor((f - 0.5) * step));
      const b = Math.min(ch.length, Math.floor((f + 1.5) * step));
      let sum = 0;
      let k = 0;
      for (let i = a; i < b; i += 4) {
        sum += ch[i] * ch[i];
        k++;
      }
      rms[f] = k ? Math.sqrt(sum / k) : 0;
    }
    const sorted = Array.from(rms).filter((x) => x > 0.004).sort((x, y) => x - y);
    const ref = sorted.length ? sorted[Math.floor(sorted.length * 0.9)] : 1;
    lv = rms.map((x) => Math.min(1.2, x / ref));
    levelCache.set(src, lv);
  }
  const level = lv[Math.min(lv.length - 1, Math.max(0, frame))] ?? 0;
  return level < 0.18 ? 0 : level < 0.45 ? 0.3 : level < 0.8 ? 0.65 : 1;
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

// Break lines only at the script's spaces: Chrome's Thai dictionary splits loan words like โซลาร์ mid-word.
const words = (t: string, max = 99) =>
  t.split(' ').map((w, i) => (
    <React.Fragment key={i}>
      {i > 0 && ' '}
      <span style={{whiteSpace: w.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '').length > max ? 'normal' : 'nowrap'}}>{w}</span>
    </React.Fragment>
  ));

// Thai marks above/below a consonant take no width; count only the letters that do.
const baseLen = (t: string) => t.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '').length;
// Big hook text: as large as fits in at most two lines on the board.
const hookSize = (t: string) => Math.max(90, Math.min(230, Math.floor((2 * 860) / (baseLen(t) * 0.75)), Math.floor(860 / (Math.max(...t.split(' ').map(baseLen)) * 0.75))));

const Hook: React.FC<{s: Extract<Scene, {type: 'hook'}>}> = ({s}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = pop(f, fps, 0, 9);
  return (
    <div style={{textAlign: 'center', transform: `scale(${0.5 + 0.5 * p}) rotate(${(1 - p) * -8}deg)`}}>
      <div style={{fontSize: hookSize(s.big), fontWeight: 700, color: C.ink, lineHeight: 1.05, textShadow: `8px 8px 0 ${C.yellow}`, maxWidth: 900}}>{words(s.big)}</div>
      {s.sub && (
        <div style={{display: 'inline-block', marginTop: 40, fontSize: 66, fontWeight: 700, color: C.ink, background: C.yellow, padding: '8px 30px', borderRadius: 20, border: `6px solid ${C.ink}`, transform: 'rotate(-2deg)', maxWidth: 900, textWrap: 'balance'} as React.CSSProperties}>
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
          <span style={{fontSize: Math.max(34, Math.min(58, Math.floor(780 / (baseLen(s.caption) * 0.72)))), whiteSpace: 'nowrap', fontWeight: 700, color: C.ink, background: C.yellow, padding: '4px 26px', borderRadius: 16, border: `5px solid ${C.ink}`}}>{s.caption}</span>
        </div>
      )}
      <div style={{height: s.caption ? 500 : 560, borderRadius: 24, overflow: 'hidden', border: `8px solid ${C.ink}`}}>
        {art ? (
          <Art k={art as ArtKey} f={f} text={s.artText} />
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
  // With no zoom (whole product photos) the photo must not move at all: a pan would push its edge off the board.
  const pan = (s.zoom ?? 1.35) > 1 ? 1 : 0;
  const dx = pan * clampTo(-(fx - 0.5) * iw * zoom, Math.max(0, (iw * zoom - w) / 2) + 80);
  const dy = pan * clampTo(-(fy - 0.5) * ih * zoom, Math.max(0, (ih * zoom - h) / 2) + 40);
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
          .map((m, i) => <Sfx key={`sfx${i}`} name="pop" at={m.at * fps} volume={0.4} />)}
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

// When each calc line appears: with cues, at the phrase that first says one of the line's new numbers
// (so the board follows the voice); otherwise spread evenly over the scene.
const nums = (t: string) => (t.replace(/(\d),(?=\d{3})/g, '$1').match(/\d+(\.\d+)?/g) ?? []).map(Number);
const lineTimes = (lines: string[], cues: {text: string; start: number}[] | undefined, dur: number, fps: number) => {
  const even = lines.map((_, i) => i * ((dur * 0.72) / lines.length));
  if (!cues?.length) return even;
  const seen = new Set<number>();
  const t: (number | undefined)[] = lines.map((l) => {
    const fresh = nums(l).filter((n) => !seen.has(n));
    nums(l).forEach((n) => seen.add(n));
    const c = cues.find((q) => nums(q.text).some((n) => fresh.includes(n)));
    return c ? c.start * fps : undefined;
  });
  // fill gaps between known times, keep the order
  const out = t.map((v, i) => {
    if (v !== undefined) return Math.max(v, i ? (t[i - 1] ?? 0) : 0);
    const prev = i ? (t[i - 1] ?? even[i]) : 0;
    const next = t.slice(i + 1).find((x) => x !== undefined) ?? dur * 0.8;
    return (prev + next) / 2;
  });
  // every line stays on screen long enough to read: the last pops at least 1.6 s before the scene ends
  const latest = Math.max(0, dur - 1.6 * fps);
  for (let i = out.length - 1; i >= 0; i--) out[i] = Math.min(out[i], latest - (out.length - 1 - i) * 0.5 * fps, i < out.length - 1 ? out[i + 1] : Infinity);
  return out.map((v) => Math.max(0, v));
};

const Calc: React.FC<{s: Extract<Scene, {type: 'calc'}>; dur: number}> = ({s, dur}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const times = lineTimes(s.lines, s.cues, dur, fps);
  // estimated width in em: Thai letters run wider than digits and Latin in this bold face
  const em = (t: string) => [...t.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '')].reduce((w, ch) => w + (/[\u0E00-\u0E7F]/.test(ch) ? 0.72 : ch === ' ' ? 0.3 : 0.6), 0);
  // each line fits on its own; a line that would drop below ~62% size wraps instead of shrinking further
  const fit = (l: string, base: number) => Math.min(1, 780 / (em(l) * base));
  return (
    <div style={{width: 860}}>
      {times.map((t, i) => (i ? <Sfx key={`s${i}`} name="pop" at={t} volume={0.3} /> : null))}
      {s.lines.map((l, i) => {
        const p = pop(f, fps, times[i]);
        const last = i === s.lines.length - 1;
        const mark = interpolate(f, [times[i] + 6, times[i] + 18], [0, 100], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
        return (
          <div key={i} style={{opacity: p, transform: `translateY(${(1 - p) * 30}px)`, margin: '22px 0', position: 'relative'}}>
            {last && <div style={{position: 'absolute', left: -10, bottom: 6, height: 40, width: `${mark}%`, background: C.yellow, borderRadius: 12}} />}
            <span style={{position: 'relative', fontSize: Math.round((last ? 70 : 54) * Math.max(last ? 0.75 : 0.85, fit(l, last ? 70 : 54))), lineHeight: 1.3, fontWeight: 700, color: C.ink, whiteSpace: fit(l, last ? 70 : 54) < (last ? 0.75 : 0.85) ? 'normal' : 'nowrap', display: 'inline-block', maxWidth: 820, textWrap: 'balance'} as React.CSSProperties}>{l.replace(/(\d) (?=\S)/g, '$1\u00a0')}</span>
          </div>
        );
      })}
    </div>
  );
};

const Counter: React.FC<{s: Extract<Scene, {type: 'counter'}>; dur: number}> = ({s, dur}) => {
  const f = useCurrentFrame();
  const land = Math.min(dur * 0.55, 40);
  const v = interpolate(f, [0, land], [0, s.to], {extrapolateRight: 'clamp'});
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
      <Sfx name="ding" at={land} volume={0.35} />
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
  // with cues, item i appears when the voice says it: the first later phrase sharing a word or number with it
  const itemTimes = (() => {
    let last = -1;
    return s.items.map((it, i) => {
      const k = (s.cues ?? []).findIndex(
        (q, j) => j > last && (q.text.split(' ').some((w) => w.length >= 3 && it.includes(w)) || nums(q.text).some((n) => nums(it).includes(n))),
      );
      if (k < 0) return i * step;
      last = k;
      return s.cues![k].start * fps;
    });
  })();
  const at = (i: number) => itemTimes[i];
  // shrink items so the longest fits beside the checkbox (760px of text room)
  const itemSize = Math.max(32, Math.min(60, Math.floor(760 / (Math.max(...s.items.map(baseLen)) * 0.72))));
  return (
    <div style={{width: 860}}>
      {s.items.map((_, i) => <Sfx key={`t${i}`} name="tick" at={at(i) + 8} volume={0.3} />)}
      <div style={{fontSize: 74, fontWeight: 700, color: C.ink, marginBottom: 26}}>
        <span style={{background: C.yellow, padding: '0 18px', borderRadius: 14}}>{s.title}</span>
      </div>
      {s.items.map((it, i) => {
        const p = pop(f, fps, at(i));
        const tick = pop(f, fps, at(i) + 8, 8);
        return (
          <div key={i} style={{opacity: p, transform: `translateX(${(1 - p) * 60}px)`, display: 'flex', alignItems: 'center', gap: 28, margin: '24px 0'}}>
            <svg width={76} height={76} viewBox="0 0 76 76" style={{flexShrink: 0}}>
              <rect x={5} y={5} width={66} height={66} rx={14} fill="#fff" stroke={C.ink} strokeWidth={7} />
              <path d="M18,40 L32,54 L60,20" fill="none" stroke={C.good} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={70} strokeDashoffset={70 * (1 - tick)} />
            </svg>
            <span style={{fontSize: itemSize, fontWeight: 700, color: C.ink, whiteSpace: 'nowrap'}}>{it}</span>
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

const End: React.FC<{s: Extract<Scene, {type: 'end'}>; dur: number}> = ({s, dur}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {next} = React.useContext(ClipCtx);
  const p = pop(f, fps, 0, 9);
  // standard ending: the comment question has its own scene just before, so an end scene that announces the next
  // episode shows the next-episode card from its first frame; older clips ask here first, then switch halfway
  const nAt = next && /^\s*ตอนหน้า/.test(s.narration) ? 0 : dur * 0.45;
  const np = pop(f, fps, nAt, 11);
  if (next && f >= nAt) {
    // second half of the end screen: tease the next episode so the viewer follows to see it
    const pulse = 1 + 0.05 * Math.sin((f - nAt) / 4);
    return (
      <div style={{textAlign: 'center', width: 880, transform: `translateY(${(1 - np) * 120}px)`, opacity: np}}>
        <Sfx name="whoosh" at={nAt} volume={0.3} />
        <div style={{display: 'inline-block', fontSize: 50, fontWeight: 700, color: '#fff', background: C.ink, borderRadius: 40, padding: '4px 34px', marginBottom: 26}}>ตอนหน้า</div>
        <div style={{display: 'flex', alignItems: 'center', gap: 26, background: '#fff', border: `8px solid ${C.ink}`, borderRadius: 30, padding: '26px 30px', boxShadow: `12px 12px 0 ${C.yellow}`}}>
          <svg width={110} height={110} viewBox="0 0 110 110" style={{flexShrink: 0}}>
            <circle cx={55} cy={55} r={50} fill={C.yellow} stroke={C.ink} strokeWidth={7} />
            <path d="M44,32 L80,55 L44,78 Z" fill={C.ink} />
          </svg>
          <div style={{fontSize: 60, fontWeight: 700, color: C.ink, lineHeight: 1.3, textAlign: 'left'}}>{words(next, 11)}</div>
        </div>
        <div style={{display: 'inline-block', marginTop: 36, fontSize: 56, fontWeight: 700, color: C.ink, background: C.yellow, padding: '8px 40px', borderRadius: 50, border: `6px solid ${C.ink}`, transform: `scale(${pulse})`}}>
          กดติดตาม ไม่พลาดตอนต่อไป
        </div>
      </div>
    );
  }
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
    case 'chart':
      return <Chart s={s as unknown as ChartSpec} dur={dur} />;
    case 'demo':
      return <Demo s={s as unknown as DemoSpec} dur={dur} />;
    case 'end':
      return <End s={s} dur={dur} />;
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

// Shrink the bubble text when one unbreakable phrase is wider than the bubble (Thai marks above/below take no width).
const fitSize = (text: string) => {
  const longest = Math.max(...text.split(' ').map((w) => w.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '').length));
  // a long phrase with no space may wrap onto a second line (Chrome breaks Thai by dictionary) instead of
  // shrinking to an unreadable size inside the safe-zone scale (owner: titles too small on TikTok, 15 Dec 2026)
  const total = text.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '').length;
  return longest > 13 ? Math.min(58, Math.floor((2 * 400) / (total * 0.62))) : Math.min(58, Math.floor(430 / (longest * 0.62)));
};

const Bubble: React.FC<{text: string; dur: number; cues?: {text: string; start: number; end: number}[]}> = ({text, dur, cues}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {karaoke} = React.useContext(ClipCtx);
  if (karaoke && cues?.length) return <KaraokeBubble cues={cues} />;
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
        <span style={{fontSize: fitSize(chunks[idx]), fontWeight: 700, color: C.ink, lineHeight: 1.35, transform: `scale(${0.85 + 0.15 * p})`, display: 'inline-block'}}>
          {/* break lines only at the script's spaces, never inside a Thai word like กำลังไฟเฉลี่ย */}
          {chunks[idx].split(' ').map((w, i) => (
            <React.Fragment key={i}>
              {i > 0 && ' '}
              <span style={{whiteSpace: baseLen(w) > 13 ? 'normal' : 'nowrap'}}>{w}</span>
            </React.Fragment>
          ))}
        </span>
      </div>
    </div>
  );
};

// Karaoke bubble: phrases of the current group appear as the voice reaches them; the phrase being spoken is boxed in
// yellow with selection handles, spoken ones stay solid, coming ones wait blurred (owner's reference, 19 Dec 2026).
const BubbleFrame: React.FC = () => (
  <svg width={BUBBLE.w + 40} height={BUBBLE.h + 140} style={{position: 'absolute', left: -20, top: -10}}>
    <path
      d={`M40,10 H${BUBBLE.w} Q${BUBBLE.w + 20},10 ${BUBBLE.w + 20},40 V${BUBBLE.h - 10} Q${BUBBLE.w + 20},${BUBBLE.h + 20} ${BUBBLE.w},${BUBBLE.h + 20} H130 L40,${BUBBLE.h + 120} L80,${BUBBLE.h + 20} H40 Q10,${BUBBLE.h + 20} 10,${BUBBLE.h - 10} V40 Q10,10 40,10 Z`}
      fill="#fff"
      stroke={C.ink}
      strokeWidth={8}
      strokeLinejoin="round"
    />
  </svg>
);
const KaraokeBubble: React.FC<{cues: {text: string; start: number; end: number}[]}> = ({cues}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = f / fps;
  // groups of phrases that fit the bubble together (a fourth phrase would touch the bubble's edges)
  const groups: {text: string; start: number; end: number}[][] = [];
  for (const c of cues) {
    const g = groups[groups.length - 1];
    if (g && g.length < 3 && [...g, c].map((x) => x.text).join(' ').length <= 46) g.push(c);
    else groups.push([c]);
  }
  let gi = 0;
  groups.forEach((g, i) => {
    if (t >= g[0].start) gi = i;
  });
  const g = groups[gi];
  const size = Math.min(50, Math.max(38, fitSize(g.map((x) => x.text).join(' '))));
  let cur = -1;
  g.forEach((c, i) => {
    if (t >= c.start) cur = i;
  });
  return (
    <div style={{position: 'absolute', left: BUBBLE.x, top: BUBBLE.y, width: BUBBLE.w, height: BUBBLE.h}}>
      <BubbleFrame />
      <div style={{position: 'absolute', inset: '30px 30px 20px 34px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', justifyContent: 'center', gap: '6px 14px', textAlign: 'center'}}>
        {g.map((c, i) => {
          const state = i < cur ? 'done' : i === cur ? 'now' : 'next';
          const p = state === 'now' ? spring({frame: f - Math.round(c.start * fps), fps, config: {damping: 13, mass: 0.5}}) : 1;
          return (
            <span
              key={i}
              style={{
                position: 'relative',
                fontSize: size,
                fontWeight: 700,
                lineHeight: 1.3,
                color: state === 'next' ? '#9AA6B8' : C.ink,
                filter: state === 'next' ? 'blur(5px)' : 'none',
                opacity: state === 'next' ? 0.55 : 1,
                background: state === 'now' ? C.yellow : 'transparent',
                border: state === 'now' ? `4px solid ${C.ink}` : '4px solid transparent',
                borderRadius: 10,
                padding: '0 10px',
                transform: `scale(${state === 'now' ? 0.9 + 0.1 * p : 1})`,
                whiteSpace: baseLen(c.text) > 13 ? 'normal' : 'nowrap',
              }}
            >
              {c.text}
              {state === 'now' &&
                [
                  [-9, -9],
                  [-9, 'r'],
                  ['b', -9],
                  ['b', 'r'],
                ].map(([y, x], k) => (
                  <span key={k} style={{position: 'absolute', width: 12, height: 12, background: '#fff', border: `3px solid ${C.ink}`, ...(y === 'b' ? {bottom: -9} : {top: y as number}), ...(x === 'r' ? {right: -9} : {left: x as number})}} />
                ))}
            </span>
          );
        })}
      </div>
    </div>
  );
};

type Walk = {dur: number; first: boolean; last: boolean};
const TalkingHost: React.FC<{s: Scene; prev?: Scene; audio: string; walk: Walk}> = ({s, prev, audio, walk}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  return <HostAt s={s} prev={prev} mouth={useMouth(audio, f, fps)} walk={walk} />;
};

// the host's mouth moves only for his own lines, not the asker's
const hostSpeaks = (s: Scene) => !!s.audio && (s as {voice?: string}).voice !== 'asker';
const Host: React.FC<{s: Scene; prev?: Scene; walk: Walk}> = ({s, prev, walk}) =>
  s.audio && hostSpeaks(s) ? <TalkingHost s={s} prev={prev} audio={s.audio} walk={walk} /> : <HostAt s={s} prev={prev} mouth={0} walk={walk} />;

const HostLook = React.createContext<Look>('lab');
const Acting = React.createContext(false);

// Which picture the host shows now and where he stands, from the scene's `acts` (or its pose).
const spriteOf = (pose: string): SpriteName => (POSE_SPRITE as Record<string, SpriteName>)[pose] ?? (pose in SPRITES ? (pose as SpriteName) : 'present');
type Act = {sprite: SpriteName; dx: number; dy: number; from: number};
const actsOf = (s: Scene, fps: number): Act[] => {
  const acts = (s as {acts?: {at?: number; cue?: number | string; pose: string; dx?: number; dy?: number}[]}).acts;
  if (!acts?.length) return [{sprite: spriteOf(poseOf(s)), dx: 0, dy: 0, from: 0}];
  let last = 0;
  return acts.map((a) => {
    let sec = a.at ?? 0;
    if (a.cue !== undefined && s.cues?.length) {
      const i = cueIndex(s.cues, a.cue, typeof a.cue === 'string' ? last : 0);
      if (i >= 0) {
        last = i;
        sec = s.cues[Math.min(i, s.cues.length - 1)].start;
      }
    }
    return {sprite: spriteOf(a.pose), dx: a.dx ?? 0, dy: a.dy ?? 0, from: Math.round(sec * fps)};
  });
};
const actNow = (s: Scene, prev: Scene | undefined, f: number, fps: number) => {
  const list = actsOf(s, fps);
  let i = 0;
  list.forEach((a, k) => {
    if (f >= a.from) i = k;
  });
  const cur = list[i];
  const before = i > 0 ? list[i - 1] : prev ? actsOf(prev, fps).slice(-1)[0] : undefined;
  return {sprite: cur.sprite, prev: before?.sprite, since: f - (i > 0 ? cur.from : 0), dx: cur.dx, dy: cur.dy, pdx: before?.dx ?? 0, pdy: before?.dy ?? 0};
};

const darkAt = (s: Scene) => {
  const d = (s as {dark?: number | string}).dark!;
  if (typeof d === 'number') return d;
  const i = s.cues?.length ? cueIndex(s.cues, d) : -1;
  return i >= 0 ? s.cues![i].start : 0;
};
// Lights out (blackout scenes): everything but a torch beam on the board goes dark.
const Dark: React.FC<{at: number}> = ({at}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const o = interpolate(f, [at * fps, at * fps + 4], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  if (o <= 0) return null;
  const flicker = f - at * fps < 10 ? (Math.floor(f / 2) % 2 ? 0.6 : 1) : 1;
  const bx = 540 + Math.sin(f / 20) * 60;
  return <AbsoluteFill style={{opacity: o * flicker, background: `radial-gradient(ellipse 380px 300px at ${bx}px 820px, rgba(5,10,25,0) 0%, rgba(5,10,25,0.15) 55%, rgba(5,10,25,0.86) 100%)`, pointerEvents: 'none'}} />;
};

// Channel banner along the bottom (owner, 16 Dec 2026): a ไฟแลบ strip with a lightning flash running across it.
// Sits between the host's feet and TikTok's caption area, clear of the button column on the right.
export const Banner: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const BW = 830;
  const period = 3.2 * fps;
  const q = (f % period) / (0.55 * fps); // bolt crosses in ~0.55 s, then rests
  const bolt = q <= 1 ? q : -1;
  const bx = -80 + (BW + 160) * Math.max(0, bolt);
  const glow = bolt >= 0 ? Math.sin(Math.PI * bolt) : 0;
  const zig = (x: number) => `M${x - 18},8 L${x + 10},36 L${x - 8},40 L${x + 20},74 L${x - 2},44 L${x + 14},40 Z`;
  return (
    <div style={{position: 'absolute', left: 62, top: 1566, width: BW, height: 84, borderRadius: 42, overflow: 'hidden', background: C.ink, border: `5px solid ${C.yellow}`, boxShadow: `0 0 ${18 + 30 * glow}px rgba(255,198,41,${0.35 + 0.5 * glow})`}}>
      <svg width={BW} height={84} style={{position: 'absolute', left: 0, top: -5}}>
        {/* faint zigzag pattern */}
        {Array.from({length: 18}).map((_, i) => (
          <path key={i} d={`M${i * 52 - ((f * 1.5) % 52)},70 l14,-22 l-8,0 l14,-24`} fill="none" stroke={C.yellow} strokeOpacity={0.12} strokeWidth={5} strokeLinecap="round" />
        ))}
        {bolt >= 0 && (
          <>
            <rect x={bx - 140} y={0} width={180} height={84} fill="url(#ban-sheen)" />
            <path d={zig(bx)} fill="#FFF7C2" stroke={C.yellow} strokeWidth={4} strokeLinejoin="round" />
          </>
        )}
        <defs>
          <linearGradient id="ban-sheen" x1="0" x2="1">
            <stop offset="0" stopColor="#FFC629" stopOpacity={0} />
            <stop offset="1" stopColor="#FFC629" stopOpacity={0.45} />
          </linearGradient>
        </defs>
      </svg>
      <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', padding: '0 12px', gap: 14}}>
        <div style={{transform: `rotate(${glow * 10}deg) scale(${1 + 0.12 * glow})`}}>
          <Logo size={62} />
        </div>
        <span style={{fontSize: 46, fontWeight: 700, whiteSpace: 'nowrap', color: C.yellow, textShadow: `0 0 ${12 * glow}px #FFF7C2`}}>ไฟแลบ</span>
        <span style={{fontSize: 29, fontWeight: 600, whiteSpace: 'nowrap', color: C.white, opacity: 0.92}}>ความรู้ไฟฟ้ารอบตัว</span>
        <span style={{marginLeft: 'auto', whiteSpace: 'nowrap', fontSize: 30, fontWeight: 700, color: C.ink, background: C.yellow, borderRadius: 30, padding: '4px 20px', transform: `scale(${1 + 0.06 * Math.max(0, Math.sin(f / 6))})`}}>กดติดตาม</span>
      </div>
    </div>
  );
};

const HostAt: React.FC<{s: Scene; prev?: Scene; mouth: number; walk: Walk}> = ({s, prev, mouth, walk}) => {
  const host = React.useContext(HostLook);
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const H = host === 'chibi' || host === 'young' || host === 'failab' || host === 'changfai' ? HOST_CHIBI : HOST;
  const acting = React.useContext(Acting);
  if (host === 'changfai')
    return <SpriteHost pose={poseOf(s)} from={prev ? poseOf(prev) : undefined} frame={f} mouth={mouth} speaking={hostSpeaks(s)} dur={walk.dur} walkIn={walk.first} walkOut={walk.last} left={H.x + 20} bottom={H.y + (H.w * 900) / 600 - 14} act={acting ? actNow(s, prev, f, fps) : undefined} alive={acting} />;
  return (
    <div style={{position: 'absolute', left: H.x, top: H.y, width: H.w, height: (H.w * 900) / 600}}>
      <Scientist look={host} pose={poseOf(s)} from={prev ? poseOf(prev) : 'idle'} frame={f} fps={fps} mouth={mouth} />
    </div>
  );
};

// Channel rule (owner, 13 Dec 2026): no selling while the channel grows to 1,000 followers. Product cards stay
// in clip.json for later but are not drawn; set to true when the owner says to start the basket.
const SHOP = false;
const ShopCtx = React.createContext(false);
// Product photos shown whole (owner, 20 Dec 2026: no cut-off product pictures): polaroid and basket card fit, not crop.
const WholeCtx = React.createContext(false);

// Shoppable product card (affiliate item): slides up over the board's lower right with a pulsing basket button.
const ProductIcon: React.FC<{icon: 'fan' | 'plug' | 'bulb' | 'meter'}> = ({icon}) => (
  <svg width={150} height={150} viewBox="0 0 150 150">
    <rect x={4} y={4} width={142} height={142} rx={24} fill="#EAF3FF" stroke={C.ink} strokeWidth={6} />
    {icon === 'fan' && (
      <g stroke={C.ink} strokeWidth={6} strokeLinejoin="round">
        <circle cx={75} cy={62} r={42} fill="#fff" />
        {[0, 120, 240].map((a) => (
          <path key={a} d="M75,62 Q98,30 82,24 Q66,30 75,62 Z" fill={C.yellow} transform={`rotate(${a} 75 62)`} />
        ))}
        <circle cx={75} cy={62} r={9} fill={C.ink} />
        <path d="M75,104 L75,124 M52,128 L98,128" fill="none" strokeLinecap="round" />
      </g>
    )}
    {icon === 'plug' && (
      <g stroke={C.ink} strokeWidth={6} strokeLinejoin="round">
        <rect x={44} y={48} width={62} height={56} rx={12} fill={C.yellow} />
        <path d="M60,48 L60,26 M90,48 L90,26 M75,104 Q75,130 100,130" fill="none" strokeLinecap="round" />
      </g>
    )}
    {icon === 'bulb' && (
      <g stroke={C.ink} strokeWidth={6} strokeLinejoin="round">
        <path d="M62,98 Q36,80 36,58 Q36,24 75,24 Q114,24 114,58 Q114,80 88,98 Z" fill={C.yellow} />
        <rect x={60} y={98} width={30} height={24} rx={6} fill="#9FB0C8" />
      </g>
    )}
    {icon === 'meter' && (
      <g stroke={C.ink} strokeWidth={6} strokeLinejoin="round">
        <rect x={42} y={22} width={66} height={108} rx={12} fill={C.yellow} />
        <rect x={52} y={34} width={46} height={26} rx={4} fill="#BFEBD3" />
        <circle cx={75} cy={92} r={18} fill={C.ink} />
      </g>
    )}
  </svg>
);

const ProductCard: React.FC<{p: NonNullable<Scene['product']>}> = ({p: prod}) => {
  const whole = React.useContext(WholeCtx);
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const at = prod.at * fps;
  if (f < at) return null;
  const p = pop(f, fps, at, 12);
  const pulse = 1 + 0.06 * Math.max(0, Math.sin((f - at) / 5));
  return (
    <div style={{position: 'absolute', right: 30, top: (prod as {pos?: string}).pos === 'top' ? BOARD.y - 190 : BOARD.y + BOARD.h - 165, zIndex: 5, width: 600, transform: `translateY(${(1 - p) * 300}px) rotate(${(1 - p) * 6 - 1.5}deg)`, opacity: Math.min(1, p * 1.5)}}>
      <Sfx name="pop" at={at} volume={0.4} />
      <div style={{display: 'flex', gap: 16, alignItems: 'center', background: '#fff', border: `7px solid ${C.ink}`, borderRadius: 26, padding: 10, boxShadow: `8px 8px 0 ${C.ink}`}}>
        {prod.image ? (
          <Img src={staticFile(prod.image)} style={{width: 104, height: 104, objectFit: whole ? 'contain' : 'cover', background: '#fff', borderRadius: 18, border: `5px solid ${C.ink}`}} />
        ) : (
          <div style={{width: 104, height: 104}}>
            <div style={{transform: 'scale(0.693)', transformOrigin: 'left top'}}>
              <ProductIcon icon={prod.icon} />
            </div>
          </div>
        )}
        <div style={{flex: 1}}>
          <div style={{display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap'}}>
            <span style={{fontSize: 38, fontWeight: 700, color: C.ink, lineHeight: 1.2}}>{prod.name}</span>
            {prod.note && <span style={{fontSize: 26, fontWeight: 600, color: '#5A6B85'}}>{prod.note}</span>}
          </div>
          <div style={{display: 'inline-flex', alignItems: 'center', gap: 10, marginTop: 6, fontSize: 32, fontWeight: 700, color: C.ink, background: C.yellow, border: `5px solid ${C.ink}`, borderRadius: 40, padding: '4px 20px', transform: `scale(${pulse})`, transformOrigin: 'left center'}}>
            <svg width={38} height={34} viewBox="0 0 38 34">
              <path d="M2,4 L8,4 L13,24 L31,24 L35,10 L10,10" fill="none" stroke={C.ink} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
              <circle cx={15} cy={30} r={3} fill={C.ink} />
              <circle cx={29} cy={30} r={3} fill={C.ink} />
            </svg>
            ดูในตะกร้า
          </div>
        </div>
      </div>
    </div>
  );
};

const ShopCard: React.FC<{s: Scene}> = ({s}) => {
  const shop = React.useContext(ShopCtx);
  return (SHOP || shop) && s.product ? <ProductCard p={s.product} /> : null;
};

// Real photo behind the scene, matching its situation. Darkened and softly blurred so the board, host and
// bubble stay the focus; fades in over the whip transition and drifts slowly so it never feels static.
const SceneBg: React.FC<{src: string; dur: number; first: boolean}> = ({src, dur, first}) => {
  const f = useCurrentFrame();
  // `first` is also true when the previous scene had the same photo, so a split scene never flickers
  const o = first ? 1 : interpolate(f, [0, 8], [0, 1], {extrapolateRight: 'clamp'});
  const z = 1.08 + 0.06 * (f / Math.max(1, dur));
  return (
    <AbsoluteFill style={{opacity: o, overflow: 'hidden'}}>
      <Img src={staticFile(src)} style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${z})`, filter: 'blur(3px) brightness(0.62) saturate(1.05)'}} />
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(23,39,68,0.55) 0%, rgba(23,39,68,0.15) 45%, rgba(23,39,68,0.6) 100%)'}} />
    </AbsoluteFill>
  );
};

// Real photo of the example or demonstration in the narration, as a polaroid where the lab bench was.
const PhotoCard: React.FC<{src: string; label?: string; still?: boolean}> = ({src, label, still}) => {
  const whole = React.useContext(WholeCtx);
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  // still: the previous scene showed the same photo, so it stays put instead of popping in again
  const p = still ? 1 : pop(f, fps, 10);
  return (
    <div style={{position: 'absolute', right: 34, top: 1300, width: 500, transform: `scale(${0.6 + 0.4 * p}) rotate(${3 - (1 - p) * 8}deg)`, opacity: Math.min(1, p * 1.4), background: '#fff', padding: '18px 18px 14px', borderRadius: 10, border: `6px solid ${C.ink}`, boxShadow: `10px 12px 0 rgba(10,18,36,0.55)`}}>
      {!still && <Sfx name="pop" at={10} volume={0.3} />}
      <Img src={staticFile(src)} style={{width: '100%', height: whole ? 400 : 320, objectFit: whole ? 'contain' : 'cover', background: '#fff', borderRadius: 4, display: 'block'}} />
      <div style={{fontSize: 34, fontWeight: 700, color: C.ink, textAlign: 'center', marginTop: 8, whiteSpace: 'nowrap', overflow: 'hidden'}}>{label ?? 'ภาพตัวอย่าง'}</div>
    </div>
  );
};

const SceneView: React.FC<{s: Scene; prev?: Scene; dur: number; first: boolean; last?: boolean}> = ({s, prev, dur, first, last = false}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const shake = s.type === 'counter' ? Math.max(0, 1 - Math.abs(f - 40) / 10) * Math.sin(f * 2.3) * 6 : 0;
  // Whip-pan between scenes: the board swings in from the right and out to the left, with speed lines and a
  // whoosh; the host stays put so the cut feels continuous. The first scene shows its hook on frame one.
  const enter = first ? 1 : spring({frame: f, fps, config: {damping: 15, mass: 0.55}});
  // the last scene holds its end card to the final frame (no swing-out, no speed lines)
  const exit = last ? 0 : interpolate(f, [dur - 7, dur], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const bx = (1 - enter) * 1150 - exit * exit * 1150;
  const brot = (1 - enter) * 5 - exit * 4;
  // slow push-in keeps a still board alive
  const push = 1 + 0.025 * Math.min(1, f / Math.max(1, dur));
  const streak = first ? 0 : Math.max(0, 1 - f / 9) + exit;
  return (
    <AbsoluteFill style={{transform: `translateX(${shake}px)`}}>
      {s.bg && <SceneBg src={s.bg.src} dur={dur} first={first || prev?.bg?.src === s.bg.src} />}
      {!first && <Sfx name="whoosh" at={0} volume={0.3} />}
      <Safe>
      <div
        style={{
          transform: `translateX(${bx}px) rotate(${brot}deg) scale(${push})`,
          transformOrigin: `${BOARD.x + BOARD.w / 2}px ${BOARD.y + BOARD.h / 2}px`,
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
      {streak > 0 && (
        <svg width={1080} height={1000} style={{position: 'absolute', left: 0, top: 200, opacity: Math.min(1, streak)}}>
          {[120, 260, 420, 560, 700, 840].map((y, i) => (
            <line key={y} x1={80 + i * 60} y1={y} x2={600 + i * 70} y2={y} stroke="#fff" strokeWidth={10} strokeLinecap="round" opacity={0.55} />
          ))}
        </svg>
      )}

      <div style={{position: 'absolute', left: BOARD.x - 26, top: BOARD.y - 34, transform: 'rotate(-8deg)', display: 'flex', alignItems: 'center', gap: 10, background: C.ink, borderRadius: 50, padding: '6px 24px 6px 8px', border: `5px solid ${C.yellow}`}}>
        <Logo size={64} />
        <span style={{fontSize: 40, fontWeight: 700, color: C.yellow}}>ไฟแลบ</span>
      </div>
      {(s as {stepTag?: string}).stepTag && (
        <div style={{position: 'absolute', right: 1080 - BOARD.x - BOARD.w - 20, top: BOARD.y - 34, transform: `rotate(3deg) scale(${Math.min(1, enter * 1.2)})`, transformOrigin: 'right center', background: C.yellow, border: `5px solid ${C.ink}`, borderRadius: 50, padding: '4px 26px', fontSize: 40, fontWeight: 700, color: C.ink, boxShadow: `5px 5px 0 ${C.ink}`, whiteSpace: 'nowrap'}}>
          {(s as {stepTag?: string}).stepTag}
        </div>
      )}
      {s.photo && <PhotoCard src={s.photo.src} label={s.photoLabel} still={prev?.photo?.src === s.photo.src} />}
      {(s as {dark?: number | string}).dark !== undefined && <Dark at={darkAt(s)} />}
      <Host s={s} prev={prev} walk={{dur, first, last}} />
      <Bubble text={s.narration.replace(/<[^>]+>/g, ' ')} dur={dur} cues={s.cues} />
      <ShopCard s={s} />
      </Safe>
    </AbsoluteFill>
  );
};

// Thin progress bar along the top with a notch per scene: viewers who can see how much is left stay longer.
const Progress: React.FC<{starts: number[]; total: number}> = ({starts, total}) => {
  const f = useCurrentFrame();
  const w = 940;
  return (
    <div style={{position: 'absolute', left: 70, top: 150, width: w, height: 16, background: 'rgba(255,255,255,0.15)', borderRadius: 8, overflow: 'hidden'}}>
      <div style={{width: `${(100 * f) / total}%`, height: '100%', background: C.yellow, borderRadius: 8}} />
      {starts.slice(1).map((s) => (
        <div key={s} style={{position: 'absolute', left: (w * s) / total - 2, top: 0, width: 4, height: 16, background: C.wall}} />
      ))}
    </div>
  );
};

// Chapter tabs (owner's reference reel, 19 Dec 2026): numbered tabs along the top instead of the plain bar, the
// current one filled yellow and filling up as its part plays, so the viewer sees where the clip is going.
const ChapterTabs: React.FC<{chapters: {label: string; scene: number}[]; starts: number[]; total: number}> = ({chapters, starts, total}) => {
  const f = useCurrentFrame();
  const w = 940;
  const gap = 10;
  const tw = (w - gap * (chapters.length - 1)) / chapters.length;
  return (
    <div style={{position: 'absolute', left: 70, top: 128, width: w, display: 'flex', gap}}>
      {chapters.map((c, i) => {
        const from = starts[c.scene] ?? 0;
        const to = i + 1 < chapters.length ? starts[chapters[i + 1].scene] ?? total : total;
        const p = Math.max(0, Math.min(1, (f - from) / Math.max(1, to - from)));
        const now = f >= from && f < to;
        const done = f >= to;
        return (
          <div key={i} style={{position: 'relative', width: tw, height: 52, borderRadius: 26, overflow: 'hidden', border: `4px solid ${now || done ? C.yellow : 'rgba(255,255,255,0.35)'}`, background: now ? C.yellow : 'rgba(14,24,44,0.75)'}}>
            <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: `${p * 100}%`, background: now ? 'rgba(255,255,255,0.5)' : 'rgba(255,198,41,0.35)'}} />
            <div style={{position: 'relative', textAlign: 'center', lineHeight: '44px', fontSize: 30, fontWeight: 700, color: now ? C.ink : done ? '#fff' : 'rgba(255,255,255,0.6)', whiteSpace: 'nowrap'}}>
              {String(i + 1).padStart(2, '0')} {c.label}
            </div>
          </div>
        );
      })}
    </div>
  );
};

// Open loop from the first second: a sticker promising what comes at the end, so the viewer stays for it.
const Teaser: React.FC<{text: string; dur: number}> = ({text, dur}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = pop(f, fps, 12, 10);
  const out = interpolate(f, [dur - 10, dur], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  // text width in em: long teasers shrink a little, then wrap onto two lines instead of running off screen
  const tw = [...text.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '')].reduce((w, ch) => w + (/[\u0E00-\u0E7F]/.test(ch) ? 0.72 : ch === ' ' ? 0.3 : 0.6), 0);
  return (
    <div style={{position: 'absolute', right: 34, top: 176, transform: `rotate(${4 + Math.sin(f / 9) * 1.5}deg) scale(${p * out})`, transformOrigin: 'right top'}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 12, background: C.yellow, border: `6px solid ${C.ink}`, borderRadius: 22, padding: '6px 22px', boxShadow: `6px 6px 0 ${C.ink}`}}>
        <svg width={40} height={44} viewBox="0 0 40 44">
          <path d="M24,2 L6,26 L18,26 L12,42 L34,16 L22,16 Z" fill={C.ink} />
        </svg>
        <span style={{fontSize: tw > 820 / 34 ? 34 : Math.min(40, Math.floor(820 / tw)), lineHeight: 1.2, fontWeight: 700, color: C.ink, whiteSpace: tw > 820 / 34 ? 'normal' : 'nowrap', maxWidth: 640, textWrap: 'balance'} as React.CSSProperties}>{text}</span>
      </div>
    </div>
  );
};

export const CartoonClip: React.FC<ClipSpec & {sceneFrames: (s: Scene) => number}> = ({sceneFrames, ...clip}) => {
  let from = 0;
  const starts: number[] = [];
  clip.scenes.reduce((a, s) => (starts.push(a), a + sceneFrames(s)), 0);
  const total = clip.scenes.reduce((a, s) => a + sceneFrames(s), 0);
  // with demo boards (their title sits where the sticker is) the sticker shows over the hook only
  const teaserDur = clip.scenes.length > 2 ? starts[clip.scenes[1].type === 'demo' ? 1 : 2] : total;
  return (
    <ClipCtx.Provider value={{teaser: clip.teaser, next: clip.next, karaoke: !!(clip as {karaoke?: boolean}).karaoke}}>
    <HostLook.Provider value={clip.host}>
    <Acting.Provider value={!!(clip as {acting?: boolean}).acting}>
    <ShopCtx.Provider value={!!(clip as {shop?: boolean}).shop}>
    <WholeCtx.Provider value={!!(clip as {wholePhotos?: boolean}).wholePhotos}>
    <AbsoluteFill style={{fontFamily: font, background: C.wall}}>
      <Lab />
      {clip.scenes.map((s, i) => {
        const dur = sceneFrames(s);
        const seq = (
          <Sequence key={i} from={from} durationInFrames={dur}>
            <SceneView s={s} prev={clip.scenes[i - 1]} dur={dur} first={i === 0} last={i === clip.scenes.length - 1} />
            {s.audio && <Audio src={staticFile(s.audio)} />}
          </Sequence>
        );
        from += dur;
        return seq;
      })}
      <Safe>
      {(clip as {chapters?: {label: string; scene: number}[]}).chapters?.length ? (
        <ChapterTabs chapters={(clip as {chapters: {label: string; scene: number}[]}).chapters} starts={starts} total={total} />
      ) : (
        <Progress starts={starts} total={total} />
      )}
      {clip.teaser && (
        <Sequence from={0} durationInFrames={teaserDur}>
          <Teaser text={clip.teaser} dur={teaserDur} />
        </Sequence>
      )}
      {clip.safetyNote && (
        <Sequence from={clip.teaser ? teaserDur : 0}>
        <div style={{position: 'absolute', top: 176, left: 300, right: 70, textAlign: 'right', fontSize: 28, color: '#9FB0C8'}}>งานไฟฟ้าควรให้ช่างผู้ชำนาญทำ</div>
        </Sequence>
      )}
      </Safe>
      {(clip as {banner?: boolean}).banner && <Banner />}
      {/* the cover holds the quiet lead-in before the first line, so it is the frame TikTok shows on the grid */}
      {clip.cover && (
        <Sequence from={0} durationInFrames={15}>
          <Cover c={clip.cover} />
        </Sequence>
      )}
    </AbsoluteFill>
    </WholeCtx.Provider>
    </ShopCtx.Provider>
    </Acting.Provider>
    </HostLook.Provider>
    </ClipCtx.Provider>
  );
};
