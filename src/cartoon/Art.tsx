import React from 'react';
import {INK} from './Scientist';

// Hand-drawn style illustrations shown on the lab board for `media` scenes in the cartoon template.
// Drawn here (not stock or AI) so the whole clip shares one look and the channel owns every picture.
// Each one fills an 880x560 box.

const Y = '#FFC629';
const ICE = '#7FD3FF';

export const ART_KEYS = ['ac-bedroom', 'energy-label'] as const;
export type ArtKey = (typeof ART_KEYS)[number];

const AcBedroom: React.FC<{f: number; text?: string}> = ({f, text = '12,000 BTU'}) => (
  <svg viewBox="0 0 880 560" width="100%" height="100%">
    {/* night room */}
    <rect x={0} y={0} width={880} height={560} rx={24} fill="#22335A" />
    <rect x={0} y={430} width={880} height={130} fill="#1A2747" />
    {/* window with moon and stars */}
    <rect x={590} y={150} width={220} height={190} rx={14} fill="#0E1726" stroke={INK} strokeWidth={8} />
    <circle cx={690} cy={220} r={34} fill="#FFF3C4" />
    <circle cx={706} cy={210} r={30} fill="#0E1726" />
    {[[630, 190], [770, 280], [640, 300], [780, 180]].map(([x, y], i) => (
      <circle key={i} cx={x} cy={y} r={4 + ((f / 6 + i) % 3 > 1.5 ? 2 : 0)} fill="#FFF3C4" />
    ))}
    <path d="M700,150 L700,340 M590,245 L810,245" stroke={INK} strokeWidth={6} />
    {/* air conditioner */}
    <g transform="translate(80 70)">
      <rect width={420} height={130} rx={26} fill="#FBFCFE" stroke={INK} strokeWidth={9} />
      <rect x={30} y={92} width={360} height={16} rx={8} fill="#D5DDEA" stroke={INK} strokeWidth={5} />
      <circle cx={380} cy={40} r={8} fill="#3DDC97" />
      <text x={30} y={56} fontSize={34} fontWeight={700} fill={INK}>{text}</text>
    </g>
    {/* cold air waves drifting down */}
    {[0, 1, 2].map((i) => {
      const p = ((f / 30 + i / 3) % 1);
      return (
        <path
          key={i}
          d={`M${130 + i * 110},${220 + p * 120} q30,-22 60,0 t60,0 t60,0`}
          fill="none"
          stroke={ICE}
          strokeWidth={10}
          strokeLinecap="round"
          opacity={1 - p}
        />
      );
    })}
    {/* bed with sleeper */}
    <g transform="translate(60 330)">
      <rect x={0} y={60} width={460} height={110} rx={20} fill="#3E5A99" stroke={INK} strokeWidth={8} />
      <rect x={-10} y={10} width={40} height={170} rx={12} fill="#8A5A3C" stroke={INK} strokeWidth={8} />
      <rect x={40} y={30} width={120} height={60} rx={26} fill="#FBFCFE" stroke={INK} strokeWidth={7} />
      <circle cx={110} cy={40} r={34} fill="#F7CFA6" stroke={INK} strokeWidth={7} />
      <path d="M96,40 q8,8 16,0 M118,40 q8,8 16,0" fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
      <path d="M140,62 Q300,20 470,70 L470,170 L140,170 Z" fill={Y} stroke={INK} strokeWidth={8} strokeLinejoin="round" />
      <text x={170} y={-10 - (f % 40) / 4} fontSize={42} fontWeight={700} fill="#FFF3C4" opacity={0.9}>z z z</text>
    </g>
    {/* 8 hours clock */}
    <g transform="translate(690 450)">
      <circle r={62} fill="#FBFCFE" stroke={INK} strokeWidth={8} />
      <line x1={0} y1={0} x2={0} y2={-38} stroke={INK} strokeWidth={8} strokeLinecap="round" transform={`rotate(${f * 6})`} />
      <line x1={0} y1={0} x2={26} y2={0} stroke={INK} strokeWidth={8} strokeLinecap="round" />
      <text x={-58} y={100} fontSize={34} fontWeight={700} fill="#FBFCFE">8 ชม./คืน</text>
    </g>
  </svg>
);

const EnergyLabel: React.FC<{f: number}> = ({f}) => {
  const glow = 0.5 + 0.5 * Math.sin(f / 4);
  return (
    <svg viewBox="0 0 880 560" width="100%" height="100%">
      <rect x={0} y={0} width={880} height={560} rx={24} fill="#E9EEF6" />
      {/* side of the AC unit */}
      <rect x={60} y={40} width={330} height={480} rx={30} fill="#FBFCFE" stroke={INK} strokeWidth={9} />
      {[110, 150, 190, 230].map((y) => (
        <rect key={y} x={100} y={y} width={250} height={14} rx={7} fill="#D5DDEA" />
      ))}
      <text x={225} y={300} fontSize={30} fontWeight={700} fill="#9FB0C8" textAnchor="middle">INVERTER</text>
      {/* generic yellow energy-saving label (not a copy of a real one) */}
      <g transform={`translate(420 40) rotate(${Math.sin(f / 20) * 1.5} 200 240)`}>
        <rect width={400} height={480} rx={18} fill={Y} stroke={INK} strokeWidth={9} />
        <rect x={24} y={22} width={352} height={64} rx={10} fill={INK} />
        <text x={200} y={66} fontSize={34} fontWeight={700} fill={Y} textAnchor="middle">ฉลากประหยัดไฟ</text>
        <circle cx={110} cy={170} r={62} fill="#3DDC97" stroke={INK} strokeWidth={8} />
        <text x={110} y={198} fontSize={84} fontWeight={700} fill={INK} textAnchor="middle">5</text>
        {[0, 1, 2].map((i) => (
          <text key={i} x={210 + i * 52} y={188} fontSize={48} fill={INK}>★</text>
        ))}
        {[260, 300].map((y) => (
          <rect key={y} x={30} y={y} width={340} height={16} rx={8} fill="#E0A800" />
        ))}
        {/* the line to read: power draw */}
        <rect x={20} y={338} width={360} height={110} rx={14} fill="#FFF7DA" stroke={INK} strokeWidth={7} />
        <text x={200} y={382} fontSize={32} fontWeight={600} fill={INK} textAnchor="middle">กำลังไฟฟ้า</text>
        <text x={200} y={432} fontSize={46} fontWeight={700} fill={INK} textAnchor="middle">≈ 0.8 kW</text>
        <rect x={12} y={330} width={376} height={126} rx={18} fill="none" stroke="#FF5C5C" strokeWidth={8} opacity={glow} />
      </g>
      {/* magnifying glass */}
      <g transform={`translate(${300 + Math.sin(f / 10) * 10} ${400 + Math.cos(f / 12) * 8})`}>
        <circle r={62} fill="rgba(255,255,255,0.35)" stroke={INK} strokeWidth={12} />
        <line x1={-44} y1={44} x2={-104} y2={104} stroke={INK} strokeWidth={22} strokeLinecap="round" />
      </g>
    </svg>
  );
};

export const Art: React.FC<{k: ArtKey; f: number; text?: string}> = ({k, f, text}) => (k === 'ac-bedroom' ? <AcBedroom f={f} text={text} /> : <EnergyLabel f={f} />);
