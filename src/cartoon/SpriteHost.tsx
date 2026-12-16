import React from 'react';
import {Img, staticFile} from 'remotion';
import type {Pose} from './Scientist';

// "ช่างไฟแลบ" (look 'changfai'): the channel owner's own electrician character, drawn as a set of poses
// (character sheets the owner made, cut out to transparent images in public/characters/changfai).
// Each clip pose maps to the closest picture. His body stays still; while the voice plays only his mouth
// moves (closed / small / open / wide, from the voice level). He walks in at the start, takes a couple
// of steps when a new slide comes in, and walks out at the end.

type Sprite = {file: string; w: number; h: number; fig: number; flip?: boolean};
// fig = his height in the picture if he stood upright (keeps his size the same across pictures)
const S = (file: string, w: number, h: number, fig = h, flip = false): Sprite => ({file, w, h, fig, flip});
export const SPRITES = {
  present: S('present', 552, 901, 890, true),
  point: S('point', 523, 876, 866),
  ideaFinger: S('idea-finger', 539, 873, 863),
  wavePoint: S('wave-point', 579, 972, 960),
  waveBag: S('wave-bag', 526, 875, 865),
  waveToolbox: S('wave-toolbox', 556, 863, 853),
  clipboardWave: S('clipboard-wave', 559, 972, 960),
  meter: S('meter', 545, 973, 960),
  meterTape: S('meter-tape', 564, 853, 843),
  bigBulb: S('big-bulb', 473, 752, 742),
  bulbFist: S('bulb-fist', 415, 573, 563),
  thumbsCable: S('thumbs-cable', 360, 583, 573),
  thumbsScrewdriver: S('thumbs-screwdriver', 455, 646, 600),
  warnSign: S('warn-sign', 526, 717, 707),
  confusedMap: S('confused-map', 486, 844, 834),
  // worried-map is drawn with an all-orange cap, off-model next to every other pose (blue cap): poses that used it now use confused-map
  worriedMap: S('worried-map', 300, 582, 572),
  cables: S('cables', 513, 935, 925),
  pliersKneel: S('pliers-kneel', 516, 662, 850),
  socketKneel: S('socket-kneel', 495, 658, 840),
  socketKneel2: S('socket-kneel2', 591, 612, 780),
  panelMeter: S('panel-meter', 616, 541, 450, true),
  panelKneel: S('panel-kneel', 567, 659, 840, true),
  panelTorch: S('panel-torch', 670, 964, 950),
  ladderClimb: S('ladder-climb', 580, 931, 760),
  ladderCut: S('ladder-cut', 585, 913, 700),
  ladderLight: S('ladder-light', 557, 875, 640),
  fixLamp: S('fix-lamp', 454, 992, 800),
  carryLadder: S('carry-ladder', 517, 610, 590),
  walkLadder: S('walk-ladder', 695, 653, 600),
} as const;
export type SpriteName = keyof typeof SPRITES;

// Mouth of each picture (source pixels: x0, y0, x1, y1) and its resting mood. The '-nm' copy of the picture
// has that mouth painted out, so a drawn mouth can move with the voice.
export const MOUTHS: Partial<Record<string, [number, number, number, number, 'smile' | 'frown']>> = {
  'big-bulb': [224, 257, 304, 289, 'smile'],
  'bulb-fist': [174, 196, 238, 223, 'smile'],
  'cables': [263, 332, 378, 392, 'smile'],
  'carry-ladder': [209, 203, 262, 217, 'smile'],
  'clipboard-wave': [204, 316, 315, 374, 'smile'],
  'confused-map': [232, 324, 275, 338, 'frown'],
  'fix-lamp': [187, 396, 240, 435, 'smile'],
  'idea-finger': [203, 281, 304, 325, 'smile'],
  'ladder-climb': [265, 258, 317, 272, 'smile'],
  'ladder-cut': [216, 255, 270, 270, 'smile'],
  'ladder-light': [205, 293, 263, 312, 'smile'],
  'meter': [234, 369, 326, 397, 'smile'],
  'meter-tape': [253, 276, 343, 322, 'smile'],
  'panel-kneel': [314, 261, 369, 277, 'smile'],
  'panel-meter': [418, 195, 477, 218, 'smile'],
  'pliers-kneel': [249, 271, 304, 286, 'smile'],
  'point': [200, 289, 280, 339, 'smile'],
  'present': [226, 330, 328, 392, 'smile'],
  'socket-kneel': [259, 260, 336, 295, 'smile'],
  'socket-kneel2': [338, 226, 400, 262, 'smile'],
  'thumbs-cable': [135, 195, 198, 224, 'smile'],
  'thumbs-screwdriver': [158, 254, 235, 292, 'smile'],
  'walk-ladder': [286, 231, 356, 264, 'smile'],
  'warn-sign': [178, 260, 231, 303, 'frown'],
  'wave-bag': [250, 289, 348, 339, 'smile'],
  'wave-point': [223, 347, 334, 405, 'smile'],
  'wave-toolbox': [228, 311, 323, 368, 'smile'],
  'worried-map': [137, 225, 165, 234, 'frown'],
};

