import React from 'react';

// The channel's host: a friendly cartoon scientist drawn entirely in SVG, so the channel owns it outright
// (no stock or AI licence to worry about) and he looks exactly the same in every scene and every clip.
// Brand colours from the FaiLab logo: navy #0E1726, electric yellow #FFC629.
// Drawn in a 600x900 box; feet at the bottom, face centred at (300, 290).

export const INK = '#0E1726';
const SKIN = '#F7CFA6';
const SKIN_SHADE = '#E8B489';
const HAIR = '#1F2A44';
const COAT = '#FBFCFE';
const COAT_SHADE = '#DCE3EE';
const YELLOW = '#FFC629';
const TROUSERS = '#2A3A5C';

export type Pose = 'idle' | 'talk' | 'point' | 'think' | 'shock' | 'idea' | 'wave' | 'thumbs';
type Hand = 'open' | 'point' | 'fist' | 'thumb' | 'up';
type ArmPose = {elbow: [number, number]; hand: [number, number]; type: Hand};

// Left = the character's right arm as drawn on the viewer's left.
const L_SHOULDER: [number, number] = [210, 500];
const R_SHOULDER: [number, number] = [390, 500];

const ARMS: Record<Pose, {l: ArmPose; r: ArmPose}> = {
  idle: {l: {elbow: [180, 615], hand: [196, 712], type: 'fist'}, r: {elbow: [420, 615], hand: [404, 712], type: 'fist'}},
  talk: {l: {elbow: [180, 615], hand: [196, 712], type: 'fist'}, r: {elbow: [478, 585], hand: [520, 470], type: 'open'}},
  point: {l: {elbow: [180, 615], hand: [196, 712], type: 'fist'}, r: {elbow: [478, 450], hand: [548, 345], type: 'point'}},
  think: {l: {elbow: [182, 610], hand: [262, 600], type: 'fist'}, r: {elbow: [430, 610], hand: [352, 470], type: 'fist'}},
  shock: {l: {elbow: [112, 520], hand: [128, 372], type: 'open'}, r: {elbow: [488, 520], hand: [472, 372], type: 'open'}},
  idea: {l: {elbow: [180, 615], hand: [196, 712], type: 'fist'}, r: {elbow: [480, 545], hand: [488, 405], type: 'up'}},
  wave: {l: {elbow: [180, 615], hand: [196, 712], type: 'fist'}, r: {elbow: [486, 470], hand: [520, 330], type: 'open'}},
  thumbs: {l: {elbow: [180, 615], hand: [196, 712], type: 'fist'}, r: {elbow: [470, 600], hand: [410, 545], type: 'thumb'}},
};

type Face = {brows: number; browUp: number; eyes: number; look: [number, number]};
const FACES: Record<Pose, Face> = {
  idle: {brows: 0, browUp: 0, eyes: 1, look: [0, 0]},
  talk: {brows: -4, browUp: 4, eyes: 1, look: [4, 0]},
  point: {brows: -6, browUp: 6, eyes: 1, look: [10, -8]},
  think: {brows: 10, browUp: 4, eyes: 0.9, look: [8, -12]},
  shock: {brows: -14, browUp: 22, eyes: 1.25, look: [0, 0]},
  idea: {brows: -10, browUp: 16, eyes: 1.1, look: [6, -10]},
  wave: {brows: -6, browUp: 8, eyes: 1, look: [0, 2]},
  thumbs: {brows: -6, browUp: 6, eyes: 1, look: [2, 0]},
};

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixP = (a: [number, number], b: [number, number], t: number): [number, number] => [mix(a[0], b[0], t), mix(a[1], b[1], t)];

