import React from 'react';
import {Img, staticFile} from 'remotion';
import type {Pose} from './Scientist';

// "ช่างไฟแลบ" (look 'changfai'): the channel owner's own electrician character, drawn as a set of poses
// (character sheets the owner made, cut out to transparent images in public/characters/changfai).
// Each clip pose maps to the closest picture. While the voice plays he bobs and squashes a little with
// the voice level, so he reads as the one talking; a new pose pops in with a small bounce.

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

export const POSE_SPRITE: Record<Pose, SpriteName> = {
  idle: 'present',
  talk: 'present',
  present: 'present',
  presentSide: 'present',
  point: 'point',
  pointUp: 'ideaFinger',
  idea: 'ideaFinger',
  think: 'confusedMap',
  curious: 'worriedMap',
  shock: 'worriedMap',
  surprised: 'wavePoint',
  scared: 'worriedMap',
  worried: 'worriedMap',
  sad: 'worriedMap',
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

export const SpriteHost: React.FC<{pose: Pose; from?: Pose; frame: number; mouth: number; bottom: number; left: number}> = ({
  pose,
  from,
  frame,
  mouth,
  bottom,
  left,
}) => {
  const sp = SPRITES[POSE_SPRITE[pose] ?? 'present'];
  const k = Math.min(TARGET / sp.fig, MAX_W / sp.w);
  const w = sp.w * k;
  const h = sp.h * k;
  const m = Math.max(0, Math.min(1, mouth));
  const talking = m > 0.05 ? 1 : 0;
  // pop in when the pose changes
  const changed = from !== undefined && POSE_SPRITE[from] !== POSE_SPRITE[pose];
  const t = Math.min(1, frame / 9);
  const pop = changed ? 0.9 + 0.1 * (1 - Math.pow(1 - t, 3)) + Math.sin(t * Math.PI) * 0.05 : 1;
  // breathing, a bounce on loud syllables, a small sway while talking
  const bob = Math.sin(frame / 12) * 5 - m * 10;
  const sy = 1 + m * 0.035 + Math.sin(frame / 12) * 0.006;
  const sx = 1 - m * 0.015;
  const rot = Math.sin(frame / 9) * 1.6 * talking;
  return (
    <div
      style={{
        position: 'absolute',
        left,
        top: bottom - h,
        width: w,
        height: h,
        transformOrigin: '50% 100%',
        transform: `translateY(${bob}px) rotate(${rot}deg) scale(${pop * sx}, ${pop * sy})`,
      }}
    >
      <Img
        src={staticFile(`characters/changfai/${sp.file}.webp`)}
        style={{width: '100%', height: '100%', transform: sp.flip ? 'scaleX(-1)' : undefined}}
      />
    </div>
  );
};
