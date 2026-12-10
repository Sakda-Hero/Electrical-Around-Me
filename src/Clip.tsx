import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {loadFont} from '@remotion/fonts';
import {ClipSpec, FPS, Scene, estimateSeconds} from './schema';
import {CartoonClip} from './cartoon/CartoonClip';

// Fonts are bundled in public/fonts so rendering works offline and looks the same everywhere.
const fontFamily = 'Prompt';
for (const w of ['400', '600', '800']) {
  for (const sub of ['thai', 'latin']) {
    loadFont({family: fontFamily, url: staticFile(`fonts/prompt-${sub}-${w}-normal.woff2`), weight: w});
  }
}

export const theme = {
  bg: '#0E1726',
  panel: '#17233A',
  ink: '#F5F7FA',
  quiet: '#9FB0C8',
  accent: '#FFC629', // electric yellow
  good: '#3DDC97',
  bad: '#FF5C5C',
};

// Content stays inside this box so platform buttons and captions never cover it (1080x1920).
const SAFE = {top: 260, bottom: 1180, left: 70, right: 160};

const pop = (frame: number, fps: number, delay = 0) =>
  spring({frame: frame - delay, fps, config: {damping: 14, mass: 0.6}});

const Hook: React.FC<{s: Extract<Scene, {type: 'hook'}>}> = ({s}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  return (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', padding: 80}}>
      <div style={{transform: `scale(${0.6 + 0.4 * pop(f, fps)})`, textAlign: 'center'}}>
        <div style={{fontSize: 190, fontWeight: 800, color: theme.accent, lineHeight: 1.1}}>{s.big}</div>
        {s.sub && <div style={{fontSize: 70, fontWeight: 600, color: theme.ink, marginTop: 30}}>{s.sub}</div>}
      </div>
    </AbsoluteFill>
  );
};