const HandShape: React.FC<{x: number; y: number; type: Hand; angle: number; wave: number; color?: string}> = ({x, y, type, angle, wave, color = SKIN}) => {
  const SKIN_ = color;
  const stroke = {stroke: INK, strokeWidth: 8, strokeLinejoin: 'round' as const};
  const finger = (rot: number, len = 46, key?: string) => (
    <rect key={key} x={12} y={-13} width={len} height={26} rx={13} fill={SKIN_} {...stroke} transform={`rotate(${rot})`} />
  );
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle + wave})`}>
      {type === 'open' && [-54, -24, 6, 36].map((r, i) => finger(r, 50, `f${i}`))}
      {type === 'point' && finger(0, 66)}
      {type === 'up' && finger(-90 - angle, 64)}
      {type === 'thumb' && finger(-90 - angle, 56)}
      <circle r={37} fill={SKIN_} {...stroke} />
    </g>
  );
};

const Arm: React.FC<{shoulder: [number, number]; a: ArmPose; wave: number; sleeve?: string; width?: number; hand?: string}> = ({
  shoulder,
  a,
  wave,
  sleeve = COAT,
  width = 58,
  hand,
}) => {
  const d = `M${shoulder[0]},${shoulder[1]} L${a.elbow[0]},${a.elbow[1]} L${a.hand[0]},${a.hand[1]}`;
  const angle = (Math.atan2(a.hand[1] - a.elbow[1], a.hand[0] - a.elbow[0]) * 180) / Math.PI;
  return (
    <g>
      <path d={d} fill="none" stroke={INK} strokeWidth={width + 16} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={sleeve} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
      <HandShape x={a.hand[0]} y={a.hand[1]} type={a.type} angle={angle} wave={wave} color={hand} />
    </g>
  );
};

// Character designs that share one rig (poses, lip-flap, blink), so any of them drops into the clips.
export const LOOKS = ['lab', 'prof', 'girl', 'bot', 'bulb', 'flask'] as const;
export type Look = (typeof LOOKS)[number];

export const Scientist: React.FC<{
  look?: Look;
  pose: Pose;
  frame: number; // frames since the scene started
  fps: number;
  mouth: number; // 0 closed .. 1 wide open, from the voice level
  from?: Pose; // pose of the previous scene, to blend from
}> = ({look: design = 'lab', pose, frame, fps, mouth, from = 'idle'}) => {
  // Blend into the new pose over the first ~8 frames with a little overshoot.
  const t = Math.min(1, frame / 8);
  const ease = 1 - Math.pow(1 - t, 3) + Math.sin(t * Math.PI) * 0.08;
  const A0 = ARMS[from];
  const A1 = ARMS[pose];
  const talking = mouth > 0.05 ? 1 : 0;
  const gesture = pose === 'talk' ? Math.sin(frame / 5) * 14 * talking : 0;
  const arm = (a0: ArmPose, a1: ArmPose, dy = 0): ArmPose => ({
    elbow: mixP(a0.elbow, a1.elbow, ease),
    hand: mixP(a0.hand, [a1.hand[0], a1.hand[1] + dy], ease),
    type: t > 0.5 ? a1.type : a0.type,
  });
  const l = arm(A0.l, A1.l, pose === 'shock' ? Math.sin(frame * 1.7) * 6 * Math.max(0, 1 - frame / 20) : 0);
  const r = arm(A0.r, A1.r, gesture);
  const F0 = FACES[from];
  const F1 = FACES[pose];
  const brows = mix(F0.brows, F1.brows, ease);
  const browUp = mix(F0.browUp, F1.browUp, ease);
  const eyeScale = mix(F0.eyes, F1.eyes, ease);
  const look = mixP(F0.look, F1.look, ease);
  const waveRot = pose === 'wave' ? Math.sin(frame / 3.5) * 22 : 0;

  // Blink every ~3.3 s for 4 frames (not during the shock).
  const cycle = Math.round(fps * 3.3);
  const blink = pose !== 'shock' && frame % cycle >= cycle - 4 ? 0.12 : 1;

  // Breathing bob, a bounce on stressed syllables, and a little head tilt while talking.
  const bob = Math.sin(frame / 12) * 4 - mouth * 6;
  const tilt = Math.sin(frame / 17) * 2.5 * talking + (pose === 'think' ? -5 : 0);
  const shake = pose === 'shock' ? Math.sin(frame * 2.1) * 5 * Math.max(0, 1 - frame / 18) : 0;

  const m = Math.max(0, Math.min(1, mouth));
  const mouthEl =
    pose === 'shock' && m < 0.15 ? (
      <ellipse cx={300} cy={400} rx={20} ry={26} fill="#7A1F2B" stroke={INK} strokeWidth={8} />
    ) : m < 0.08 ? (
      <path d="M252,388 Q300,430 348,388" fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" />
    ) : (
      <g>
        <path
          d={`M250,385 Q300,${398 - m * 6} 350,385 Q${344 - m * 8},${414 + m * 54} 300,${418 + m * 58} Q${256 + m * 8},${414 + m * 54} 250,385 Z`}
          fill="#7A1F2B"
          stroke={INK}
          strokeWidth={8}
          strokeLinejoin="round"
        />
        <path d={`M262,390 Q300,${400 - m * 4} 338,390 L334,${398 + m * 6} Q300,${406 + m * 2} 266,${398 + m * 6} Z`} fill="#fff" />
        {m > 0.35 && <ellipse cx={300} cy={408 + m * 46} rx={24 * m + 6} ry={10 * m + 4} fill="#E86A78" />}
      </g>
    );

  const glow = 0.5 + 0.5 * m;
  const isBot = design === 'bot';
  const isFlask = design === 'flask';

  // Shared cartoon face (brows, eyes, cheeks, mouth) in head coordinates; each design adds its own extras.
  const face = (o: {brow?: string; browH?: number; lashes?: boolean; cheeks?: boolean}) => (
    <g>
      <rect x={206} y={222 - browUp} width={66} height={o.browH ?? 15} rx={(o.browH ?? 15) / 2} fill={o.brow ?? HAIR} stroke={o.brow && o.brow !== HAIR ? INK : 'none'} strokeWidth={4} transform={`rotate(${brows} 239 ${230 - browUp})`} />
      <rect x={328} y={222 - browUp} width={66} height={o.browH ?? 15} rx={(o.browH ?? 15) / 2} fill={o.brow ?? HAIR} stroke={o.brow && o.brow !== HAIR ? INK : 'none'} strokeWidth={4} transform={`rotate(${-brows} 361 ${230 - browUp})`} />
      {[240, 360].map((cx) => (
        <g key={cx} transform={`translate(${cx} 302) scale(${eyeScale} ${eyeScale * blink})`}>
          <ellipse rx={24} ry={28} fill="#fff" stroke={INK} strokeWidth={o.lashes ? 5 : 0} />
          <circle cx={look[0] * 0.8} cy={look[1] * 0.8} r={pose === 'shock' ? 9 : 13} fill={INK} />
          <circle cx={look[0] * 0.8 + 5} cy={look[1] * 0.8 - 6} r={4} fill="#fff" />
          {o.lashes && (
            <path d={cx < 300 ? 'M-22,-16 L-36,-26 M-14,-24 L-22,-38' : 'M22,-16 L36,-26 M14,-24 L22,-38'} stroke={INK} strokeWidth={5} strokeLinecap="round" />
          )}
        </g>
      ))}
      {o.cheeks !== false && (
        <>
          <ellipse cx={200} cy={368} rx={22} ry={13} fill="#F2899A" opacity={0.55} />
          <ellipse cx={400} cy={368} rx={22} ry={13} fill="#F2899A" opacity={0.55} />
        </>
      )}
      {mouthEl}
    </g>
  );
  const glasses = (r = 50) => (
    <g>
      <circle cx={240} cy={302} r={r} fill="rgba(180,220,255,0.18)" stroke={INK} strokeWidth={10} />
      <circle cx={360} cy={302} r={r} fill="rgba(180,220,255,0.18)" stroke={INK} strokeWidth={10} />
      <path d="M288,296 Q300,284 312,296" fill="none" stroke={INK} strokeWidth={9} />
      <path d={`M${240 - r - 1},292 L156,284 M${360 + r + 1},292 L444,284`} stroke={INK} strokeWidth={8} strokeLinecap="round" />
      <path d="M214,272 Q224,262 236,262" fill="none" stroke="#fff" strokeWidth={6} strokeLinecap="round" opacity={0.8} />
      <path d="M334,272 Q344,262 356,262" fill="none" stroke="#fff" strokeWidth={6} strokeLinecap="round" opacity={0.8} />
    </g>
  );
  const nose = <path d="M300,322 Q316,346 296,354" fill="none" stroke={INK} strokeWidth={7} strokeLinecap="round" />;
  const skinHead = (skin = SKIN, rx = 148) => (
    <>
      <circle cx={152} cy={305} r={30} fill={skin} stroke={INK} strokeWidth={8} />
      <circle cx={448} cy={305} r={30} fill={skin} stroke={INK} strokeWidth={8} />
      <ellipse cx={300} cy={300} rx={rx} ry={138} fill={skin} stroke={INK} strokeWidth={8} />
    </>
  );

  let head: React.ReactNode;
  switch (design) {
    case 'lab':
      head = (
        <>
          {skinHead()}
          <path
            d="M152,282 Q140,182 206,150 L188,100 L246,128 L258,64 L304,116 L334,58 L356,120 L414,86 L398,150 Q462,186 450,282 Q430,214 380,204 Q336,190 300,210 Q258,190 214,204 Q170,220 152,282 Z"
            fill={HAIR}
            stroke={INK}
            strokeWidth={8}
            strokeLinejoin="round"
          />
          <path d="M360,112 L330,164 L352,164 L336,210 L384,148 L360,148 L378,112 Z" fill={YELLOW} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
          {face({})}
          {glasses()}
          {nose}
        </>
      );
      break;
    case 'prof': {
      const W = '#F1F3F7';
      const puff = (cx: number, cy: number, r: number) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill={W} stroke={INK} strokeWidth={7} />;
      head = (
        <>
          {[puff(150, 215, 46), puff(122, 280, 44), puff(140, 345, 36), puff(450, 215, 46), puff(478, 280, 44), puff(460, 345, 36), puff(196, 168, 34), puff(404, 168, 34)]}
          {skinHead('#F3C9A2', 150)}
          <path d="M240,180 Q300,150 360,180" fill="none" stroke="#fff" strokeWidth={10} strokeLinecap="round" opacity={0.7} />
          {puff(286, 160, 22)}
          {puff(316, 150, 17)}
          {face({brow: '#E5E8EE', browH: 24})}
          {glasses(44)}
          <ellipse cx={300} cy={345} rx={24} ry={20} fill="#EDB58F" stroke={INK} strokeWidth={7} />
          <path d="M300,364 Q258,350 226,376 Q256,398 300,380 Q344,398 374,376 Q342,350 300,364 Z" fill={W} stroke={INK} strokeWidth={7} strokeLinejoin="round" />
        </>
      );
      break;
    }
    case 'girl':
      head = (
        <>
          <path d="M140,300 Q126,128 300,126 Q474,128 460,300 L474,452 Q430,474 404,430 L196,430 Q170,474 126,452 Z" fill={HAIR} stroke={INK} strokeWidth={8} strokeLinejoin="round" />
          {skinHead('#F9D3B0', 140)}
          <path d="M158,282 Q160,156 300,150 Q440,156 442,282 Q404,214 344,222 Q322,196 300,226 Q262,198 228,228 Q188,222 158,282 Z" fill={HAIR} stroke={INK} strokeWidth={8} strokeLinejoin="round" />
          {/* safety goggles pushed up */}
          <path d="M150,196 Q300,120 450,196" fill="none" stroke={INK} strokeWidth={16} />
          <rect x={206} y={142} width={84} height={58} rx={26} fill="#7FD3FF" stroke={INK} strokeWidth={8} />
          <rect x={310} y={142} width={84} height={58} rx={26} fill="#7FD3FF" stroke={INK} strokeWidth={8} />
          <path d="M222,160 Q236,152 250,154 M326,160 Q340,152 354,154" stroke="#fff" strokeWidth={6} strokeLinecap="round" fill="none" />
          <path d="M428,214 L408,248 L424,248 L412,280 L446,236 L428,236 L440,214 Z" fill={YELLOW} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
          {face({browH: 11, lashes: true})}
          <path d="M300,330 Q308,344 296,350" fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" />
        </>
      );
      break;
    case 'bot': {
      const CY = '#5CF2FF';
      const em = Math.max(0.12, eyeScale * blink);
      const botMouth =
        m < 0.08 ? (
          pose === 'shock' ? <ellipse cx={300} cy={372} rx={16} ry={20} fill="none" stroke={CY} strokeWidth={8} /> : <path d="M262,366 Q300,392 338,366" fill="none" stroke={CY} strokeWidth={9} strokeLinecap="round" />
        ) : (
          <rect x={300 - 40 - m * 10} y={366 - m * 18} width={80 + m * 20} height={10 + m * 36} rx={10} fill="none" stroke={CY} strokeWidth={8} />
        );
      head = (
        <>
          <line x1={300} y1={162} x2={300} y2={96} stroke={INK} strokeWidth={10} />
          <path d="M306,40 L282,82 L298,82 L288,118 L322,72 L306,72 L318,40 Z" fill={YELLOW} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
          <circle cx={150} cy={300} r={26} fill={YELLOW} stroke={INK} strokeWidth={8} />
          <circle cx={450} cy={300} r={26} fill={YELLOW} stroke={INK} strokeWidth={8} />
          <rect x={160} y={160} width={280} height={270} rx={64} fill="#C9D4E5" stroke={INK} strokeWidth={8} />
          <rect x={190} y={200} width={220} height={206} rx={40} fill={INK} />
          <rect x={196} y={204} width={70} height={12} rx={6} fill="#fff" opacity={0.15} />
          {[250, 350].map((cx) => (
            <rect key={cx} x={cx - 20 + look[0] * 0.5} y={280 - 28 * em + look[1] * 0.5} width={40} height={56 * em} rx={18} fill={CY} />
          ))}
          <rect x={222} y={238 - browUp * 0.6} width={50} height={9} rx={4} fill={CY} transform={`rotate(${brows} 247 ${242 - browUp * 0.6})`} />
          <rect x={328} y={238 - browUp * 0.6} width={50} height={9} rx={4} fill={CY} transform={`rotate(${-brows} 353 ${242 - browUp * 0.6})`} />
          {botMouth}
        </>
      );
      break;
    }
    case 'bulb':
      head = (
        <>
          <circle cx={300} cy={282} r={186} fill={YELLOW} opacity={0.18 + 0.12 * glow} />
          <rect x={238} y={400} width={124} height={26} rx={10} fill="#9FB0C8" stroke={INK} strokeWidth={7} />
          <rect x={244} y={424} width={112} height={24} rx={10} fill="#9FB0C8" stroke={INK} strokeWidth={7} />
          <rect x={252} y={446} width={96} height={24} rx={10} fill="#9FB0C8" stroke={INK} strokeWidth={7} />
          <path d="M240,404 Q150,340 150,262 Q150,120 300,120 Q450,120 450,262 Q450,340 360,404 Z" fill="#FFE27A" stroke={INK} strokeWidth={8} strokeLinejoin="round" />
          <path d="M196,214 Q212,160 262,146" fill="none" stroke="#fff" strokeWidth={12} strokeLinecap="round" opacity={0.85} />
          <path d="M276,132 q8,-22 16,0 t16,0 t16,0" fill="none" stroke="#E0A800" strokeWidth={6} strokeLinecap="round" />
          {face({cheeks: true})}
        </>
      );
      break;
    case 'flask':
      head = (
        <g transform="translate(300 430) scale(0.86) translate(-300 -320)">
          {face({})}
        </g>
      );
      break;
  }

  const coat = (
    <>
      <path d="M196,472 Q300,452 404,472 L446,768 Q300,796 154,768 Z" fill={COAT} stroke={INK} strokeWidth={8} strokeLinejoin="round" />
      <path d="M300,560 L300,782" stroke={COAT_SHADE} strokeWidth={6} />
      <path d="M256,470 L300,566 L344,470 Z" fill={isBot ? '#C9D4E5' : YELLOW} stroke={INK} strokeWidth={7} strokeLinejoin="round" />
      <path d="M306,488 L290,516 L301,516 L294,540 L313,508 L302,508 L311,488 Z" fill={INK} />
      <path d="M256,470 L282,612 M344,470 L318,612" stroke={INK} strokeWidth={7} fill="none" strokeLinecap="round" />
      <circle cx={300} cy={630} r={7} fill={INK} />
      <circle cx={300} cy={690} r={7} fill={INK} />
      <rect x={350} y={590} width={58} height={62} rx={8} fill={COAT} stroke={INK} strokeWidth={6} />
      <rect x={362} y={568} width={11} height={36} rx={5} fill={YELLOW} stroke={INK} strokeWidth={4} />
      <rect x={382} y={574} width={11} height={30} rx={5} fill="#4FC3F7" stroke={INK} strokeWidth={4} />
      {design === 'prof' && (
        <g transform="translate(300 476)">
          <path d="M0,0 L-40,-22 L-40,22 Z M0,0 L40,-22 L40,22 Z" fill={INK} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
          <circle r={12} fill={YELLOW} stroke={INK} strokeWidth={5} />
        </g>
      )}
      {design !== 'bulb' && <rect x={274} y={420} width={52} height={56} fill={isBot ? '#9FB0C8' : design === 'girl' ? '#EBBE97' : SKIN_SHADE} stroke={INK} strokeWidth={7} />}
    </>
  );

  // The flask mascot: the logo's flask is the whole body, its yellow liquid sloshes as he talks.
  const slosh = Math.sin(frame / 6) * 10 + m * 12;
  const flaskBody = (
    <>
      <rect x={196} y={150} width={208} height={44} rx={22} fill={INK} />
      <path d="M222,186 L222,290 L118,690 Q100,770 190,770 L410,770 Q500,770 482,690 L378,290 L378,186 Z" fill="#EAF3FF" stroke={INK} strokeWidth={10} strokeLinejoin="round" />
      <path d={`M152,${570 - slosh} Q226,${550 + slosh} 300,${570 - slosh} T448,${570 - slosh} L476,690 Q492,762 410,762 L190,762 Q108,762 124,690 Z`} fill={YELLOW} />
      <path d="M318,580 L272,668 L304,668 L290,736 L344,642 L310,642 L332,580 Z" fill={INK} />
      {[0, 1, 2].map((b) => {
        const p = (frame / 45 + b / 3) % 1;
        return <circle key={b} cx={250 + b * 50 + Math.sin(p * 8) * 6} cy={600 - p * 60} r={8 + b * 2} fill="none" stroke="#9FB0C8" strokeWidth={4} opacity={1 - p} />;
      })}
      <path d="M244,206 L244,300" stroke="#fff" strokeWidth={10} strokeLinecap="round" opacity={0.8} />
    </>
  );

  const sleeve = isFlask ? INK : COAT;
  const armW = isFlask ? 26 : 58;
  const hand = isBot ? '#C9D4E5' : isFlask || design === 'bulb' ? '#FFFFFF' : design === 'prof' ? '#F3C9A2' : design === 'girl' ? '#F9D3B0' : undefined;

  return (
    <svg viewBox="0 0 600 900" width="100%" height="100%" style={{overflow: 'visible'}}>
      <g transform={`translate(${shake} ${bob})`}>
        {pose === 'idea' && (
          <g transform={`translate(470 70) scale(${Math.min(1, frame / 6)})`} opacity={Math.min(1, frame / 6)}>
            <circle r={70} fill={YELLOW} opacity={0.25 + 0.1 * Math.sin(frame / 3)} />
            <circle r={42} fill={YELLOW} stroke={INK} strokeWidth={8} />
            <rect x={-20} y={36} width={40} height={30} rx={6} fill="#9FB0C8" stroke={INK} strokeWidth={8} />
            <path d="M-12,-6 L0,10 L12,-6" fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" />
            {[0, 60, 120, 180, 240, 300].map((a) => (
              <line key={a} x1={0} y1={-58} x2={0} y2={-80} stroke={YELLOW} strokeWidth={9} strokeLinecap="round" transform={`rotate(${a})`} />
            ))}
          </g>
        )}
        <rect x={218} y={735} width={68} height={130} rx={14} fill={isFlask ? INK : TROUSERS} stroke={INK} strokeWidth={8} />
        <rect x={314} y={735} width={68} height={130} rx={14} fill={isFlask ? INK : TROUSERS} stroke={INK} strokeWidth={8} />
        <ellipse cx={244} cy={872} rx={54} ry={24} fill={isFlask ? YELLOW : INK} stroke={INK} strokeWidth={isFlask ? 7 : 0} />
        <ellipse cx={356} cy={872} rx={54} ry={24} fill={isFlask ? YELLOW : INK} stroke={INK} strokeWidth={isFlask ? 7 : 0} />
        {isFlask ? flaskBody : coat}
        <g transform={`rotate(${tilt} 300 ${isFlask ? 700 : 420})`}>{head}</g>
        <Arm shoulder={L_SHOULDER} a={l} wave={0} sleeve={sleeve} width={armW} hand={hand} />
        <Arm shoulder={R_SHOULDER} a={r} wave={waveRot} sleeve={sleeve} width={armW} hand={hand} />
        {pose === 'shock' && frame < 30 && (
          <g stroke={YELLOW} strokeWidth={10} strokeLinecap="round" opacity={1 - frame / 30}>
            <line x1={90} y1={180} x2={50} y2={150} />
            <line x1={80} y1={240} x2={30} y2={236} />
            <line x1={510} y1={180} x2={550} y2={150} />
            <line x1={520} y1={240} x2={570} y2={236} />
          </g>
        )}
      </g>
    </svg>
  );
};
