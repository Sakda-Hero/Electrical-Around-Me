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

export const POSES = [
  'idle', 'talk', 'present', 'point', 'think', 'idea', 'shock', 'scared', 'happy', 'proud', 'thumbs',
  'wave', 'warn', 'confused', 'shrug', 'sad', 'angry', 'laugh', 'worried', 'holdBulb', 'holdPlug', 'chart',
  'curious', 'surprised', 'pointUp', 'presentSide', 'holdMeter', 'facepalm', 'screwdriver', 'pliers',
  // work scenes drawn only for the 'changfai' picture character; the drawn hosts use RIG_ALIAS
  'ladder', 'fixLight', 'cutWire', 'fixLamp', 'panel', 'panelCheck', 'panelFix', 'socket', 'carryLadder', 'toolbox', 'cables',
] as const;
export type Pose = (typeof POSES)[number];
// closest drawn pose for the work-scene poses
type WorkPose = 'ladder' | 'fixLight' | 'cutWire' | 'fixLamp' | 'panel' | 'panelCheck' | 'panelFix' | 'socket' | 'carryLadder' | 'toolbox' | 'cables';
type RigPose = Exclude<Pose, WorkPose>;
const RIG_ALIAS: Record<WorkPose, RigPose> = {
  ladder: 'pointUp', fixLight: 'holdBulb', cutWire: 'pliers', fixLamp: 'holdBulb', panel: 'holdMeter', panelCheck: 'holdMeter',
  panelFix: 'screwdriver', socket: 'screwdriver', carryLadder: 'thumbs', toolbox: 'wave', cables: 'holdPlug',
};
type Hand = 'open' | 'point' | 'fist' | 'thumb' | 'up';
type ArmPose = {elbow: [number, number]; hand: [number, number]; type: Hand};

// Left = the character's right arm as drawn on the viewer's left.
const L_SHOULDER: [number, number] = [210, 500];
const R_SHOULDER: [number, number] = [390, 500];

const ARMS: Record<RigPose, {l: ArmPose; r: ArmPose}> = {
  idle: {l: {elbow: [180, 615], hand: [196, 712], type: 'fist'}, r: {elbow: [420, 615], hand: [404, 712], type: 'fist'}},
  talk: {l: {elbow: [180, 615], hand: [196, 712], type: 'fist'}, r: {elbow: [478, 585], hand: [520, 470], type: 'open'}},
  point: {l: {elbow: [180, 615], hand: [196, 712], type: 'fist'}, r: {elbow: [478, 450], hand: [548, 345], type: 'point'}},
  think: {l: {elbow: [182, 610], hand: [262, 600], type: 'fist'}, r: {elbow: [430, 610], hand: [352, 470], type: 'fist'}},
  shock: {l: {elbow: [112, 520], hand: [128, 372], type: 'open'}, r: {elbow: [488, 520], hand: [472, 372], type: 'open'}},
  idea: {l: {elbow: [180, 615], hand: [196, 712], type: 'fist'}, r: {elbow: [480, 545], hand: [488, 405], type: 'up'}},
  wave: {l: {elbow: [180, 615], hand: [196, 712], type: 'fist'}, r: {elbow: [486, 470], hand: [520, 330], type: 'open'}},
  thumbs: {l: {elbow: [180, 615], hand: [196, 712], type: 'fist'}, r: {elbow: [470, 600], hand: [410, 545], type: 'thumb'}},
  present: {l: {elbow: [120, 590], hand: [70, 490], type: 'open'}, r: {elbow: [480, 590], hand: [530, 490], type: 'open'}},
  scared: {l: {elbow: [176, 600], hand: [262, 470], type: 'fist'}, r: {elbow: [424, 600], hand: [338, 470], type: 'fist'}},
  happy: {l: {elbow: [118, 440], hand: [120, 300], type: 'fist'}, r: {elbow: [482, 440], hand: [480, 300], type: 'fist'}},
  proud: {l: {elbow: [112, 610], hand: [190, 690], type: 'fist'}, r: {elbow: [488, 610], hand: [410, 690], type: 'fist'}},
  warn: {l: {elbow: [112, 610], hand: [190, 690], type: 'fist'}, r: {elbow: [490, 500], hand: [500, 360], type: 'up'}},
  confused: {l: {elbow: [180, 615], hand: [196, 712], type: 'fist'}, r: {elbow: [520, 380], hand: [452, 210], type: 'open'}},
  shrug: {l: {elbow: [132, 600], hand: [96, 520], type: 'open'}, r: {elbow: [468, 600], hand: [504, 520], type: 'open'}},
  sad: {l: {elbow: [196, 630], hand: [220, 730], type: 'fist'}, r: {elbow: [404, 630], hand: [380, 730], type: 'fist'}},
  angry: {l: {elbow: [140, 600], hand: [170, 520], type: 'fist'}, r: {elbow: [460, 600], hand: [430, 520], type: 'fist'}},
  laugh: {l: {elbow: [170, 620], hand: [250, 640], type: 'fist'}, r: {elbow: [470, 520], hand: [500, 390], type: 'open'}},
  worried: {l: {elbow: [170, 620], hand: [276, 580], type: 'fist'}, r: {elbow: [430, 620], hand: [324, 580], type: 'fist'}},
  holdBulb: {l: {elbow: [180, 615], hand: [196, 712], type: 'fist'}, r: {elbow: [500, 590], hand: [570, 470], type: 'fist'}},
  holdPlug: {l: {elbow: [180, 615], hand: [196, 712], type: 'fist'}, r: {elbow: [470, 610], hand: [520, 520], type: 'fist'}},
  chart: {l: {elbow: [140, 600], hand: [120, 500], type: 'up'}, r: {elbow: [490, 620], hand: [580, 560], type: 'fist'}},
  curious: {l: {elbow: [180, 615], hand: [196, 712], type: 'fist'}, r: {elbow: [440, 600], hand: [400, 520], type: 'fist'}},
  surprised: {l: {elbow: [140, 600], hand: [104, 540], type: 'open'}, r: {elbow: [460, 600], hand: [496, 540], type: 'open'}},
  pointUp: {l: {elbow: [180, 615], hand: [196, 712], type: 'fist'}, r: {elbow: [476, 480], hand: [490, 340], type: 'up'}},
  presentSide: {l: {elbow: [180, 615], hand: [196, 712], type: 'fist'}, r: {elbow: [480, 580], hand: [580, 500], type: 'open'}},
  holdMeter: {l: {elbow: [180, 615], hand: [196, 712], type: 'fist'}, r: {elbow: [480, 600], hand: [530, 520], type: 'fist'}},
  facepalm: {l: {elbow: [180, 615], hand: [196, 712], type: 'fist'}, r: {elbow: [470, 470], hand: [380, 250], type: 'open'}},
  screwdriver: {l: {elbow: [180, 615], hand: [196, 712], type: 'fist'}, r: {elbow: [486, 560], hand: [520, 440], type: 'fist'}},
  pliers: {l: {elbow: [150, 610], hand: [250, 560], type: 'fist'}, r: {elbow: [450, 610], hand: [350, 560], type: 'fist'}},
};