export const POSE_SPRITE: Record<Pose, SpriteName> = {
  idle: 'present',
  talk: 'present',
  present: 'present',
  presentSide: 'present',
  point: 'point',
  pointUp: 'ideaFinger',
  idea: 'ideaFinger',
  think: 'confusedMap',
  curious: 'confusedMap',
  shock: 'confusedMap',
  surprised: 'wavePoint',
  scared: 'confusedMap',
  worried: 'confusedMap',
  sad: 'confusedMap',
  happy: 'bulbFist',
  laugh: 'ideaFinger',
  proud: 'thumbsScrewdriver',
  thumbs: 'thumbsCable',
  wave: 'wavePoint',
  warn: 'warnSign',
  angry: 'warnSign',
  confused: 'confusedMap',
  shrug: 'confusedMap',
  facepalm: 'confusedMap',
  holdBulb: 'bigBulb',
  holdPlug: 'thumbsCable',
  chart: 'clipboardWave',
  holdMeter: 'meter',
  screwdriver: 'thumbsScrewdriver',
  pliers: 'pliersKneel',
  // work scenes (this character only; the drawn hosts fall back to a close pose)
  ladder: 'ladderClimb',
  fixLight: 'ladderLight',
  cutWire: 'ladderCut',
  fixLamp: 'fixLamp',
  panel: 'panelMeter',
  panelCheck: 'panelTorch',
  panelFix: 'panelKneel',
  socket: 'socketKneel',
  carryLadder: 'carryLadder',
  toolbox: 'waveToolbox',
  cables: 'cables',
};

const TARGET = 760; // his standing height on the 1080x1920 frame
const MAX_W = 660;
const LINE = '#2A1814';

// A mouth drawn in the picture's own pixels, matched to the sheet's line weight and colours.
const Mouth: React.FC<{box: [number, number, number, number, 'smile' | 'frown']; open: number; id: string}> = ({box, open, id}) => {
  const [x0, y0, x1, y1, mood] = box;
  const C = (x0 + x1) / 2;
  const W = Math.max(44, Math.min(92, x1 - x0)) * (mood === 'frown' ? 0.8 : 1);
  const T = y0 + Math.min(y1 - y0, 22) * 0.35;
  const sw = 5.5;
  if (open <= 0.05) {
    const d =
      mood === 'frown'
        ? `M${C - W * 0.4},${T + 12} Q${C},${T} ${C + W * 0.4},${T + 12}`
        : `M${C - W / 2},${T + 4} Q${C},${T + 4 + W * 0.24} ${C + W / 2},${T + 4}`;
    return <path d={d} fill="none" stroke={LINE} strokeWidth={sw} strokeLinecap="round" />;
  }
  const w = mood === 'frown' ? W * (0.55 + 0.15 * open) : W * (0.7 + 0.3 * open);
  const H = W * (0.16 + 0.4 * open);
  const top = mood === 'frown' ? -H * 0.18 : W * 0.1; // upper lip curve: smiling dips, worried arches
  const d = `M${C - w / 2},${T} Q${C},${T + top} ${C + w / 2},${T} Q${C + w / 2},${T + H * 1.25} ${C},${T + H * 1.25} Q${C - w / 2},${T + H * 1.25} ${C - w / 2},${T} Z`;
  return (
    <g>
      <clipPath id={id}>
        <path d={d} />
      </clipPath>
      <path d={d} fill="#5E1A1C" />
      <g clipPath={`url(#${id})`}>
        <ellipse cx={C} cy={T + H * 1.15} rx={w * 0.32} ry={H * 0.42} fill="#E46F7A" />
        {mood === 'smile' && open > 0.5 && <rect x={C - w / 2} y={T - 10} width={w} height={10 + H * 0.24 + top * 0.6} fill="#FFFFFF" />}
      </g>
      <path d={d} fill="none" stroke={LINE} strokeWidth={sw} strokeLinejoin="round" />
    </g>
  );
};