const Media: React.FC<{s: Extract<Scene, {type: 'media'}>; dur: number}> = ({s, dur}) => {
  const f = useCurrentFrame();
  const zoom = interpolate(f, [0, dur], [1, 1.12]); // slow Ken Burns so stills feel alive
  return (
    <AbsoluteFill>
      {s.src ? (
        <Img src={staticFile(s.src)} style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${zoom})`}} />
      ) : (
        <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', padding: 120}}>
          <div style={{border: `6px dashed ${s.real ? theme.accent : theme.quiet}`, borderRadius: 40, padding: 60, textAlign: 'center'}}>
            <div style={{fontSize: 54, fontWeight: 800, color: s.real ? theme.accent : theme.quiet}}>
              {s.real ? 'ต้องใช้ภาพจริงของคุณ' : 'ภาพประกอบ (สต็อก/AI)'}
            </div>
            <div style={{fontSize: 46, color: theme.ink, marginTop: 30}}>{s.need}</div>
          </div>
        </AbsoluteFill>
      )}
      {s.caption && (
        <div style={{position: 'absolute', top: SAFE.top, left: SAFE.left, right: SAFE.right, textAlign: 'center'}}>
          <span style={{background: theme.accent, color: theme.bg, fontSize: 58, fontWeight: 800, padding: '10px 28px', borderRadius: 16}}>
            {s.caption}
          </span>
        </div>
      )}
    </AbsoluteFill>
  );
};

const Counter: React.FC<{s: Extract<Scene, {type: 'counter'}>; dur: number}> = ({s, dur}) => {
  const f = useCurrentFrame();
  const v = interpolate(f, [0, Math.min(dur * 0.6, 45)], [0, s.to], {extrapolateRight: 'clamp'});
  const text = v.toLocaleString('en-US', {minimumFractionDigits: s.decimals, maximumFractionDigits: s.decimals});
  return (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', textAlign: 'center', padding: 80}}>
      <div style={{fontSize: 64, color: theme.quiet, fontWeight: 600}}>{s.label}</div>
      <div style={{fontSize: 200, color: theme.accent, fontWeight: 800}}>
        {s.prefix}
        {text}
        {s.suffix}
      </div>
    </AbsoluteFill>
  );
};

const Calc: React.FC<{s: Extract<Scene, {type: 'calc'}>; dur: number}> = ({s, dur}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const step = (dur * 0.7) / s.lines.length;
  return (
    <AbsoluteFill style={{justifyContent: 'center', padding: `0 ${SAFE.right}px 0 ${SAFE.left + 30}px`}}>
      {s.lines.map((l, i) => {
        const p = pop(f, fps, i * step);
        const last = i === s.lines.length - 1;
        return (
          <div key={i} style={{opacity: p, transform: `translateX(${(1 - p) * 60}px)`, fontSize: last ? 80 : 60, lineHeight: 1.3, fontWeight: last ? 800 : 600, color: last ? theme.accent : theme.ink, margin: '20px 0'}}>
            {l}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const Myth: React.FC<{s: Extract<Scene, {type: 'myth'}>; dur: number}> = ({s, dur}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const showFact = pop(f, fps, dur * 0.35);
  const card = (label: string, text: string, color: string, o: number) => (
    <div style={{opacity: o, background: theme.panel, border: `5px solid ${color}`, borderRadius: 28, padding: '40px 48px', margin: '24px 0'}}>
      <div style={{fontSize: 56, fontWeight: 800, color}}>{label}</div>
      <div style={{fontSize: 60, color: theme.ink, marginTop: 12, lineHeight: 1.35}}>{text}</div>
    </div>
  );
  return (
    <AbsoluteFill style={{justifyContent: 'center', padding: `0 ${SAFE.right}px 0 ${SAFE.left}px`}}>
      {card('ความเชื่อ ✗', s.myth, theme.bad, 1)}
      {card('ความจริง ✓', s.fact, theme.good, showFact)}
    </AbsoluteFill>
  );
};

const List: React.FC<{s: Extract<Scene, {type: 'list'}>; dur: number}> = ({s, dur}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const step = (dur * 0.75) / s.items.length;
  return (
    <AbsoluteFill style={{justifyContent: 'center', padding: `0 ${SAFE.right}px 0 ${SAFE.left}px`}}>
      <div style={{fontSize: 72, fontWeight: 800, color: theme.accent, marginBottom: 30}}>{s.title}</div>
      {s.items.map((it, i) => (
        <div key={i} style={{opacity: pop(f, fps, i * step), fontSize: 62, color: theme.ink, margin: '18px 0', display: 'flex', gap: 24}}>
          <span style={{color: theme.accent, fontWeight: 800}}>{i + 1}</span>
          <span>{it}</span>
        </div>
      ))}
    </AbsoluteFill>
  );
};

const End: React.FC<{s: Extract<Scene, {type: 'end'}>}> = ({s}) => (
  <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', textAlign: 'center', padding: `0 ${SAFE.right}px 0 ${SAFE.left}px`}}>
    <div style={{fontSize: 60, color: theme.quiet}}>คอมเมนต์บอกหน่อย</div>
    <div style={{fontSize: 84, fontWeight: 800, color: theme.ink, marginTop: 24, lineHeight: 1.3}}>{s.question}</div>
  </AbsoluteFill>
);

// Reaction face: a round photo that springs in with a little overshoot and tilt, wobbles while on screen,
// and carries a badge (?, !, ...) so the emotion reads even at thumbnail size. Sits low on the left,
// above the subtitles and clear of the platform buttons on the right.
const REACTION_ROOM = 240;
const BADGE = {puzzled: '?', shocked: '!', idea: '!', ok: '✓', pointing: '?'} as const;
const BADGE_COLOR = {puzzled: theme.accent, shocked: theme.bad, idea: theme.accent, ok: theme.good, pointing: theme.accent} as const;

const Reaction: React.FC<{r: NonNullable<Scene['reaction']>; dur: number}> = ({r, dur}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const start = Math.round(r.at * fps);
  const inP = spring({frame: f - start, fps, config: {damping: 9, mass: 0.5, stiffness: 180}});
  const outP = interpolate(f, [dur - 8, dur], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  if (f < start) return null;
  const scale = inP * (1 - outP);
  const dir = r.side === 'left' ? -1 : 1;
  // Shocked faces shake briefly; the others sway gently.
  const t = f - start;
  const wobble =
    r.mood === 'shocked'
      ? Math.sin(t * 1.6) * 6 * Math.max(0, 1 - t / 18)
      : Math.sin(t / 9) * 3;
  const rot = dir * (1 - inP) * 25 + wobble;
  const size = 280;
  const badgeP = spring({frame: f - start - 6, fps, config: {damping: 8, mass: 0.4}});
  return (
    <div
      style={{
        position: 'absolute',
        top: SAFE.bottom - size - 20,
        [r.side]: SAFE.left - 30,
        width: size,
        height: size,
        transform: `translateX(${dir * (1 - inP) * 220}px) scale(${scale}) rotate(${rot}deg)`,
        transformOrigin: 'bottom center',
      }}
    >
      <div style={{width: size, height: size, borderRadius: '50%', overflow: 'hidden', border: `10px solid ${theme.accent}`, boxShadow: '0 18px 40px rgba(0,0,0,0.55)', background: theme.panel}}>
        <Img src={staticFile(r.src)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
      </div>
      <div
        style={{
          position: 'absolute',
          top: -18,
          [r.side === 'left' ? 'right' : 'left']: -18,
          width: 96,
          height: 96,
          borderRadius: '50%',
          background: BADGE_COLOR[r.mood],
          color: theme.bg,
          fontSize: 70,
          fontWeight: 800,
          lineHeight: '96px',
          textAlign: 'center',
          transform: `scale(${badgeP}) rotate(${dir * -12}deg)`,
          boxShadow: '0 8px 20px rgba(0,0,0,0.45)',
        }}
      >
        {BADGE[r.mood]}
      </div>
    </div>
  );
};

// Split Thai narration into short subtitle chunks at spaces (Thai separates phrases with spaces).
export const chunkSubtitle = (text: string, max = 24): string[] => {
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

const Subtitles: React.FC<{text: string; dur: number}> = ({text, dur}) => {
  const f = useCurrentFrame();
  const chunks = chunkSubtitle(text);
  const total = chunks.reduce((a, c) => a + c.length, 0);
  let acc = 0;
  let current = chunks[0] ?? '';
  for (const c of chunks) {
    const start = (acc / total) * dur;
    if (f >= start) current = c;
    acc += c.length;
  }
  return (
    <div style={{position: 'absolute', top: SAFE.bottom + 40, left: SAFE.left, right: SAFE.right, textAlign: 'center'}}>
      <span style={{fontSize: 60, fontWeight: 600, color: theme.ink, background: 'rgba(0,0,0,0.65)', padding: '12px 26px', borderRadius: 14, lineHeight: 1.6, boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone'}}>
        {current}
      </span>
    </div>
  );
};

const SceneView: React.FC<{s: Scene; dur: number}> = ({s, dur}) => {
  switch (s.type) {
    case 'hook':
      return <Hook s={s} />;
    case 'media':
      return <Media s={s} dur={dur} />;
    case 'counter':
      return <Counter s={s} dur={dur} />;
    case 'calc':
      return <Calc s={s} dur={dur} />;
    case 'myth':
      return <Myth s={s} dur={dur} />;
    case 'list':
      return <List s={s} dur={dur} />;
    case 'end':
      return <End s={s} />;
  }
};

export const sceneFrames = (s: Scene) => Math.round(estimateSeconds(s) * FPS);

export const Clip: React.FC<ClipSpec> = (clip) => {
  if (clip.template === 'cartoon') return <CartoonClip {...clip} sceneFrames={sceneFrames} />;
  let from = 0;
  return (
    <AbsoluteFill style={{background: theme.bg, fontFamily}}>
      {clip.scenes.map((s, i) => {
        const dur = sceneFrames(s);
        const seq = (
          <Sequence key={i} from={from} durationInFrames={dur}>
            {s.type === 'media' ? (
              <SceneView s={s} dur={dur} />
            ) : (
              // Graphic scenes are centred inside the safe box, above the subtitle line.
              // With a reaction face the box ends higher, so the face sits below the text instead of on it.
              <div style={{position: 'absolute', top: SAFE.top, height: SAFE.bottom - SAFE.top - (s.reaction ? REACTION_ROOM : 0), left: 0, right: 0}}>
                <SceneView s={s} dur={dur} />
              </div>
            )}
            {s.reaction && <Reaction r={s.reaction} dur={dur} />}
            <Subtitles text={s.narration.replace(/<[^>]+>/g, ' ')} dur={dur} />
            {s.audio && <Audio src={staticFile(s.audio)} />}
          </Sequence>
        );
        from += dur;
        return seq;
      })}
      {clip.safetyNote && (
        <div style={{position: 'absolute', top: 190, left: SAFE.left, right: SAFE.right, textAlign: 'center', fontSize: 34, color: theme.quiet}}>
          งานไฟฟ้าควรให้ช่างผู้ชำนาญทำ
        </div>
      )}
    </AbsoluteFill>
  );
};