type EyeType = 'normal' | 'happy' | 'squint' | 'sad';
export type EyeStyle = 'round' | 'anime' | 'cool';
type MouthType = 'smile' | 'grin' | 'frown' | 'wavy' | 'o' | 'smirk' | 'flat';
type Fx = 'sweat' | 'anger' | 'tears' | 'question' | 'sparkle' | 'none';
type Face = {brows: number; browUp: number; eyes: number; look: [number, number]; eye?: EyeType; mouth?: MouthType; fx?: Fx};
const FACES: Record<RigPose, Face> = {
  idle: {brows: 0, browUp: 0, eyes: 1, look: [0, 0]},
  talk: {brows: -4, browUp: 4, eyes: 1, look: [4, 0]},
  point: {brows: -6, browUp: 6, eyes: 1, look: [10, -8]},
  think: {brows: 10, browUp: 4, eyes: 0.9, look: [8, -12]},
  shock: {brows: -14, browUp: 22, eyes: 1.25, look: [0, 0]},
  idea: {brows: -10, browUp: 16, eyes: 1.1, look: [6, -10]},
  wave: {brows: -6, browUp: 8, eyes: 1, look: [0, 2]},
  thumbs: {brows: -6, browUp: 6, eyes: 1, look: [2, 0], mouth: 'grin'},
  present: {brows: -8, browUp: 10, eyes: 1.05, look: [0, 0], mouth: 'grin'},
  scared: {brows: -18, browUp: 18, eyes: 1.2, look: [-6, 0], mouth: 'wavy', fx: 'sweat'},
  happy: {brows: -8, browUp: 14, eyes: 1, look: [0, 0], eye: 'happy', mouth: 'grin', fx: 'sparkle'},
  proud: {brows: 4, browUp: 6, eyes: 1, look: [0, 0], eye: 'happy', mouth: 'smirk', fx: 'sparkle'},
  warn: {brows: 16, browUp: 0, eyes: 1, look: [0, 0], eye: 'squint', mouth: 'flat', fx: 'anger'},
  confused: {brows: 0, browUp: 10, eyes: 1, look: [8, -10], mouth: 'wavy', fx: 'question'},
  shrug: {brows: -14, browUp: 14, eyes: 1, look: [0, 0], mouth: 'flat'},
  sad: {brows: -18, browUp: 4, eyes: 0.95, look: [0, 8], eye: 'sad', mouth: 'frown', fx: 'tears'},
  angry: {brows: 22, browUp: -4, eyes: 1, look: [0, 0], eye: 'squint', mouth: 'frown', fx: 'anger'},
  laugh: {brows: -8, browUp: 12, eyes: 1, look: [0, 0], eye: 'happy', mouth: 'grin'},
  worried: {brows: -18, browUp: 14, eyes: 1.05, look: [-4, 4], mouth: 'wavy', fx: 'sweat'},
  holdBulb: {brows: -10, browUp: 14, eyes: 1.05, look: [10, -10], mouth: 'grin', fx: 'sparkle'},
  holdPlug: {brows: -4, browUp: 8, eyes: 1, look: [10, 0]},
  chart: {brows: -6, browUp: 8, eyes: 1, look: [10, 0], mouth: 'grin'},
  curious: {brows: 6, browUp: 14, eyes: 1.05, look: [12, -6], mouth: 'smirk'},
  surprised: {brows: -10, browUp: 20, eyes: 1.2, look: [0, 0], mouth: 'o'},
  pointUp: {brows: -6, browUp: 10, eyes: 1.05, look: [8, -12], mouth: 'grin'},
  presentSide: {brows: -6, browUp: 8, eyes: 1, look: [12, 0], mouth: 'grin'},
  holdMeter: {brows: 6, browUp: 4, eyes: 1, look: [10, 0], mouth: 'smile'},
  facepalm: {brows: -12, browUp: 6, eyes: 1, look: [0, 6], eye: 'squint', mouth: 'wavy', fx: 'sweat'},
  screwdriver: {brows: -6, browUp: 10, eyes: 1, look: [10, -6], mouth: 'grin'},
  pliers: {brows: 4, browUp: 6, eyes: 1, look: [0, 10], mouth: 'smile'},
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

const Arm: React.FC<{shoulder: [number, number]; a: ArmPose; wave: number; sleeve?: string; width?: number; hand?: string; short?: boolean}> = ({
  shoulder,
  a,
  wave,
  sleeve = COAT,
  width = 58,
  hand,
  short = false,
}) => {
  const d = `M${shoulder[0]},${shoulder[1]} L${a.elbow[0]},${a.elbow[1]} L${a.hand[0]},${a.hand[1]}`;
  const angle = (Math.atan2(a.hand[1] - a.elbow[1], a.hand[0] - a.elbow[0]) * 180) / Math.PI;
  // short sleeve: bare arm, with a wider sleeve stub covering the top ~60% of the upper arm
  const cuff: [number, number] = [shoulder[0] + (a.elbow[0] - shoulder[0]) * 0.6, shoulder[1] + (a.elbow[1] - shoulder[1]) * 0.6];
  const ds = `M${shoulder[0]},${shoulder[1]} L${cuff[0]},${cuff[1]}`;
  return (
    <g>
      <path d={d} fill="none" stroke={INK} strokeWidth={width + 16} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={short ? hand ?? SKIN : sleeve} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
      {short && (
        <>
          <path d={ds} fill="none" stroke={INK} strokeWidth={width + 30} strokeLinecap="round" />
          <path d={ds} fill="none" stroke={sleeve} strokeWidth={width + 14} strokeLinecap="round" />
        </>
      )}
      <HandShape x={a.hand[0]} y={a.hand[1]} type={a.type} angle={angle} wave={wave} color={hand} />
    </g>
  );
};

// Character designs that share one rig (poses, lip-flap, blink), so any of them drops into the clips.
export const LOOKS = ['lab', 'prof', 'girl', 'auntie', 'kid', 'engineer', 'curly', 'smart', 'stache', 'bald', 'undercut', 'headlamp', 'chang', 'chibi', 'young', 'failab', 'changfai', 'bot', 'bulb', 'flask'] as const;
export const MAN_LOOKS = ['stache', 'bald', 'undercut', 'headlamp', 'engineer', 'smart'] as const;
export const HUMAN_LOOKS = ['lab', 'prof', 'girl', 'auntie', 'kid', 'engineer', 'curly', 'smart'] as const;
export type Look = (typeof LOOKS)[number];
export const HAIRS = ['fringe', 'spiky', 'curtain', 'sidepart', 'curly', 'buzz', 'comma', 'twoblock', 'anime', 'quiff', 'wavy', 'messy', 'mullet', 'shaggy', 'locs', 'slick'] as const;
export type Hair = (typeof HAIRS)[number];
export const OUTFITS = ['vest', 'polo', 'coverall', 'jacket', 'navyvest', 'overalls'] as const;
export type Outfit = (typeof OUTFITS)[number];
// Extra design knobs for the young engineer, so many distinct characters can be drawn on one rig.
export type YoungStyle = {
  skin?: string;
  shade?: string;
  hairColor?: string;
  eyes?: EyeStyle;
  iris?: string;
  face?: 'jaw' | 'oval' | 'round';
  glasses?: boolean;
  goggles?: boolean;
  hat?: string; // hard hat colour (default white)
  hatShade?: string;
  gloves?: string; // work gloves instead of bare hands
  eyeSize?: number;
};

export const VISEMES = ['closed', 'A', 'E', 'O', 'U', 'MB'] as const;
export type Viseme = (typeof VISEMES)[number];
export const FAILAB_STYLE: YoungStyle = {skin: '#EDBB8F', shade: '#D9A070', hairColor: '#2A1E1E', eyes: 'anime', iris: '#5A3A22', face: 'jaw'};
// "ช่างไฟแลบ": the cheerful electrician mascot. Orange hard hat with a bolt, blue work coverall with an
// orange bolt patch, orange gloves, a tool belt with an orange pouch, and boots. Round face, big eyes, big smile.
export const CHANGFAI_STYLE: YoungStyle = {skin: '#F2C29A', shade: '#DFA57A', hairColor: '#2B1D18', eyes: 'anime', iris: '#6B3E1E', face: 'round', eyeSize: 1.3, hat: '#FF8A1F', hatShade: '#E06A0A', gloves: '#FF9A2E'};

export const Scientist: React.FC<{
  look?: Look;
  pose: Pose;
  frame: number; // frames since the scene started
  fps: number;
  mouth: number; // 0 closed .. 1 wide open, from the voice level
  from?: Pose; // pose of the previous scene, to blend from
  view?: 'front' | 'threeq' | 'side' | 'back'; // turnaround views for the character sheet (chibi only)
  hair?: Hair; // young engineer only
  outfit?: Outfit; // young engineer only
  ystyle?: YoungStyle; // young engineer only
  viseme?: Viseme; // force a lip-sync mouth shape (character sheet)
  blinkAt?: number; // force the eyelids: 1 open .. 0.1 closed (character sheet)
}> = ({look: lookIn = 'lab', pose: poseIn, frame, fps, mouth, from: fromIn = 'idle', view = 'front', hair: hairIn, outfit: outfitIn, ystyle: ysIn, viseme, blinkAt}) => {
  const pose: RigPose = (RIG_ALIAS as Record<string, RigPose>)[poseIn] ?? (poseIn as RigPose);
  const from: RigPose = (RIG_ALIAS as Record<string, RigPose>)[fromIn] ?? (fromIn as RigPose);
  // "FaiLab Engineer": the channel mascot, the young engineer with the spec's fixed look.
  const fl = lookIn === 'failab';
  const cf = lookIn === 'changfai';
  const design: Look = fl || cf ? 'young' : lookIn;
  const hair: Hair = hairIn ?? (fl ? 'comma' : cf ? 'comma' : 'fringe');
  const outfit: Outfit = outfitIn ?? (fl ? 'navyvest' : cf ? 'overalls' : 'vest');
  const ystyle: YoungStyle = ysIn ?? (fl ? FAILAB_STYLE : cf ? CHANGFAI_STYLE : {});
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
  const wag = pose === 'warn' ? Math.sin(frame / 3) * 18 : 0;
  const r0 = arm(A0.r, A1.r, gesture);
  const r = pose === 'warn' ? {...r0, hand: [r0.hand[0] + wag, r0.hand[1]] as [number, number]} : r0;
  const F0 = FACES[from];
  const F1 = FACES[pose];
  const brows = mix(F0.brows, F1.brows, ease);
  const browUp = mix(F0.browUp, F1.browUp, ease);
  const eyeScale = mix(F0.eyes, F1.eyes, ease);
  const look = mixP(F0.look, F1.look, ease);
  const waveRot = pose === 'wave' ? Math.sin(frame / 3.5) * 22 : 0;

  // Blink every ~3.3 s for 4 frames (not during the shock).
  const cycle = Math.round(fps * 3.3);
  const blink = blinkAt ?? (pose !== 'shock' && frame % cycle >= cycle - 4 ? 0.12 : 1);

  // Breathing bob, a bounce on stressed syllables, and a little head tilt while talking.
  const bob =
    Math.sin(frame / 12) * 4 - mouth * 6 +
    (pose === 'happy' || pose === 'laugh' ? -Math.abs(Math.sin(frame / 5)) * 22 : 0) +
    (pose === 'sad' ? 14 : 0);
  const tilt = Math.sin(frame / 17) * 2.5 * talking + (pose === 'think' ? -5 : pose === 'confused' ? 8 : pose === 'sad' ? -4 : 0);
  const shake =
    pose === 'shock' ? Math.sin(frame * 2.1) * 5 * Math.max(0, 1 - frame / 18) : pose === 'scared' ? Math.sin(frame * 2.7) * 3 : pose === 'angry' ? Math.sin(frame * 3.1) * 2 : 0;

  const m = Math.max(0, Math.min(1, mouth));
  const FX = t > 0.5 ? F1 : F0;
  const mType: MouthType = FX.mouth ?? 'smile';
  const eType: EyeType = FX.eye ?? 'normal';
  const fx: Fx = FX.fx ?? 'none';
  const visemeEl =
    viseme === 'closed' ? (
      <path d="M262,398 Q300,416 338,398" fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" />
    ) : viseme === 'A' ? (
      <g>
        <path d="M250,385 Q300,392 350,385 Q340,468 300,476 Q260,468 250,385 Z" fill="#7A1F2B" stroke={INK} strokeWidth={8} strokeLinejoin="round" />
        <path d="M262,390 Q300,396 338,390 L334,404 Q300,408 266,404 Z" fill="#fff" />
        <ellipse cx={300} cy={452} rx={28} ry={13} fill="#E86A78" />
      </g>
    ) : viseme === 'E' ? (
      <g>
        <path d="M240,390 Q300,398 360,390 Q350,430 300,432 Q250,430 240,390 Z" fill="#7A1F2B" stroke={INK} strokeWidth={8} strokeLinejoin="round" />
        <path d="M252,394 Q300,400 348,394 L344,408 Q300,412 256,408 Z" fill="#fff" />
        <path d="M262,426 Q300,422 338,426" stroke="#fff" strokeWidth={8} fill="none" strokeLinecap="round" />
      </g>
    ) : viseme === 'O' ? (
      <ellipse cx={300} cy={414} rx={26} ry={34} fill="#7A1F2B" stroke={INK} strokeWidth={8} />
    ) : viseme === 'U' ? (
      <g>
        <ellipse cx={300} cy={410} rx={17} ry={19} fill="#7A1F2B" stroke={INK} strokeWidth={8} />
        <path d="M278,392 Q300,384 322,392" fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
      </g>
    ) : viseme === 'MB' ? (
      <g>
        <path d="M264,404 Q300,396 336,404" fill="none" stroke={INK} strokeWidth={11} strokeLinecap="round" />
        <path d="M282,416 Q300,422 318,416" fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" opacity={0.5} />
      </g>
    ) : null;
  const mouthEl = visemeEl ??
    ((pose === 'shock' || mType === 'o') && m < 0.15 ? (
      <ellipse cx={300} cy={400} rx={20} ry={26} fill="#7A1F2B" stroke={INK} strokeWidth={8} />
    ) : m < 0.08 ? (
      mType === 'grin' ? (
        <g>
          <path d="M246,384 Q300,388 354,384 Q346,446 300,448 Q254,446 246,384 Z" fill="#7A1F2B" stroke={INK} strokeWidth={8} strokeLinejoin="round" />
          <path d="M256,388 Q300,392 344,388 L340,404 Q300,410 260,404 Z" fill="#fff" />
          <ellipse cx={300} cy={432} rx={22} ry={9} fill="#E86A78" />
        </g>
      ) : mType === 'frown' ? (
        <path d="M262,414 Q300,384 338,414" fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" />
      ) : mType === 'wavy' ? (
        <path d="M256,404 q11,-12 22,0 t22,0 t22,0 t22,0" fill="none" stroke={INK} strokeWidth={8} strokeLinecap="round" />
      ) : mType === 'flat' ? (
        <path d="M268,402 L332,402" fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" />
      ) : mType === 'smirk' ? (
        <path d="M258,398 Q310,420 350,384" fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" />
      ) : (
        <path d="M252,388 Q300,430 348,388" fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" />
      )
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
    ));

  const glow = 0.5 + 0.5 * m;
  const isBot = design === 'bot';
  const skinOf = ({lab: SKIN, prof: '#F3C9A2', girl: '#F9D3B0', auntie: '#EBC3A0', kid: SKIN, engineer: '#E2AE84', chang: '#E2AE84', curly: '#B9805A', smart: '#F1C8A4', stache: '#E8B78F', bald: '#DDA77E', undercut: '#F0C29C', headlamp: '#E6B48C', chibi: '#EDB98E', young: '#F3C49B', bulb: '#FFE27A', flask: '#EAF3FF'} as Record<string, string>)[design] ?? SKIN;
  const isFlask = design === 'flask';

  // Shared cartoon face (brows, eyes, cheeks, mouth) in head coordinates; each design adds its own extras.
  const face = (o: {brow?: string; browH?: number; lashes?: boolean; cheeks?: boolean; eyes?: number; eyeStyle?: EyeStyle; iris?: string}) => (
    <g>
      <rect x={206} y={222 - browUp} width={66} height={o.browH ?? 15} rx={(o.browH ?? 15) / 2} fill={o.brow ?? HAIR} stroke={o.brow && o.brow !== HAIR ? INK : 'none'} strokeWidth={4} transform={`rotate(${brows} 239 ${230 - browUp})`} />
      <rect x={328} y={222 - browUp} width={66} height={o.browH ?? 15} rx={(o.browH ?? 15) / 2} fill={o.brow ?? HAIR} stroke={o.brow && o.brow !== HAIR ? INK : 'none'} strokeWidth={4} transform={`rotate(${-brows} 361 ${230 - browUp})`} />
      {[240, 360].map((cx) => (
        <g key={cx} transform={`translate(${cx} 302) scale(${eyeScale * (o.eyes ?? 1)} ${eyeScale * (o.eyes ?? 1) * (eType === 'happy' ? 1 : blink)})`}>
          {eType === 'happy' ? (
            <path d="M-22,8 Q0,-22 22,8" fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" />
          ) : (
            <>
              {o.eyeStyle === 'anime' ? (
                <>
                  <ellipse rx={24} ry={32} fill="#fff" stroke={INK} strokeWidth={4} />
                  <circle cx={look[0] * 0.7} cy={look[1] * 0.7 + 3} r={pose === 'shock' || pose === 'scared' ? 11 : 18} fill={o.iris ?? '#3B6FD1'} />
                  <circle cx={look[0] * 0.7} cy={look[1] * 0.7 + 3} r={pose === 'shock' || pose === 'scared' ? 5 : 9} fill={INK} />
                  <circle cx={look[0] * 0.7 + 7} cy={look[1] * 0.7 - 6} r={6} fill="#fff" />
                  <circle cx={look[0] * 0.7 - 6} cy={look[1] * 0.7 + 12} r={3} fill="#fff" />
                  <path d="M-27,-18 Q0,-42 27,-18" fill="none" stroke={INK} strokeWidth={8} strokeLinecap="round" />
                </>
              ) : o.eyeStyle === 'cool' ? (
                <>
                  <path d="M-28,4 Q0,-26 28,-2 Q2,18 -28,4 Z" fill="#fff" />
                  <circle cx={look[0] * 0.6} cy={look[1] * 0.5 - 2} r={pose === 'shock' || pose === 'scared' ? 8 : 12} fill={INK} />
                  <circle cx={look[0] * 0.6 + 4} cy={look[1] * 0.5 - 7} r={3.5} fill="#fff" />
                  <path d="M-32,6 Q0,-30 32,-4" fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" />
                </>
              ) : (
                <>
                  <ellipse rx={24} ry={28} fill="#fff" stroke={INK} strokeWidth={o.lashes ? 5 : 0} />
                  <circle cx={look[0] * 0.8} cy={look[1] * 0.8} r={pose === 'shock' || pose === 'scared' ? 9 : 13} fill={INK} />
                  <circle cx={look[0] * 0.8 + 5} cy={look[1] * 0.8 - 6} r={4} fill="#fff" />
                </>
              )}
              {eType === 'squint' && <path d="M-28,-30 L28,-30 L28,-6 Q0,-14 -28,-6 Z" fill={skinOf} />}
              {eType === 'sad' && <path d={cx < 300 ? 'M-28,-32 L28,-32 L28,-24 Q0,-4 -28,-14 Z' : 'M-28,-32 L28,-32 L28,-14 Q0,-4 -28,-24 Z'} fill={skinOf} />}
            </>
          )}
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
          {[[96, 230, -20], [504, 230, 20], [150, 150, -30], [450, 150, 30]].map(([x, y, r], i) => (
            <path key={i} transform={`translate(${x} ${y}) rotate(${r})`} d="M4,-24 L-10,2 L0,2 L-6,24 L12,-6 L2,-6 L10,-24 Z" fill={YELLOW} stroke={INK} strokeWidth={4} strokeLinejoin="round" opacity={0.6 + 0.4 * Math.abs(Math.sin(frame / 4 + i))} />
          ))}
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
          <path d="M430,170 L540,130 L500,230 L580,220 L470,360 L500,260 L440,270 Z" fill={HAIR} stroke={INK} strokeWidth={8} strokeLinejoin="round" />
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
    case 'auntie': {
      const H = '#454C63';
      head = (
        <>
          <rect x={206} y={92} width={190} height={16} rx={8} fill={YELLOW} stroke={INK} strokeWidth={5} transform="rotate(-28 300 100)" />
          <rect x={206} y={92} width={190} height={16} rx={8} fill="#4FC3F7" stroke={INK} strokeWidth={5} transform="rotate(28 300 100)" />
          <circle cx={300} cy={104} r={72} fill={H} stroke={INK} strokeWidth={8} />
          <path d="M252,90 Q300,60 348,90 M262,124 Q300,100 338,124" fill="none" stroke="#5C6580" strokeWidth={6} strokeLinecap="round" />
          {skinHead('#EBC3A0', 146)}
          <path d="M152,300 Q138,156 300,150 Q462,156 448,300 Q436,214 340,208 Q300,236 260,208 Q164,214 152,300 Z" fill={H} stroke={INK} strokeWidth={8} strokeLinejoin="round" />
          <path d="M300,160 Q296,190 300,214" stroke={INK} strokeWidth={5} fill="none" />
          {face({browH: 11, lashes: true})}
          <rect x={190} y={266} width={100} height={72} rx={24} fill="rgba(180,220,255,0.18)" stroke={INK} strokeWidth={10} />
          <rect x={310} y={266} width={100} height={72} rx={24} fill="rgba(180,220,255,0.18)" stroke={INK} strokeWidth={10} />
          <path d="M290,296 L310,296 M190,292 L156,284 M410,292 L444,284" stroke={INK} strokeWidth={8} strokeLinecap="round" />
          <path d="M190,330 Q170,420 160,470 M410,330 Q430,420 440,470" stroke={YELLOW} strokeWidth={4} fill="none" strokeDasharray="2 8" strokeLinecap="round" />
          <circle cx={152} cy={348} r={11} fill={YELLOW} stroke={INK} strokeWidth={4} />
          <circle cx={448} cy={348} r={11} fill={YELLOW} stroke={INK} strokeWidth={4} />
          {nose}
        </>
      );
      break;
    }
    case 'kid':
      head = (
        <>
          {skinHead('#F7CFA6', 150)}
          <path d="M172,262 L156,246 M178,240 L160,226 M428,262 L444,246 M422,240 L440,226" stroke={HAIR} strokeWidth={12} strokeLinecap="round" />
          <ellipse cx={140} cy={214} rx={64} ry={18} fill={INK} transform="rotate(-18 140 214)" />
          <path d="M160,252 Q156,140 300,134 Q444,140 440,252 Q300,212 160,252 Z" fill={INK} stroke={INK} strokeWidth={8} strokeLinejoin="round" />
          <path d="M316,150 L296,188 L310,188 L300,220 L330,178 L316,178 L326,150 Z" fill={YELLOW} />
          <circle cx={300} cy={134} r={10} fill={YELLOW} stroke={INK} strokeWidth={4} />
          {face({eyes: 1.18})}
          {[[190, 344], [206, 356], [180, 360], [410, 344], [394, 356], [420, 360]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={4} fill="#C98A5E" />
          ))}
          <path d="M300,328 Q310,340 298,346" fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" />
        </>
      );
      break;
    case 'engineer':
    case 'chang':
      head = (
        <>
          {skinHead('#E2AE84', 148)}
          <path d="M180,380 Q196,446 300,452 Q404,446 420,380 Q400,420 300,424 Q200,420 180,380 Z" fill={INK} opacity={0.18} />
          <path d="M156,206 Q154,76 300,72 Q446,76 444,206 Z" fill={YELLOW} stroke={INK} strokeWidth={8} strokeLinejoin="round" />
          <path d="M300,76 L300,206" stroke="#E0A800" strokeWidth={14} />
          <rect x={130} y={192} width={340} height={26} rx={13} fill={YELLOW} stroke={INK} strokeWidth={8} />
          <path d="M240,104 L216,150 L232,150 L222,186 L256,138 L240,138 L252,104 Z" fill={INK} />
          {face({browH: 20})}
          {nose}
          <path transform="translate(0 -14)" d="M300,360 Q250,340 214,368 Q226,384 250,380 Q280,384 300,372 Q320,384 350,380 Q374,384 386,368 Q350,340 300,360 Z" fill={HAIR} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        </>
      );
      break;
    case 'curly': {
      const H = '#231B26';
      const curls = [[150, 250], [128, 316], [158, 180], [204, 128], [262, 100], [330, 96], [392, 118], [442, 170], [470, 240], [472, 312], [150, 376], [452, 376], [300, 92]];
      head = (
        <>
          {curls.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={60} fill={H} stroke={INK} strokeWidth={7} />)}
          {skinHead('#B9805A', 142)}
          <path d="M168,262 Q176,170 300,166 Q424,170 432,262 Q380,212 300,214 Q220,212 168,262 Z" fill={H} />
          <path d="M166,236 Q300,150 434,236" fill="none" stroke={YELLOW} strokeWidth={18} strokeLinecap="round" />
          <circle cx={150} cy={358} r={20} fill="none" stroke={YELLOW} strokeWidth={7} />
          <circle cx={450} cy={358} r={20} fill="none" stroke={YELLOW} strokeWidth={7} />
          {face({browH: 12, lashes: true})}
          <path d="M300,322 Q314,344 294,352" fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" />
        </>
      );
      break;
    }
    case 'smart':
      head = (
        <>
          {skinHead('#F1C8A4', 146)}
          <path d="M160,318 Q166,456 300,462 Q434,456 440,318 Q428,372 400,372 Q370,440 300,440 Q230,440 200,372 Q172,372 160,318 Z" fill={HAIR} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
          <path d="M152,292 Q136,170 210,140 Q196,40 330,24 Q460,20 470,90 Q420,70 384,96 Q452,140 452,282 Q440,206 376,196 Q300,180 236,196 Q186,212 152,292 Z" fill={HAIR} stroke={INK} strokeWidth={8} strokeLinejoin="round" />
          <path d="M240,120 Q280,56 380,52 M262,150 Q300,96 400,96" stroke="#3A4A6E" strokeWidth={7} fill="none" strokeLinecap="round" />
          <path d="M330,30 Q380,28 410,44" stroke={YELLOW} strokeWidth={12} fill="none" strokeLinecap="round" />
          {face({browH: 16})}
          <rect x={186} y={262} width={104} height={80} rx={14} fill="rgba(180,220,255,0.18)" stroke={INK} strokeWidth={12} />
          <rect x={310} y={262} width={104} height={80} rx={14} fill="rgba(180,220,255,0.18)" stroke={INK} strokeWidth={12} />
          <path d="M290,296 L310,296 M186,292 L156,284 M414,292 L444,284" stroke={INK} strokeWidth={9} strokeLinecap="round" />
          {nose}
        </>
      );
      break;
    case 'stache':
      head = (
        <>
          {skinHead('#E8B78F', 146)}
          <path d="M152,296 Q140,150 300,144 Q460,150 448,296 L440,250 Q430,204 360,200 Q300,214 230,196 Q170,206 160,252 Z" fill={HAIR} stroke={INK} strokeWidth={8} strokeLinejoin="round" />
          <path d="M230,196 Q260,170 330,168" stroke="#3A4A6E" strokeWidth={6} fill="none" strokeLinecap="round" />
          <rect x={150} y={250} width={22} height={70} rx={8} fill={HAIR} />
          <rect x={428} y={250} width={22} height={70} rx={8} fill={HAIR} />
          {face({browH: 22})}
          {nose}
          <path d="M300,352 L272,340 L246,368 L204,348 L218,396 L258,378 L282,392 L300,374 L318,392 L342,378 L382,396 L396,348 L354,368 L328,340 Z" fill={HAIR} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        </>
      );
      break;
    case 'bald':
      head = (
        <>
          {skinHead('#DDA77E', 148)}
          <path d="M220,200 Q260,170 320,168" stroke="#fff" strokeWidth={14} fill="none" strokeLinecap="round" opacity={0.55} />
          <path d="M152,300 Q150,250 160,240 L170,330 Z M448,300 Q450,250 440,240 L430,330 Z" fill={HAIR} />
          <path d="M150,214 Q300,170 450,214" fill="none" stroke={INK} strokeWidth={18} />
          <rect x={196} y={168} width={96} height={64} rx={30} fill={YELLOW} stroke={INK} strokeWidth={8} />
          <rect x={308} y={168} width={96} height={64} rx={30} fill={YELLOW} stroke={INK} strokeWidth={8} />
          <path d="M214,186 Q232,176 250,178 M326,186 Q344,176 362,178" stroke="#fff" strokeWidth={7} strokeLinecap="round" fill="none" />
          {face({browH: 20})}
          {nose}
          <path d="M262,432 Q300,486 338,432 Q300,452 262,432 Z" fill={HAIR} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
          <path d="M256,374 Q300,358 344,374" stroke={HAIR} strokeWidth={10} fill="none" strokeLinecap="round" />
        </>
      );
      break;
    case 'undercut':
      head = (
        <>
          {skinHead('#F0C29C', 146)}
          <path d="M154,310 Q146,214 176,180 L424,180 Q454,214 446,310 Q436,250 420,236 L180,236 Q164,250 154,310 Z" fill="#A8B2C4" stroke={INK} strokeWidth={6} />
          <path d="M206,196 L178,240 L198,240 L170,292" stroke={YELLOW} strokeWidth={12} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          <path d="M394,196 L422,240 L402,240 L430,292" stroke={YELLOW} strokeWidth={12} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          <path d="M196,200 Q170,96 300,70 Q440,60 470,130 Q430,120 420,150 Q420,190 404,206 Q300,190 210,212 Q196,210 196,200 Z" fill={HAIR} stroke={INK} strokeWidth={8} strokeLinejoin="round" />
          <path d="M226,130 Q320,84 440,110 M216,170 Q320,130 410,170" stroke="#3A4A6E" strokeWidth={6} fill="none" strokeLinecap="round" />
          <path d="M176,372 Q190,452 300,458 Q410,452 424,372 Q404,420 300,428 Q196,420 176,372 Z" fill={INK} opacity={0.18} />
          {face({browH: 18})}
          {nose}
        </>
      );
      break;
    case 'headlamp':
      head = (
        <>
                    {skinHead('#E6B48C', 148)}
          <path d="M154,280 Q136,170 196,150 L180,120 L232,136 L240,96 L282,128 L310,90 L332,130 L378,104 L380,146 Q460,166 446,280 Q434,226 400,214 L200,214 Q164,226 154,280 Z" fill={HAIR} stroke={INK} strokeWidth={8} strokeLinejoin="round" />
          <path d="M150,214 Q300,180 450,214" fill="none" stroke={INK} strokeWidth={20} />
          <rect x={262} y={164} width={76} height={56} rx={14} fill="#3A4F7A" stroke={INK} strokeWidth={7} />
          <circle cx={300} cy={192} r={20} fill="#FFF3C4" stroke={INK} strokeWidth={6} />
          <circle cx={300} cy={192} r={30 + 6 * glow} fill={YELLOW} opacity={0.5} />
          {[-60, -30, 0, 30, 60].map((a) => (
            <line key={a} x1={0} y1={-44} x2={0} y2={-70 - 8 * glow} stroke={YELLOW} strokeWidth={9} strokeLinecap="round" transform={`translate(300 192) rotate(${a})`} />
          ))}
          <path d="M176,372 Q190,452 300,458 Q410,452 424,372 Q404,420 300,428 Q196,420 176,372 Z" fill={INK} opacity={0.16} />
          {face({browH: 17})}
          <path d="M190,290 L290,290 M310,290 L410,290" stroke={INK} strokeWidth={10} strokeLinecap="round" />
          <path d="M194,290 Q194,340 240,342 Q286,340 286,290 M314,290 Q314,340 360,342 Q406,340 406,290" fill="rgba(180,220,255,0.15)" stroke={INK} strokeWidth={5} />
          {nose}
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
      {design !== 'bulb' && <rect x={274} y={420} width={52} height={56} fill={isBot ? '#9FB0C8' : ({girl: '#EBBE97', auntie: '#D9AE8B', chang: '#D09A70', curly: '#9E6A48', smart: '#DDB08C', stache: '#D6A27A', bald: '#C9936B', undercut: '#DDAE88', headlamp: '#D3A07A'} as Record<string, string>)[design] ?? SKIN_SHADE} stroke={INK} strokeWidth={7} />}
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

  const workShirt = (
    <>
      <path d="M196,472 Q300,452 404,472 L430,768 Q300,792 170,768 Z" fill={TROUSERS} stroke={INK} strokeWidth={8} strokeLinejoin="round" />
      <rect x={176} y={636} width={248} height={22} fill={YELLOW} stroke={INK} strokeWidth={5} />
      <rect x={180} y={694} width={244} height={22} fill={YELLOW} stroke={INK} strokeWidth={5} />
      <path d="M252,470 L300,520 L348,470" fill="none" stroke={INK} strokeWidth={8} strokeLinejoin="round" />
      <path d="M300,520 L300,780" stroke={INK} strokeWidth={6} />
      <rect x={322} y={540} width={62} height={56} rx={8} fill="#3A4F7A" stroke={INK} strokeWidth={6} />
      <rect x={340} y={520} width={12} height={36} rx={5} fill={YELLOW} stroke={INK} strokeWidth={4} />
      <rect x={274} y={420} width={52} height={56} fill="#D09A70" stroke={INK} strokeWidth={7} />
    </>
  );
  const sleeve = isFlask ? INK : design === 'engineer' ? TROUSERS : COAT;
  const armW = isFlask ? 26 : 58;
  const hand = isBot ? '#C9D4E5' : isFlask || design === 'bulb' ? '#FFFFFF' : ({prof: '#F3C9A2', girl: '#F9D3B0', auntie: '#EBC3A0', engineer: '#E2AE84', chang: '#E2AE84', curly: '#B9805A', smart: '#F1C8A4', stache: '#E8B78F', bald: '#DDA77E', undercut: '#F0C29C', headlamp: '#E6B48C'} as Record<string, string>)[design];

  if (design === 'chibi' || design === 'young') {
    return <ChibiFigure young={design === 'young'} hair={hair} outfit={outfit} ys={ystyle} {...{pose, frame, view, face, mouthEl, l, r, waveRot, tilt, shake, bob, fx, m, blink, eyeScale, brows, browUp}} />;
  }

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
        {isFlask ? flaskBody : design === 'engineer' ? workShirt : coat}
        <g transform={`rotate(${tilt} 300 ${isFlask ? 700 : 420})`}>{head}</g>
        <Arm shoulder={L_SHOULDER} a={l} wave={0} sleeve={sleeve} width={armW} hand={hand} />
        <Arm shoulder={R_SHOULDER} a={r} wave={waveRot} sleeve={sleeve} width={armW} hand={hand} />
        {fx === 'sweat' && (
          <path transform={`translate(452 ${200 + (frame % 30)})`} d="M0,-26 Q18,0 12,12 Q0,26 -12,12 Q-18,0 0,-26 Z" fill="#7FD3FF" stroke={INK} strokeWidth={5} />
        )}
        {fx === 'tears' && (
          <g fill="#7FD3FF" stroke={INK} strokeWidth={4}>
            {[214, 386].map((x) => (
              <path key={x} transform={`translate(${x} ${336 + ((frame * 2) % 50)})`} d="M0,-16 Q12,0 8,8 Q0,16 -8,8 Q-12,0 0,-16 Z" />
            ))}
          </g>
        )}
        {fx === 'anger' && (
          <g transform={`translate(440 186) scale(${1 + 0.12 * Math.sin(frame / 2)})`} stroke="#FF5C5C" strokeWidth={10} strokeLinecap="round" fill="none">
            <path d="M-26,-8 Q-10,-8 -8,-26 M26,-8 Q10,-8 8,-26 M-26,8 Q-10,8 -8,26 M26,8 Q10,8 8,26" />
          </g>
        )}
        {fx === 'question' && (
          <text x={480} y={150 + Math.sin(frame / 6) * 6} fontSize={110} fontWeight={800} fill={YELLOW} stroke={INK} strokeWidth={6} paintOrder="stroke" fontFamily="sans-serif">?</text>
        )}
        {fx === 'sparkle' &&
          [[110, 170, 0], [500, 140, 2], [520, 330, 4]].map(([x, y, ph], i) => (
            <path
              key={i}
              transform={`translate(${x} ${y}) scale(${0.6 + 0.4 * Math.abs(Math.sin(frame / 6 + ph))})`}
              d="M0,-30 Q4.8,-4.8 30,0 Q4.8,4.8 0,30 Q-4.8,4.8 -30,0 Q-4.8,-4.8 0,-30Z"
              fill={YELLOW}
              stroke={INK}
              strokeWidth={4}
            />
          ))}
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

// ---------------------------------------------------------------------------------------------
// "ช่างไฟแลบ" chibi mascot: big head, small body, hard hat with a navy bolt, lab coat over a navy
// shirt, a bolt-shaped striped tie, a multimeter in the pocket and a pencil behind his ear.
// Palette from the mascot spec: navy #0F1B2D, electric yellow #FFC72C.
const C_NAVY = '#0F1B2D';
const C_YEL = '#FFC72C';
const C_SKIN = '#EDB98E';
const C_SHADE = '#D9A074';
const C_HAIR = '#2A2130';
const C_CHEEK = '#F7798C';
const C_PANTS = '#1E2D4A';
const BODY_T = 'translate(300 870) scale(0.85) translate(-300 -870)';
const HEAD_T = 'translate(300 487) scale(1.25) translate(-300 -430)';

type ChibiProps = {
  young?: boolean; // the young, clean-shaven engineer in a safety vest (no lab coat)
  hair?: Hair;
  outfit?: Outfit;
  ys?: YoungStyle;
  pose: Pose;
  frame: number;
  view: 'front' | 'threeq' | 'side' | 'back';
  face: (o: {brow?: string; browH?: number; lashes?: boolean; cheeks?: boolean; eyes?: number; eyeStyle?: EyeStyle; iris?: string}) => React.ReactNode;
  mouthEl: React.ReactNode;
  l: ArmPose;
  r: ArmPose;
  waveRot: number;
  tilt: number;
  shake: number;
  bob: number;
  fx: Fx;
  m: number;
  blink: number;
  eyeScale: number;
  brows: number;
  browUp: number;
};

const s8 = {stroke: INK, strokeWidth: 8, strokeLinejoin: 'round' as const};

const Pencil: React.FC<{x: number; y: number; rot: number}> = ({x, y, rot}) => (
  <g transform={`translate(${x} ${y}) rotate(${rot})`}>
    <rect x={-66} y={-11} width={124} height={22} fill={C_YEL} stroke={INK} strokeWidth={6} />
    <path d="M-30,-11 L-30,11 M10,-11 L10,11" stroke="#E0A800" strokeWidth={4} />
    <rect x={-84} y={-11} width={20} height={22} rx={6} fill={C_CHEEK} stroke={INK} strokeWidth={6} />
    <path d="M58,-11 L90,0 L58,11 Z" fill="#F3D9B1" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
    <path d="M80,-4 L90,0 L80,4 Z" fill={INK} />
  </g>
);

const Multimeter: React.FC = () => (
  <g>
    <path d="M372,560 Q350,640 372,700" fill="none" stroke="#E5484D" strokeWidth={6} strokeLinecap="round" />
    <rect x={352} y={548} width={52} height={72} rx={10} fill={C_YEL} stroke={INK} strokeWidth={6} />
    <rect x={360} y={557} width={36} height={18} rx={3} fill="#BFEBD3" stroke={INK} strokeWidth={4} />
    <circle cx={378} cy={596} r={11} fill={C_NAVY} />
    <path d="M378,596 L386,588" stroke="#fff" strokeWidth={4} strokeLinecap="round" />
  </g>
);

const ChibiFigure: React.FC<ChibiProps> = (p) => {
  const {young = false, hair = 'fringe', outfit = 'vest', ys = {}, pose, frame, view, face, mouthEl, l, r: r0, waveRot, tilt, shake, bob, fx, m, blink, eyeScale, brows, browUp} = p;
  // the big chibi head sits lower, so the thinking hand goes up to the chin
  const r: ArmPose = pose === 'think' ? {...r0, hand: [r0.hand[0] - 10, r0.hand[1] - 56]} : r0;
  const side = view === 'side';
  const tq = view === 'threeq';
  const back = view === 'back';
  const nv = young && outfit === 'navyvest';
  const LB = '#CFE6FF';
  const VEST = '#1B2B4B';
  const SK = young ? ys.skin ?? '#F3C49B' : C_SKIN;
  const SH = young ? ys.shade ?? '#E2A87E' : C_SHADE;
  const HAIRC = young ? ys.hairColor ?? '#231A22' : C_HAIR;

  // ---- head ----
  // the young engineer wears a white hard hat with a yellow bolt; the uncle a yellow one with a navy bolt
  const HAT = young ? ys.hat ?? '#F8FAFD' : C_YEL;
  const HAT_SH = ys.hatShade ?? '#D5DDE9';
  const ov = young && outfit === 'overalls';
  const hat = (shift = 0, peak = false) => (
    <>
      <path d={`M150,200 Q148,60 ${300 + shift / 2},54 Q452,60 450,200 Z`} fill={HAT} {...s8} />
      {young ? (
        <>
          <path d="M404,92 Q440,130 442,192" fill="none" stroke={HAT_SH} strokeWidth={16} strokeLinecap="round" />
          {ov && <path d={`M${300 + shift / 2},58 Q${304 + shift / 2},120 ${300 + shift / 3},186`} fill="none" stroke={HAT_SH} strokeWidth={22} strokeLinecap="round" />}
          <path d="M192,132 Q210,92 250,76" fill="none" stroke="#fff" strokeWidth={14} strokeLinecap="round" opacity={ov ? 0.55 : 1} />
          <circle cx={186} cy={156} r={7} fill="#fff" opacity={ov ? 0.6 : 1} />
        </>
      ) : (
        <path d="M190,128 Q214,84 262,70" fill="none" stroke="#fff" strokeWidth={10} strokeLinecap="round" opacity={0.6} />
      )}
      <path
        d={`M${318 + shift},72 L${276 + shift},136 L${300 + shift},136 L${284 + shift},186 L${336 + shift},116 L${310 + shift},116 L${330 + shift},72 Z`}
        transform={ov ? `translate(${270 + shift} 118) scale(0.62) translate(${-306 - shift} -128)` : undefined}
        fill={young ? C_YEL : C_NAVY}
        stroke={young ? INK : 'none'}
        strokeWidth={5}
        strokeLinejoin="round"
      />
      {peak ? (
        <path d="M120,186 L470,186 Q540,190 548,206 Q540,216 470,216 L120,216 Q108,201 120,186 Z" fill={HAT} {...s8} />
      ) : (
        <rect x={116 + shift / 3} y={184} width={368} height={30} rx={15} fill={HAT} {...s8} />
      )}
    </>
  );
  const ear = (cx: number) => (
    <g>
      <circle cx={cx} cy={314} r={32} fill={SK} {...s8} />
      <path d={`M${cx + (cx < 300 ? 10 : -10)},300 Q${cx + (cx < 300 ? -8 : 8)},314 ${cx + (cx < 300 ? 10 : -10)},328`} fill="none" stroke={SH} strokeWidth={6} strokeLinecap="round" />
    </g>
  );
  const sideburn = (x: number, dir: 1 | -1) => (
    <path d={`M${x},212 Q${x - 8 * dir},258 ${x + 4 * dir},292 L${x + 26 * dir},282 Q${x + 18 * dir},248 ${x + 26 * dir},212 Z`} fill={HAIRC} />
  );
  const mustache = (
    <path d="M300,350 Q262,330 226,350 Q218,374 246,376 Q278,376 300,362 Q322,376 354,376 Q382,374 374,350 Q338,330 300,350 Z" fill={HAIRC} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
  );
  const JAW = 'M146,290 Q146,156 300,152 Q454,156 454,290 Q454,392 372,436 Q300,466 228,436 Q146,392 146,290 Z';
  // swept fringe peeking out under the hat brim
  // Each hairstyle has a front layer (bangs under the brim) and an optional back layer that shows
  // around the sides of the face, so the styles still read clearly under the hard hat.
  const HAIR_D: Record<Hair, string> = {
    fringe: 'M150,190 L452,190 Q458,224 440,236 Q430,214 404,210 Q360,206 330,214 Q300,206 262,212 Q226,218 204,248 Q192,270 168,266 Q150,240 150,190 Z',
    spiky: 'M150,190 L452,190 L452,252 L426,222 L414,262 L388,218 L366,256 L342,216 L318,258 L294,216 L268,254 L244,214 L218,256 L196,218 L170,266 L150,232 Z',
    curtain: 'M150,190 L452,190 Q462,240 438,272 Q424,226 372,216 Q330,210 308,236 L300,204 L292,236 Q270,210 228,216 Q176,226 162,272 Q138,240 150,190 Z',
    sidepart: 'M150,190 L452,190 Q470,230 450,256 Q420,214 360,216 Q290,222 240,262 Q206,290 172,300 Q190,268 186,250 Q160,262 150,190 Z',
    curly: 'M150,190 L452,190 L452,222 A22,22 0 0 1 416,240 A22,22 0 0 1 376,238 A22,22 0 0 1 338,238 A22,22 0 0 1 300,240 A22,22 0 0 1 262,238 A22,22 0 0 1 224,240 A22,22 0 0 1 186,240 A22,22 0 0 1 150,222 Z',
    buzz: 'M156,190 L446,190 Q448,210 430,216 Q300,204 170,216 Q154,210 156,190 Z',
    comma: 'M150,190 L452,190 Q460,226 440,240 Q428,212 396,210 Q340,208 300,224 Q252,244 226,266 Q208,282 216,298 Q186,294 184,272 Q182,252 198,240 Q170,240 160,262 Q144,232 150,190 Z',
    twoblock: 'M154,190 L446,190 L448,232 L424,214 L410,236 L384,212 L364,232 L338,210 L314,234 L290,210 L266,232 L242,210 L218,232 L196,212 L172,234 L152,224 Z',
    anime: 'M148,190 L452,190 L458,300 L438,252 L426,226 L406,252 L392,212 L366,244 L350,210 L318,266 L306,212 L282,242 L262,210 L238,246 L222,214 L196,252 L176,230 L164,300 L144,240 Z',
    quiff: 'M156,190 L444,190 Q448,208 428,212 Q380,200 330,208 Q300,196 274,206 Q222,216 176,214 Q156,208 156,190 Z',
    wavy: 'M150,190 L452,190 Q462,232 432,252 Q422,222 382,222 Q342,222 318,242 Q306,222 300,212 Q294,222 282,242 Q258,222 218,222 Q178,222 168,252 Q138,232 150,190 Z',
    mullet: 'M152,190 L448,190 L450,226 L428,210 L414,232 L388,208 L366,228 L340,206 L316,230 L292,206 L268,228 L244,206 L220,230 L198,208 L172,232 L150,222 Z',
    shaggy: 'M148,190 L452,190 L462,276 L438,244 L430,272 L412,226 L392,250 L376,214 L352,240 L336,212 L314,244 L296,212 L274,242 L256,214 L234,248 L218,222 L196,270 L180,236 L164,280 L140,240 Z',
    locs: 'M152,190 L448,190 L448,214 L152,214 Z',
    slick: 'M156,190 L444,190 Q448,206 432,210 Q300,196 168,210 Q152,206 156,190 Z',
    messy: 'M148,190 L452,190 L458,238 L434,218 L428,248 L402,214 L388,240 L360,214 L344,246 L326,212 L300,238 L284,212 L258,248 L242,214 L214,242 L204,218 L176,254 L168,226 L146,240 Z',
  };
  const HAIR_BACK: Partial<Record<Hair, React.ReactNode>> = {
    spiky: (
      <>
        <path d="M156,196 L96,206 L136,232 L84,254 L134,268 L100,300 L160,300 Z" fill={HAIRC} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        <path d="M444,196 L504,206 L464,232 L516,254 L466,268 L500,300 L440,300 Z" fill={HAIRC} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      </>
    ),
    curtain: (
      <>
        <path d="M150,190 Q112,300 146,384 L196,350 Q176,262 184,196 Z" fill={HAIRC} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        <path d="M450,190 Q488,300 454,384 L404,350 Q424,262 416,196 Z" fill={HAIRC} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      </>
    ),
    sidepart: <path d="M450,190 Q486,260 462,318 L420,300 Q432,240 416,196 Z" fill={HAIRC} stroke={INK} strokeWidth={6} strokeLinejoin="round" />,
    comma: (
      <>
        <path d="M150,196 Q132,250 150,292 L174,282 Q164,240 178,198 Z" fill={HAIRC} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        <path d="M450,196 Q468,250 450,292 L426,282 Q436,240 422,198 Z" fill={HAIRC} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      </>
    ),
    twoblock: (
      <>
        <path d="M152,200 Q138,252 152,290 L176,282 Q168,240 178,204 Z" fill="#6B5D6B" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        <path d="M448,200 Q462,252 448,290 L424,282 Q432,240 422,204 Z" fill="#6B5D6B" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      </>
    ),
    quiff: (
      <>
        <path d="M152,198 Q138,248 152,286 L174,278 Q166,240 176,202 Z" fill="#6B5D6B" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        <path d="M448,198 Q462,248 448,286 L426,278 Q434,240 424,202 Z" fill="#6B5D6B" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      </>
    ),
    wavy: (
      <>
        <path d="M148,192 Q108,262 134,312 Q112,352 150,394 L196,356 Q180,300 190,260 Q176,226 184,196 Z" fill={HAIRC} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        <path d="M452,192 Q492,262 466,312 Q488,352 450,394 L404,356 Q420,300 410,260 Q424,226 416,196 Z" fill={HAIRC} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      </>
    ),
    messy: (
      <>
        <path d="M154,196 L112,214 L144,236 L108,262 L156,272 Z" fill={HAIRC} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        <path d="M446,196 L488,214 L456,236 L492,262 L444,272 Z" fill={HAIRC} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      </>
    ),
    mullet: (
      <>
        <path d="M150,196 Q124,300 146,382 Q160,420 196,436 L208,384 Q178,320 182,200 Z" fill={HAIRC} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        <path d="M450,196 Q476,300 454,382 Q440,420 404,436 L392,384 Q422,320 418,200 Z" fill={HAIRC} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      </>
    ),
    shaggy: (
      <>
        <path d="M148,194 L112,250 L138,262 L110,312 L142,316 L126,360 L176,338 L190,220 Z" fill={HAIRC} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        <path d="M452,194 L488,250 L462,262 L490,312 L458,316 L474,360 L424,338 L410,220 Z" fill={HAIRC} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      </>
    ),
    locs: (
      <>
        {[[120, 200], [146, 204], [172, 208], [428, 208], [454, 204], [480, 200]].map(([x, y], i) => (
          <rect key={x} x={x - 13} y={y} width={26} height={170 + (i % 3) * 30} rx={13} fill={HAIRC} stroke={INK} strokeWidth={5} />
        ))}
      </>
    ),
    slick: (
      <>
        <path d="M152,198 Q140,246 154,280 L176,272 Q168,236 176,202 Z" fill={HAIRC} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        <path d="M448,198 Q460,246 446,280 L424,272 Q432,236 424,202 Z" fill={HAIRC} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      </>
    ),
    curly: (
      <>
        {[[136, 214], [118, 256], [126, 300], [464, 214], [482, 256], [474, 300]].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={30} fill={HAIRC} stroke={INK} strokeWidth={6} />
        ))}
      </>
    ),
  };
  const fringe = (
    <g>
      <path d={HAIR_D[hair]} fill={HAIRC} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      {young && hair !== 'buzz' && hair !== 'quiff' && <path d="M330,200 Q370,198 404,204" fill="none" stroke="#fff" strokeWidth={7} strokeLinecap="round" opacity={0.28} />}
      {hair === 'locs' &&
        [[212, 268], [252, 250], [352, 252], [392, 270]].map(([x, y]) => <rect key={x} x={x - 12} y={196} width={24} height={y - 196} rx={12} fill={HAIRC} stroke={INK} strokeWidth={5} />)}
      {hair === 'quiff' && <path d="M300,204 Q276,232 292,262 Q296,238 318,212 Z" fill={HAIRC} stroke={INK} strokeWidth={5} strokeLinejoin="round" />}
    </g>
  );
  const backHair = young ? HAIR_BACK[hair] ?? null : null;
  const features = young ? (
    <>
      {face({brow: ys.hairColor && ys.hairColor !== '#231A22' ? ys.hairColor : '#2E2230', browH: 16, eyes: ys.eyeSize ?? (ys.eyes === 'round' || !ys.eyes ? 1.22 : 1.1), cheeks: false, eyeStyle: ys.eyes, iris: ys.iris})}
      <ellipse cx={196} cy={366} rx={26} ry={14} fill={C_CHEEK} opacity={0.45} />
      <ellipse cx={404} cy={366} rx={26} ry={14} fill={C_CHEEK} opacity={0.45} />
      <path d="M302,318 Q316,340 296,346" fill="none" stroke={SH} strokeWidth={8} strokeLinecap="round" />
    </>
  ) : (
    <>
      {face({browH: 20, eyes: 1.18, cheeks: false})}
      <ellipse cx={194} cy={374} rx={30} ry={18} fill={C_CHEEK} opacity={0.6} />
      <ellipse cx={406} cy={374} rx={30} ry={18} fill={C_CHEEK} opacity={0.6} />
      <ellipse cx={300} cy={330} rx={19} ry={15} fill={SH} stroke={INK} strokeWidth={6} />
      {mustache}
    </>
  );

  let head: React.ReactNode;
  if (back) {
    head = (
      <>
        {ear(150)}
        {ear(450)}
        <path d={JAW} fill={SK} {...s8} />
        <path d="M146,196 L454,196 Q462,320 424,374 Q364,404 300,398 Q236,404 176,374 Q138,320 146,196 Z" fill={HAIRC} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        <path d="M228,262 Q262,250 290,262 M318,300 Q350,288 380,300" fill="none" stroke="#fff" strokeWidth={6} strokeLinecap="round" opacity={0.2} />
        <g transform={young ? 'translate(0 -16)' : undefined}>
          <path d="M150,200 Q148,60 300,54 Q452,60 450,200 Z" fill={young ? HAT : C_YEL} {...s8} />
          <path d="M300,58 L300,196" stroke={HAT_SH} strokeWidth={14} />
          <path d="M404,92 Q440,130 442,192" fill="none" stroke={HAT_SH} strokeWidth={16} strokeLinecap="round" />
          <rect x={116} y={184} width={368} height={30} rx={15} fill={young ? HAT : C_YEL} {...s8} />
        </g>
      </>
    );
  } else if (side) {
    head = (
      <>
        <ellipse cx={292} cy={304} rx={150} ry={146} fill={SK} {...s8} />
        <ellipse cx={444} cy={334} rx={24} ry={19} fill={SK} {...s8} />
        <path d="M424,322 Q438,312 450,318" fill="none" stroke={SK} strokeWidth={10} />
        <path d="M148,214 Q136,290 172,346 L204,318 Q190,262 204,214 Z" fill={HAIRC} />
        {sideburn(300, 1)}
        {young && (
          <path d="M196,190 L446,190 Q454,222 432,228 Q410,212 380,214 Q340,216 310,232 Q280,214 250,226 Q220,240 208,262 Q190,236 196,190 Z" fill={HAIRC} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        )}
        {!young && <Pencil x={280} y={258} rot={152} />}
        {ear(276)}
        <rect x={360} y={222 - browUp} width={60} height={20} rx={10} fill={HAIRC} transform={`rotate(${-brows} 390 ${232 - browUp})`} />
        <g transform={`translate(394 302) scale(${eyeScale * 1.1} ${eyeScale * 1.1 * blink})`}>
          <ellipse rx={22} ry={28} fill="#fff" />
          <circle cx={8} r={13} fill={INK} />
          <circle cx={12} cy={-6} r={4} fill="#fff" />
        </g>
        <ellipse cx={372} cy={378} rx={28} ry={17} fill={C_CHEEK} opacity={0.6} />
        {!young && (
          <path d="M392,358 Q430,336 462,352 Q472,372 446,376 Q416,378 392,368 Z" fill={HAIRC} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        )}
        <path d="M384,400 Q402,412 420,400" fill="none" stroke={INK} strokeWidth={8} strokeLinecap="round" />
        <g transform={young ? 'translate(0 -16)' : undefined}>{hat(0, true)}</g>
      </>
    );
  } else if (tq) {
    head = (
      <>
        {!young && <Pencil x={146} y={262} rot={-118} />}
        {ear(166)}
        {backHair}
        {young ? <path d={JAW} transform="translate(8 0)" fill={SK} {...s8} /> : <ellipse cx={306} cy={302} rx={152} ry={148} fill={SK} {...s8} />}
        {sideburn(178, 1)}
        {young && <g transform="translate(316 0) scale(0.94 1) translate(-300 0)">{fringe}</g>}
        <g transform="translate(326 0) scale(0.88 1) translate(-300 0)">{features}</g>
        <path d="M440,330 Q456,336 452,352" fill="none" stroke={SH} strokeWidth={6} strokeLinecap="round" />
        <g transform={young ? 'translate(0 -16)' : undefined}>{hat(30)}</g>
      </>
    );
  } else {
    head = (
      <>
        {!young && <Pencil x={132} y={262} rot={-118} />}
        {ear(150)}
        {ear(450)}
        {backHair}
        {young ? (
          ys.face === 'round' ? <ellipse cx={300} cy={304} rx={160} ry={146} fill={SK} {...s8} /> : ys.face === 'oval' ? <ellipse cx={300} cy={300} rx={146} ry={154} fill={SK} {...s8} /> : <path d={JAW} fill={SK} {...s8} />
        ) : (
          <ellipse cx={300} cy={302} rx={156} ry={148} fill={SK} {...s8} />
        )}
        {!young && <path d="M182,392 Q206,448 300,452 Q394,448 418,392 Q396,432 300,436 Q204,432 182,392 Z" fill={SH} opacity={0.35} />}
        {sideburn(166, 1)}
        {sideburn(434, -1)}
        {young && <path d="M156,196 Q300,240 444,196 L444,188 L156,188 Z" fill={SH} opacity={0.6} />}
        {young && fringe}
        {features}
        {young && ys.glasses && (
          <g fill="rgba(190,225,255,0.22)" stroke={INK} strokeWidth={8}>
            <rect x={190} y={268} width={100} height={72} rx={22} />
            <rect x={310} y={268} width={100} height={72} rx={22} />
            <path d="M290,296 Q300,288 310,296 M190,292 L150,284 M410,292 L450,284" fill="none" />
          </g>
        )}
        <g transform={young ? 'translate(0 -16)' : undefined}>{hat()}</g>
        {young && ys.goggles && (
          <g transform="translate(0 -16)">
            <rect x={150} y={150} width={300} height={22} rx={10} fill={C_NAVY} />
            <rect x={196} y={128} width={92} height={60} rx={26} fill="#7FD3FF" stroke={INK} strokeWidth={7} />
            <rect x={312} y={128} width={92} height={60} rx={26} fill="#7FD3FF" stroke={INK} strokeWidth={7} />
            <path d="M212,146 Q226,138 242,140 M328,146 Q342,138 358,140" stroke="#fff" strokeWidth={6} strokeLinecap="round" fill="none" />
          </g>
        )}
      </>
    );
  }

  // ---- body ----
  const tie = (
    <g>
      <clipPath id="chibi-tie">
        <path d="M290,486 L314,486 L307,516 L324,516 L294,584 L300,540 L282,540 Z" />
      </clipPath>
      <path d="M290,486 L314,486 L307,516 L324,516 L294,584 L300,540 L282,540 Z" fill={C_YEL} />
      <g clipPath="url(#chibi-tie)" stroke={C_NAVY} strokeWidth={8}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <line key={i} x1={270} y1={480 + i * 22} x2={330} y2={500 + i * 22} />
        ))}
      </g>
      <path d="M290,486 L314,486 L307,516 L324,516 L294,584 L300,540 L282,540 Z" fill="none" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
    </g>
  );
  const frontCoat = (dx: number) => (
    <>
      <rect x={274} y={420} width={52} height={60} fill={SH} stroke={INK} strokeWidth={7} />
      <path d="M196,472 Q300,452 404,472 L446,768 Q300,796 154,768 Z" fill={COAT} {...s8} />
      <g transform={`translate(${dx} 0)`}>
        <path d="M300,580 L300,782" stroke={COAT_SHADE} strokeWidth={6} />
        <path d="M250,466 L300,590 L350,466 Z" fill={C_NAVY} stroke={INK} strokeWidth={7} strokeLinejoin="round" />
        <path d="M262,466 L284,504 L300,474 Z M338,466 L316,504 L300,474 Z" fill="#E8EEF6" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        {tie}
        <path d="M250,466 L282,620 M350,466 L318,620" stroke={INK} strokeWidth={7} fill="none" strokeLinecap="round" />
        <circle cx={300} cy={640} r={7} fill={INK} />
        <circle cx={300} cy={700} r={7} fill={INK} />
        <Multimeter />
        <rect x={346} y={598} width={66} height={64} rx={8} fill={COAT} stroke={INK} strokeWidth={6} />
      </g>
    </>
  );
  // young engineer: light-blue work shirt under a yellow hi-vis safety vest with reflective bands
  const SHIRT = '#D6E6F7';
  const band = (x: number, y: number, w: number) => (
    <rect x={x} y={y} width={w} height={22} fill="#E9EEF5" stroke={C_NAVY} strokeWidth={5} />
  );
  const torso = 'M196,472 Q300,452 404,472 L446,768 Q300,796 154,768 Z';
  const boltBadge = (x: number, y: number, r = 24) => (
    <g>
      <circle cx={x} cy={y} r={r} fill={C_YEL} stroke={INK} strokeWidth={5} />
      <path d={`M${x + 5},${y - 18} L${x - 10},${y + 4} L${x},${y + 4} L${x - 7},${y + 20} L${x + 12},${y - 4} L${x + 2},${y - 4} L${x + 10},${y - 18} Z`} fill={C_NAVY} />
    </g>
  );
  const frontPolo = (dx: number) => (
    <>
      <rect x={274} y={420} width={52} height={60} fill={SH} stroke={INK} strokeWidth={7} />
      <path d={torso} fill="#1F3156" {...s8} />
      <g transform={`translate(${dx} 0)`}>
        <path d="M252,462 L292,510 L300,476 Z M348,462 L308,510 L300,476 Z" fill={C_YEL} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        <path d="M300,478 L300,560" stroke="#2C4066" strokeWidth={6} />
        {[500, 530].map((y) => <circle key={y} cx={300} cy={y} r={6} fill={C_YEL} />)}
        {boltBadge(370, 560)}
        <path d="M160,744 Q300,770 440,744" fill="none" stroke={C_YEL} strokeWidth={10} />
      </g>
    </>
  );
  const frontCoverall = (dx: number) => (
    <>
      <rect x={274} y={420} width={52} height={60} fill={SH} stroke={INK} strokeWidth={7} />
      <path d={torso} fill="#24375C" {...s8} />
      <g transform={`translate(${dx} 0)`}>
        <path d="M254,462 L300,512 L346,462 L330,458 L300,490 L270,458 Z" fill="#24375C" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        <path d="M300,500 L300,782" stroke={C_YEL} strokeWidth={6} />
        <rect x={330} y={540} width={70} height={60} rx={8} fill="#2C4370" stroke={INK} strokeWidth={5} />
        <path d="M346,520 L346,556" stroke={C_YEL} strokeWidth={8} strokeLinecap="round" />
        <rect x={210} y={540} width={64} height={22} rx={4} fill="#fff" stroke={INK} strokeWidth={4} />
        <rect x={218} y={547} width={30} height={8} rx={3} fill={C_NAVY} />
        <rect x={176} y={684} width={248} height={14} fill={C_YEL} />
        <rect x={172} y={708} width={256} height={14} fill="#E9EEF5" />
        <rect x={168} y={732} width={264} height={14} fill={C_YEL} />
      </g>
    </>
  );
  const frontJacket = (dx: number) => (
    <>
      <rect x={274} y={420} width={52} height={60} fill={SH} stroke={INK} strokeWidth={7} />
      <path d={torso} fill="#fff" {...s8} />
      <path d={`M196,472 Q236,462 ${270 + dx},466 L${288 + dx},776 Q220,790 154,768 Z`} fill="#1F3156" {...s8} />
      <path d={`M404,472 Q364,462 ${330 + dx},466 L${312 + dx},776 Q380,790 446,768 Z`} fill="#1F3156" {...s8} />
      <path d={`M${270 + dx},466 L${288 + dx},776 M${330 + dx},466 L${312 + dx},776`} stroke={C_YEL} strokeWidth={8} strokeLinecap="round" />
      <path d="M196,472 Q236,458 270,464 L262,500 Q226,492 200,510 Z M404,472 Q364,458 330,464 L338,500 Q374,492 400,510 Z" fill={C_YEL} stroke={INK} strokeWidth={5} strokeLinejoin="round" transform={`translate(${dx / 2} 0)`} />
      <g transform={`translate(${dx} 0)`}>
        {boltBadge(370, 580, 22)}
        <path d="M292,500 L312,500 L304,528 L316,528 L294,560 L298,536 L286,536 Z" fill={C_NAVY} />
      </g>
      <rect x={156} y={748} width={290} height={22} rx={8} fill={C_YEL} stroke={INK} strokeWidth={5} />
    </>
  );
  const frontNavyVest = (dx: number) => (
    <>
      <rect x={274} y={420} width={52} height={60} fill={SH} stroke={INK} strokeWidth={7} />
      <path d={torso} fill={LB} {...s8} />
      <g transform={`translate(${dx} 0)`}>
        <path d="M258,462 L286,506 L300,476 Z M342,462 L314,506 L300,476 Z" fill="#E6F2FF" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        <path d="M300,478 L300,560" stroke="#9FC2E8" strokeWidth={5} />
      </g>
      <path d={`M196,472 Q236,462 ${264 + dx},468 L${282 + dx},776 Q220,790 154,768 Z`} fill={VEST} {...s8} />
      <path d={`M404,472 Q364,462 ${336 + dx},468 L${318 + dx},776 Q380,790 446,768 Z`} fill={VEST} {...s8} />
      <path d={`M226,480 Q214,620 206,760`} fill="none" stroke="#2C4170" strokeWidth={12} strokeLinecap="round" opacity={0.7} />
      {[650, 712].map((y) => (
        <g key={y}>
          <rect x={164 - (y - 650) / 12} y={y} width={114 + dx + (y - 650) / 12} height={24} fill={C_YEL} stroke={INK} strokeWidth={5} />
          <rect x={322 + dx} y={y} width={114 - dx + (y - 650) / 12} height={24} fill={C_YEL} stroke={INK} strokeWidth={5} />
          <rect x={166 - (y - 650) / 12} y={y + 9} width={110 + dx + (y - 650) / 12} height={6} fill="#FFF3C4" />
          <rect x={324 + dx} y={y + 9} width={110 - dx + (y - 650) / 12} height={6} fill="#FFF3C4" />
        </g>
      ))}
      <g transform={`translate(${dx} 0)`}>
        <path d="M284,476 L300,560 L316,476" stroke={C_NAVY} strokeWidth={7} fill="none" strokeLinejoin="round" />
        <rect x={274} y={556} width={52} height={66} rx={8} fill="#fff" stroke={INK} strokeWidth={5} />
        <rect x={274} y={556} width={52} height={14} rx={4} fill={C_YEL} />
        <circle cx={300} cy={588} r={11} fill={SK} stroke={INK} strokeWidth={3} />
        <rect x={284} y={604} width={32} height={7} rx={3} fill={C_NAVY} />
        <circle cx={376} cy={548} r={18} fill={C_YEL} stroke={INK} strokeWidth={4} />
        <path d="M380,534 L368,552 L376,552 L370,564 L386,546 L378,546 L384,534 Z" fill={C_NAVY} />
      </g>
    </>
  );
  const sideNavyVest = (
    <>
      <rect x={278} y={420} width={48} height={60} fill={SH} stroke={INK} strokeWidth={7} />
      <path d="M244,472 Q300,456 356,472 L384,768 Q300,792 214,768 Z" fill={VEST} {...s8} />
      <path d="M332,466 L356,472 L364,560 Z" fill={LB} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      <rect x={220} y={650} width={150} height={24} fill={C_YEL} stroke={INK} strokeWidth={5} />
      <rect x={216} y={712} width={160} height={24} fill={C_YEL} stroke={INK} strokeWidth={5} />
      <path d="M352,480 L372,560" stroke={C_NAVY} strokeWidth={6} />
      <rect x={358} y={556} width={30} height={54} rx={6} fill="#fff" stroke={INK} strokeWidth={5} />
    </>
  );
  const backNavyVest = (
    <>
      <rect x={274} y={420} width={52} height={60} fill={SH} stroke={INK} strokeWidth={7} />
      <path d={torso} fill={VEST} {...s8} />
      <path d="M240,462 Q300,446 360,462 L356,480 Q300,468 244,480 Z" fill={LB} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      <rect x={164} y={650} width={272} height={24} fill={C_YEL} stroke={INK} strokeWidth={5} />
      <rect x={160} y={712} width={280} height={24} fill={C_YEL} stroke={INK} strokeWidth={5} />
      <path d="M190,520 L410,640 M410,520 L190,640" stroke={C_YEL} strokeWidth={20} />
      <path d="M190,520 L410,640 M410,520 L190,640" stroke="#FFF3C4" strokeWidth={5} />
      <path d="M300,480 L300,780" stroke="#2C4170" strokeWidth={6} />
    </>
  );
  const frontVest = (dx: number) => (
    <>
      <rect x={274} y={420} width={52} height={60} fill={SH} stroke={INK} strokeWidth={7} />
      <path d="M196,472 Q300,452 404,472 L446,768 Q300,796 154,768 Z" fill={SHIRT} {...s8} />
      <g transform={`translate(${dx} 0)`}>
        <path d="M262,464 L286,506 L300,474 Z M338,464 L314,506 L300,474 Z" fill="#EEF4FB" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        <path d="M300,480 L300,782" stroke="#9FB6D3" strokeWidth={5} />
        {[540, 610, 680].map((y) => <circle key={y} cx={300} cy={y} r={6} fill={C_NAVY} />)}
      </g>
      <path d={`M196,472 Q236,462 ${262 + dx},466 L${284 + dx},776 Q220,790 154,768 Z`} fill={C_YEL} {...s8} />
      <path d={`M404,472 Q364,462 ${338 + dx},466 L${316 + dx},776 Q380,790 446,768 Z`} fill={C_YEL} {...s8} />
      <path d={`M${262 + dx},466 L${284 + dx},776 M${338 + dx},466 L${316 + dx},776`} stroke={C_NAVY} strokeWidth={10} strokeLinecap="round" />
      {band(168, 650, 108 + dx)}
      {band(324 + dx, 650, 108 - dx)}
      {band(162, 712, 116 + dx)}
      {band(320 + dx, 712, 116 - dx)}
      <g transform={`translate(${dx} 0)`}>
        <path d="M282,478 L236,560 M318,478 L236,560" stroke={C_NAVY} strokeWidth={7} fill="none" strokeLinecap="round" />
        <rect x={206} y={556} width={60} height={70} rx={8} fill="#fff" stroke={INK} strokeWidth={6} />
        <circle cx={236} cy={582} r={13} fill={SK} stroke={INK} strokeWidth={4} />
        <rect x={218} y={602} width={36} height={8} rx={4} fill={C_NAVY} />
      </g>
      <g transform={`translate(${dx} 0)`}>
        <circle cx={378} cy={566} r={26} fill={C_NAVY} stroke={INK} strokeWidth={5} />
        <path d="M384,546 L368,570 L378,570 L370,588 L390,562 L380,562 L388,546 Z" fill={C_YEL} />
      </g>
    </>
  );
  const sideVest = (
    <>
      <rect x={278} y={420} width={48} height={60} fill={SH} stroke={INK} strokeWidth={7} />
      <path d="M244,472 Q300,456 356,472 L384,768 Q300,792 214,768 Z" fill={C_YEL} {...s8} />
      <path d="M340,470 L356,472 L366,770" fill="none" stroke={C_NAVY} strokeWidth={10} strokeLinecap="round" />
      <rect x={220} y={650} width={150} height={22} fill="#E9EEF5" stroke={C_NAVY} strokeWidth={5} />
      <rect x={216} y={712} width={160} height={22} fill="#E9EEF5" stroke={C_NAVY} strokeWidth={5} />
      <path d="M332,466 L350,470 L340,500 Z" fill="#EEF4FB" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
    </>
  );

  // ช่างไฟแลบ colours
  const OSH = '#FF8A1F';
  const OSH_D = '#E06A0A';
  const DEN = '#2F64B5';
  const DEN_D = '#244E92';
  const BELT = '#6B4226';
  const strap = (x1: number, x2: number) => (
    <>
      <path d={`M${x1},468 L${x2},566`} stroke={INK} strokeWidth={42} strokeLinecap="round" />
      <path d={`M${x1},468 L${x2},566`} stroke={DEN} strokeWidth={28} strokeLinecap="round" />
      <circle cx={x2} cy={566} r={11} fill={C_YEL} stroke={INK} strokeWidth={4} />
    </>
  );
  const toolPouch = (x: number) => (
    <g>
      <rect x={x + 8} y={672} width={12} height={52} rx={4} fill="#B9C3D2" stroke={INK} strokeWidth={4} />
      <rect x={x + 4} y={650} width={20} height={34} rx={7} fill="#E5484D" stroke={INK} strokeWidth={4} />
      <path d={`M${x + 44},726 L${x + 44},660 m-12,0 a12,12 0 1 1 24,0 l-6,0 l0,10 l-12,0 l0,-10 Z`} fill="#B9C3D2" stroke={INK} strokeWidth={4} strokeLinejoin="round" />
      <path d={`M${x - 6},718 L${x + 70},718 L${x + 64},800 Q${x + 32},810 ${x},800 Z`} fill={OSH} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      <path d={`M${x - 6},718 L${x + 70},718 L${x + 68},740 L${x - 4},740 Z`} fill={OSH_D} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
    </g>
  );
  // blue work coverall (one piece, long sleeves) with an orange bolt patch, over a hint of orange tee
  const bolt = (x: number, y: number, k = 1, fill = OSH) => (
    <path d={`M${x + 6 * k},${y - 22 * k} L${x - 12 * k},${y + 4 * k} L${x},${y + 4 * k} L${x - 8 * k},${y + 24 * k} L${x + 14 * k},${y - 4 * k} L${x + 2 * k},${y - 4 * k} L${x + 12 * k},${y - 22 * k} Z`} fill={fill} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
  );
  const frontOveralls = (dx: number) => (
    <>
      <rect x={274} y={420} width={52} height={60} fill={SH} stroke={INK} strokeWidth={7} />
      <path d={torso} fill={DEN} {...s8} />
      <g transform={`translate(${dx} 0)`}>
        <path d="M276,466 L300,500 L324,466 Z" fill={OSH} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        <path d="M246,460 L292,520 L300,488 L276,462 Z M354,460 L308,520 L300,488 L324,462 Z" fill={DEN_D} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        <path d="M300,500 L300,690" stroke={DEN_D} strokeWidth={6} />
        <rect x={214} y={560} width={64} height={56} rx={8} fill={DEN_D} stroke={INK} strokeWidth={5} />
        <path d="M214,578 L278,578" stroke={INK} strokeWidth={4} />
        <rect x={336} y={556} width={58} height={58} rx={12} fill={OSH} stroke={INK} strokeWidth={5} />
        {bolt(365, 585, 0.9, C_YEL)}
        <path d="M184,560 Q178,640 172,740" fill="none" stroke={DEN_D} strokeWidth={12} strokeLinecap="round" />
      </g>
      <rect x={162} y={690} width={276} height={34} rx={8} fill={BELT} stroke={INK} strokeWidth={6} />
      <rect x={282 + dx} y={686} width={36} height={42} rx={6} fill="#C9D4E5" stroke={INK} strokeWidth={5} />
      <rect x={292 + dx} y={698} width={16} height={18} rx={3} fill={BELT} />
      {toolPouch(178)}
      <rect x={370} y={712} width={44} height={56} rx={8} fill={BELT} stroke={INK} strokeWidth={5} />
    </>
  );
  const sideOveralls = (
    <>
      <rect x={278} y={420} width={48} height={60} fill={SH} stroke={INK} strokeWidth={7} />
      <path d="M244,472 Q300,456 356,472 L384,768 Q300,792 214,768 Z" fill={DEN} {...s8} />
      <path d="M320,464 L358,474 L346,520 Z" fill={DEN_D} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      <rect x={210} y={690} width={180} height={34} rx={8} fill={BELT} stroke={INK} strokeWidth={6} />
      {toolPouch(218)}
    </>
  );
  const backOveralls = (
    <>
      <rect x={274} y={420} width={52} height={60} fill={SH} stroke={INK} strokeWidth={7} />
      <path d={torso} fill={DEN} {...s8} />
      <path d="M232,462 Q300,446 368,462 L362,492 Q300,478 238,492 Z" fill={DEN_D} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      <rect x={230} y={540} width={140} height={90} rx={14} fill={OSH} stroke={INK} strokeWidth={5} />
      {bolt(300, 585, 1.4, C_YEL)}
      <rect x={162} y={690} width={276} height={34} rx={8} fill={BELT} stroke={INK} strokeWidth={6} />
    </>
  );
  const sideCoat = (
    <>
      <rect x={278} y={420} width={48} height={60} fill={SH} stroke={INK} strokeWidth={7} />
      <path d="M244,472 Q300,456 356,472 L384,768 Q300,792 214,768 Z" fill={COAT} {...s8} />
      <path d="M334,468 L356,472 L362,560 Z" fill={C_NAVY} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      <path d="M356,486 L368,520 L360,520 L372,560" fill="none" stroke={C_YEL} strokeWidth={9} strokeLinecap="round" />
    </>
  );
  const boot = (cx: number, dir = 1) => (
    <g>
      <path d={`M${cx - 40},846 L${cx - 40},${872} Q${cx - 44},890 ${cx - 30},892 L${cx + 40 + dir * 22},892 Q${cx + 56 + dir * 10},892 ${cx + 50},874 Q${cx + 40},852 ${cx + 30},846 Z`} fill="#3A2A22" {...s8} />
      <rect x={cx - 46} y={884} width={100 + dir * 18} height={12} rx={6} fill="#1A1210" />
    </g>
  );
  const cargo = (x: number) => (
    <g>
      <rect x={x} y={735} width={70} height={124} rx={14} fill={VEST} {...s8} />
      <rect x={x + (x < 300 ? 6 : 26)} y={782} width={38} height={36} rx={6} fill="#24375E" stroke={INK} strokeWidth={5} />
    </g>
  );
  const ovLeg = (x: number) => (
    <g>
      <rect x={x} y={735} width={70} height={124} rx={14} fill={DEN} {...s8} />
      <rect x={x + 10} y={772} width={50} height={36} rx={14} fill={DEN_D} stroke={INK} strokeWidth={4} strokeDasharray="8 6" />
    </g>
  );
  const legs = ov ? (
    side ? (
      <>
        {ovLeg(264)}
        {boot(306)}
      </>
    ) : (
      <>
        {ovLeg(216)}
        {ovLeg(314)}
        {boot(250 + (tq ? 10 : 0), -1)}
        {boot(350 + (tq ? 14 : 0), 1)}
      </>
    )
  ) : nv ? (
    side ? (
      <>
        {cargo(264)}
        {boot(306)}
      </>
    ) : (
      <>
        {cargo(216)}
        {cargo(314)}
        {boot(250 + (tq ? 10 : 0), -1)}
        {boot(350 + (tq ? 14 : 0), 1)}
      </>
    )
  ) : side ? (
    <>
      <rect x={262} y={735} width={76} height={130} rx={14} fill={C_PANTS} {...s8} />
      <ellipse cx={322} cy={872} rx={66} ry={24} fill={C_NAVY} />
    </>
  ) : (
    <>
      <rect x={218} y={735} width={68} height={130} rx={14} fill={C_PANTS} {...s8} />
      <rect x={314} y={735} width={68} height={130} rx={14} fill={C_PANTS} {...s8} />
      <ellipse cx={244 + (tq ? 10 : 0)} cy={872} rx={54} ry={24} fill={C_NAVY} />
      <ellipse cx={356 + (tq ? 14 : 0)} cy={872} rx={54} ry={24} fill={C_NAVY} />
    </>
  );

  // ---- props held in the right hand ----
  const [hx, hy] = r.hand;
  const glow = 0.25 + 0.12 * Math.sin(frame / 4);
  const prop =
    pose === 'holdBulb' ? (
      <g transform={`translate(${hx} ${hy - 86})`}>
        <circle r={96} fill={C_YEL} opacity={glow} />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <line key={a} x1={0} y1={-82} x2={0} y2={-104} stroke={C_YEL} strokeWidth={9} strokeLinecap="round" transform={`rotate(${a})`} />
        ))}
        <path d="M-26,40 Q-58,14 -58,-18 Q-58,-70 0,-70 Q58,-70 58,-18 Q58,14 26,40 Z" fill="#FFE27A" {...s8} />
        <path d="M-14,10 L-6,-14 L0,6 L6,-14 L14,10" fill="none" stroke="#E0A800" strokeWidth={6} strokeLinejoin="round" />
        <path d="M-34,-30 Q-30,-52 -12,-58" fill="none" stroke="#fff" strokeWidth={8} strokeLinecap="round" opacity={0.85} />
        <rect x={-28} y={38} width={56} height={18} rx={6} fill="#9FB0C8" stroke={INK} strokeWidth={6} />
        <rect x={-24} y={54} width={48} height={18} rx={6} fill="#9FB0C8" stroke={INK} strokeWidth={6} />
      </g>
    ) : pose === 'holdPlug' ? (
      <g>
        <path d={`M${hx - 20},${hy + 20} Q${hx - 60},${hy + 160} ${hx + 30},${hy + 220} T${hx + 40},${hy + 360}`} fill="none" stroke={INK} strokeWidth={16} strokeLinecap="round" />
        <path d={`M${hx - 20},${hy + 20} Q${hx - 60},${hy + 160} ${hx + 30},${hy + 220} T${hx + 40},${hy + 360}`} fill="none" stroke="#3A4F7A" strokeWidth={8} strokeLinecap="round" />
        <g transform={`translate(${hx} ${hy}) rotate(-20)`}>
          <rect x={44} y={-22} width={44} height={12} rx={3} fill="#C9D4E5" stroke={INK} strokeWidth={5} />
          <rect x={44} y={10} width={44} height={12} rx={3} fill="#C9D4E5" stroke={INK} strokeWidth={5} />
          <rect x={-10} y={-40} width={62} height={80} rx={14} fill={C_NAVY} stroke={INK} strokeWidth={7} />
          <path d="M28,-20 L16,2 L26,2 L18,24 L36,-4 L26,-4 L34,-20 Z" fill={C_YEL} />
        </g>
      </g>
    ) : pose === 'holdMeter' ? (
      <g transform={`translate(${hx} ${hy})`}>
        <path d="M-30,30 Q-60,140 -10,220" fill="none" stroke="#E5484D" strokeWidth={9} strokeLinecap="round" />
        <path d="M30,30 Q70,150 30,230" fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" />
        <rect x={-48} y={-130} width={96} height={150} rx={16} fill={C_YEL} {...s8} />
        <rect x={-34} y={-116} width={68} height={40} rx={6} fill="#BFEBD3" stroke={INK} strokeWidth={5} />
        <path d="M-24,-96 L-14,-96 M-6,-104 L-6,-88 M4,-96 L24,-96" stroke={INK} strokeWidth={5} strokeLinecap="round" />
        <circle cx={0} cy={-34} r={24} fill={C_NAVY} stroke={INK} strokeWidth={5} />
        <path d="M0,-34 L14,-48" stroke="#fff" strokeWidth={6} strokeLinecap="round" />
      </g>
    ) : pose === 'screwdriver' ? (
      <g transform={`translate(${hx} ${hy})`}>
        {[0, 1, 2].map((i) => (
          <path key={i} d="M0,-14 L-8,2 L0,2 L-6,16" transform={`translate(${-20 + i * 30} ${-150 - (i % 2) * 20}) scale(${1 + 0.4 * Math.abs(Math.sin(frame / 4 + i))})`} fill="none" stroke={C_YEL} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </g>
    ) : pose === 'chart' ? (
      <g transform={`translate(${hx - 60} ${hy - 250}) scale(1.35)`}>
        <rect x={-60} y={0} width={190} height={170} rx={14} fill="#fff" {...s8} />
        <rect x={-36} y={102} width={32} height={46} rx={4} fill={C_NAVY} />
        <rect x={10} y={72} width={32} height={76} rx={4} fill={C_NAVY} />
        <rect x={56} y={36} width={32} height={112} rx={4} fill={C_YEL} stroke={INK} strokeWidth={5} />
        <path d="M-36,80 L14,52 L44,62 L96,18" fill="none" stroke="#E5484D" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
        <path d="M80,16 L100,14 L96,34" fill="none" stroke="#E5484D" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
      </g>
    ) : null;

  // tools drawn over the gloved hands
  const screwEl = (
    <g transform={`translate(${hx} ${hy}) rotate(${-8 + Math.sin(frame / 3) * 10}) scale(1.35)`}>
      <rect x={-7} y={-126} width={14} height={80} rx={4} fill="#C9D4E5" stroke={INK} strokeWidth={5} />
      <path d="M-7,-126 L0,-140 L7,-126 Z" fill="#C9D4E5" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      <rect x={-17} y={-60} width={34} height={70} rx={12} fill="#E5484D" stroke={INK} strokeWidth={6} />
      <rect x={-17} y={-30} width={34} height={10} fill={C_YEL} />
    </g>
  );
  const pc = mixP(l.hand, r.hand, 0.5);
  const snip = Math.sin(frame / 3) * 6;
  const pliersEl = (
    <g transform={`translate(${pc[0]} ${pc[1] + 40}) scale(0.8)`}>
      <path d={`M-60,40 Q-30,${-10 - snip} 0,-60 M60,40 Q30,${-10 - snip} 0,-60`} fill="none" stroke={INK} strokeWidth={26} strokeLinecap="round" />
      <path d={`M-60,40 Q-30,${-10 - snip} 0,-60 M60,40 Q30,${-10 - snip} 0,-60`} fill="none" stroke="#E5484D" strokeWidth={14} strokeLinecap="round" />
      <path d={`M-8,-56 L${-14 - snip},-110 M8,-56 L${14 + snip},-110`} stroke="#9FB0C8" strokeWidth={14} strokeLinecap="round" />
      <circle cx={0} cy={-58} r={9} fill="#9FB0C8" stroke={INK} strokeWidth={4} />
      <path d="M-120,-116 Q-40,-90 0,-112 Q50,-134 130,-112" fill="none" stroke={INK} strokeWidth={14} strokeLinecap="round" />
      <path d="M-120,-116 Q-40,-90 0,-112 Q50,-134 130,-112" fill="none" stroke="#3B82F6" strokeWidth={7} strokeLinecap="round" />
      <path d="M-110,-96 Q-30,-74 4,-96 Q50,-116 120,-96" fill="none" stroke={INK} strokeWidth={14} strokeLinecap="round" />
      <path d="M-110,-96 Q-30,-74 4,-96 Q50,-116 120,-96" fill="none" stroke="#E5484D" strokeWidth={7} strokeLinecap="round" />
    </g>
  );

  const fxEl = (
    <>
      {fx === 'sweat' && (
        <path transform={`translate(${side ? 200 : 452} ${200 + (frame % 30)})`} d="M0,-26 Q18,0 12,12 Q0,26 -12,12 Q-18,0 0,-26 Z" fill="#7FD3FF" stroke={INK} strokeWidth={5} />
      )}
      {fx === 'tears' && (
        <g fill="#7FD3FF" stroke={INK} strokeWidth={4}>
          {[214, 386].map((x) => (
            <path key={x} transform={`translate(${x} ${336 + ((frame * 2) % 50)})`} d="M0,-16 Q12,0 8,8 Q0,16 -8,8 Q-12,0 0,-16 Z" />
          ))}
        </g>
      )}
      {fx === 'anger' && (
        <g transform={`translate(430 250) scale(${1 + 0.12 * Math.sin(frame / 2)})`} stroke="#FF5C5C" strokeWidth={10} strokeLinecap="round" fill="none">
          <path d="M-26,-8 Q-10,-8 -8,-26 M26,-8 Q10,-8 8,-26 M-26,8 Q-10,8 -8,26 M26,8 Q10,8 8,26" />
        </g>
      )}
      {fx === 'question' && (
        <text x={470} y={130 + Math.sin(frame / 6) * 6} fontSize={100} fontWeight={800} fill={C_YEL} stroke={INK} strokeWidth={6} paintOrder="stroke" fontFamily="sans-serif">?</text>
      )}
      {fx === 'sparkle' &&
        [[120, 150, 0], [486, 120, 2], [500, 290, 4]].map(([x, y, ph], i) => (
          <path
            key={i}
            transform={`translate(${x} ${y}) scale(${0.5 + 0.35 * Math.abs(Math.sin(frame / 6 + ph))})`}
            d="M0,-30 Q4.8,-4.8 30,0 Q4.8,4.8 0,30 Q-4.8,4.8 -30,0 Q-4.8,-4.8 0,-30Z"
            fill={C_YEL}
            stroke={INK}
            strokeWidth={4}
          />
        ))}
    </>
  );

  const sideArm: ArmPose = {elbow: [316, 615], hand: [332, 712], type: 'fist'};
  const SLEEVE = ov ? '#2F64B5' : nv ? LB : young ? (outfit === 'vest' ? SHIRT : outfit === 'coverall' ? '#24375C' : '#1F3156') : COAT;
  const HANDC = ys.gloves ?? SK;
  const figure = (
    <g transform={`translate(${shake} ${bob})`}>
      {pose === 'idea' && (
        <g transform={`translate(520 40) scale(${Math.min(1, frame / 6) * 0.8})`} opacity={Math.min(1, frame / 6)}>
          <circle r={70} fill={C_YEL} opacity={0.25 + 0.1 * Math.sin(frame / 3)} />
          <circle r={42} fill={C_YEL} stroke={INK} strokeWidth={8} />
          <rect x={-20} y={36} width={40} height={30} rx={6} fill="#9FB0C8" stroke={INK} strokeWidth={8} />
          <path d="M-12,-6 L0,10 L12,-6" fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" />
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <line key={a} x1={0} y1={-58} x2={0} y2={-80} stroke={C_YEL} strokeWidth={9} strokeLinecap="round" transform={`rotate(${a})`} />
          ))}
        </g>
      )}
      <g transform={BODY_T}>
        {legs}
        {ov
          ? back ? backOveralls : side ? sideOveralls : frontOveralls(tq ? 22 : 0)
          : nv
          ? back ? backNavyVest : side ? sideNavyVest : frontNavyVest(tq ? 22 : 0)
          : young ? (side ? sideVest : ({vest: frontVest, polo: frontPolo, coverall: frontCoverall, jacket: frontJacket, navyvest: frontNavyVest, overalls: frontOveralls} as const)[outfit](tq ? 22 : 0)) : side ? sideCoat : frontCoat(tq ? 22 : 0)}
      </g>
      <g transform={HEAD_T}>
        <g transform={`rotate(${tilt} 300 430)`}>{head}</g>
      </g>
      <g transform={BODY_T}>
        {side ? (
          <Arm shoulder={[300, 500]} a={sideArm} wave={0} sleeve={SLEEVE} width={58} hand={HANDC} short={nv} />
        ) : back ? (
          <>
            <Arm shoulder={L_SHOULDER} a={ARMS.idle.l} wave={0} sleeve={ov ? SLEEVE : nv ? LB : COAT} width={58} hand={HANDC} short={nv} />
            <Arm shoulder={R_SHOULDER} a={ARMS.idle.r} wave={0} sleeve={ov ? SLEEVE : nv ? LB : COAT} width={58} hand={HANDC} short={nv} />
          </>
        ) : (
          <>
            {prop}
            <Arm shoulder={L_SHOULDER} a={l} wave={0} sleeve={SLEEVE} width={58} hand={HANDC} short={nv} />
            {pose === 'pliers' && pliersEl}
            <Arm shoulder={R_SHOULDER} a={r} wave={waveRot} sleeve={SLEEVE} width={58} hand={HANDC} short={nv} />
            {pose === 'screwdriver' && screwEl}
          </>
        )}
      </g>
      {!back && <g transform={HEAD_T}>{fxEl}</g>}
      {pose === 'shock' && frame < 30 && (
        <g stroke={C_YEL} strokeWidth={10} strokeLinecap="round" opacity={1 - frame / 30}>
          <line x1={70} y1={150} x2={30} y2={120} />
          <line x1={60} y1={220} x2={10} y2={216} />
          <line x1={530} y1={150} x2={570} y2={120} />
          <line x1={540} y1={220} x2={590} y2={216} />
        </g>
      )}
    </g>
  );

  return (
    <svg viewBox="0 0 600 900" width="100%" height="100%" style={{overflow: 'visible'}}>
      {/* the side view is drawn facing right, then mirrored so the pencil ear faces the viewer */}
      {side ? <g transform="translate(600 0) scale(-1 1)">{figure}</g> : figure}
    </svg>
  );
};