export const SpriteHost: React.FC<{
  pose: Pose;
  from?: Pose;
  frame: number;
  mouth: number;
  speaking?: boolean;
  bottom: number;
  left: number;
  dur?: number; // scene length in frames
  walkIn?: boolean; // first scene: walk in from the left edge
  walkOut?: boolean; // last scene: walk out to the right at the end
  // Acting (owner, 16 Dec 2026: "he should do things that fit the clip, not stand and talk"): the picture to show
  // now, the one before it, frames since the switch, and where he stands (px from his spot) now and before.
  act?: {sprite: SpriteName; prev?: SpriteName; since: number; dx: number; dy: number; pdx: number; pdy: number};
  alive?: boolean; // breathe and bob with the voice instead of standing frozen
}> = ({pose, from, frame, mouth, speaking = false, bottom, left, dur = 0, walkIn = false, walkOut = false, act, alive = false}) => {
  const sp = SPRITES[act?.sprite ?? POSE_SPRITE[pose] ?? 'present'];
  const k = Math.min(TARGET / sp.fig, MAX_W / sp.w);
  const w = sp.w * k;
  const h = sp.h * k;
  const box = MOUTHS[sp.file];
  // Walking: in from the left at the start of the clip, a couple of steps toward the board when a new
  // slide comes in, out to the right at the very end. A step = a small hop with a tilt; between walks he
  // stands still and only his mouth moves.
  const changed = !act && from !== undefined && POSE_SPRITE[from] !== POSE_SPRITE[pose];
  let dx = 0;
  let walking = 0; // 0..1 how far through a walk; -1 = not walking
  let steps = 0;
  let span = 0;
  const IN = 22;
  const OUT = 24;
  if (walkIn && frame < IN) {
    walking = frame / IN;
    steps = 4;
    span = -(left + w + 40);
    dx = span * Math.pow(1 - walking, 1.6);
  } else if (walkOut && dur > OUT * 3 && frame > dur - OUT) {
    walking = (frame - (dur - OUT)) / OUT;
    steps = 4;
    dx = (1080 - left + 40) * Math.pow(walking, 1.6);
  } else if (changed && frame < 12) {
    walking = frame / 12;
    steps = 0;
    dx = -40 * (1 - (0.5 - 0.5 * Math.cos(Math.PI * walking)));
  } else walking = -1;
  // No hop and no tilt: the owner wants him to stand (or glide) still while only his mouth moves.
  // A walk is a smooth ease with a very small gait bob; the face is always the mouth-less picture with the
  // drawn mouth (resting when he is quiet), so the picture never swaps mid-scene.
  const ph = walking >= 0 ? walking * steps * Math.PI : 0;
  let hop = walking >= 0 ? -Math.abs(Math.sin(ph)) * (alive ? 14 : 3) : 0;
  let tilt = alive && walking >= 0 ? Math.sin(ph) * 3 : 0;
  let sx = 1;
  let sy = 1;
  let ax = 0;
  let ay = 0;
  if (act) {
    // walk to the new spot with a bouncy gait, and a little hop (squash and stretch) when the picture changes
    const q = Math.min(1, act.since / 16);
    const e = q * q * (3 - 2 * q);
    ax = act.pdx + (act.dx - act.pdx) * e;
    ay = act.pdy + (act.dy - act.pdy) * e;
    const moving = Math.hypot(act.dx - act.pdx, act.dy - act.pdy) > 4 && q < 1;
    if (moving) {
      hop += -Math.abs(Math.sin(q * 3 * Math.PI)) * 16;
      tilt += Math.sin(q * 3 * Math.PI) * 4;
    }
    if (act.prev && act.prev !== act.sprite && act.since < 12) {
      const h = Math.sin((Math.PI * act.since) / 12);
      hop += -h * 22;
      sy *= 1 + 0.06 * h;
      sx *= 1 - 0.04 * h;
    }
  }
  if (alive) {
    // breathing, and a small nod on loud syllables
    sy *= 1 + 0.012 * Math.sin(frame / 11);
    hop += -mouth * (speaking ? 4 : 0);
    tilt += speaking ? Math.sin(frame / 9) * 1.2 : Math.sin(frame / 23) * 0.6;
  }
  const lips = !!box;
  if (!speaking) mouth = 0;
  const flip = sp.flip ? 'scaleX(-1)' : undefined;
  return (
    <div
      style={{
        position: 'absolute',
        left: left + dx + ax,
        top: bottom - h + hop + ay,
        width: w,
        height: h,
        transformOrigin: '50% 100%',
        transform: `rotate(${tilt}deg) scale(${sx}, ${sy})`,
      }}
    >
      <Img src={staticFile(`characters/changfai/${sp.file}${lips ? '-nm' : ''}.webp`)} style={{position: 'absolute', width: '100%', height: '100%', transform: flip}} />
      {lips && (
        <svg viewBox={`0 0 ${sp.w} ${sp.h}`} style={{position: 'absolute', width: '100%', height: '100%', transform: flip}}>
          <Mouth box={box} open={mouth} id={`mouth-${sp.file}`} />
        </svg>
      )}
    </div>
  );
};
