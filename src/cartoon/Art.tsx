import React from 'react';
import {INK} from './Scientist';

// Hand-drawn style illustrations shown on the lab board for `media` scenes in the cartoon template.
// Drawn here (not stock or AI) so the whole clip shares one look and the channel owns every picture.
// Each one fills an 880x560 box.

const Y = '#FFC629';
const ICE = '#7FD3FF';

export const ART_KEYS = ['ac-bedroom', 'energy-label', 'solar-roof', 'fridge', 'breaker', 'meter', 'bill', 'power-strip', 'water-heater', 'fan'] as const;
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

const EnergyLabel: React.FC<{f: number; text?: string}> = ({f, text}) => {
  const glow = 0.5 + 0.5 * Math.sin(f / 4);
  return (
    <svg viewBox="0 0 880 560" width="100%" height="100%">
      <rect x={0} y={0} width={880} height={560} rx={24} fill="#E9EEF6" />
      {/* side of the AC unit */}
      <rect x={60} y={40} width={330} height={480} rx={30} fill="#FBFCFE" stroke={INK} strokeWidth={9} />
      {[110, 150, 190, 230].map((y) => (
        <rect key={y} x={100} y={y} width={250} height={14} rx={7} fill="#D5DDEA" />
      ))}
      {!text && <text x={225} y={300} fontSize={30} fontWeight={700} fill="#9FB0C8" textAnchor="middle">INVERTER</text>}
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
        <text x={200} y={382} fontSize={32} fontWeight={600} fill={INK} textAnchor="middle">{text ? 'ฉลากบอก' : 'กำลังไฟฟ้า'}</text>
        <text x={200} y={432} fontSize={46} fontWeight={700} fill={INK} textAnchor="middle">{text ?? '≈ 0.8 kW'}</text>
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

const S = {stroke: INK, strokeWidth: 8, strokeLinejoin: 'round' as const};
const Frame: React.FC<{bg?: string; children: React.ReactNode}> = ({bg = '#22335A', children}) => (
  <svg viewBox="0 0 880 560" width="100%" height="100%">
    <rect x={0} y={0} width={880} height={560} rx={24} fill={bg} />
    {children}
  </svg>
);
const Tag: React.FC<{x: number; y: number; text?: string}> = ({x, y, text}) =>
  text ? (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-150} y={-38} width={300} height={76} rx={18} fill={Y} {...S} />
      <text x={0} y={14} textAnchor="middle" fontSize={40} fontWeight={700} fill={INK} fontFamily="Mali">{text}</text>
    </g>
  ) : null;

const SolarRoof: React.FC<{f: number; text?: string}> = ({f, text}) => (
  <Frame bg="#7FC8F8">
    <circle cx={760} cy={100} r={56} fill="#FFE27A" stroke={INK} strokeWidth={6} />
    {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
      <line key={a} x1={760} y1={20} x2={760} y2={0} stroke="#FFC629" strokeWidth={10} strokeLinecap="round" transform={`rotate(${a + f} 760 100)`} />
    ))}
    <rect x={0} y={470} width={880} height={90} fill="#7BC67E" />
    <path d="M150,300 L420,150 L690,300 Z" fill="#C8553D" {...S} />
    <rect x={190} y={300} width={460} height={190} fill="#FBF3E4" {...S} />
    <rect x={380} y={380} width={80} height={110} fill="#8C5A3C" {...S} />
    <rect x={230} y={340} width={90} height={70} fill="#9ED8FF" {...S} />
    <rect x={520} y={340} width={90} height={70} fill="#9ED8FF" {...S} />
    {/* panels on the roof slope */}
    <g transform="translate(250 205) rotate(-29)">
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${i * 62} 0)`}>
          <rect width={58} height={86} fill="#1F3A6E" stroke={INK} strokeWidth={5} />
          <path d="M0,29 L58,29 M0,58 L58,58 M29,0 L29,86" stroke="#4E7BC4" strokeWidth={3} />
        </g>
      ))}
    </g>
    {[0, 1, 2].map((i) => {
      const p = ((f / 20 + i / 3) % 1);
      return <circle key={i} cx={700 - p * 280} cy={100 + p * 90} r={9} fill="#FFC629" stroke={INK} strokeWidth={3} opacity={1 - p * 0.6} />;
    })}
    <Tag x={700} y={500} text={text} />
  </Frame>
);

const Fridge: React.FC<{f: number; text?: string}> = ({f, text}) => (
  <Frame>
    <rect x={0} y={460} width={880} height={100} fill="#1A2747" />
    <rect x={300} y={40} width={260} height={440} rx={30} fill="#EAF3FF" {...S} />
    <path d="M300,190 L560,190" {...S} />
    <rect x={520} y={90} width={14} height={70} rx={7} fill="#9FB0C8" stroke={INK} strokeWidth={5} />
    <rect x={520} y={230} width={14} height={110} rx={7} fill="#9FB0C8" stroke={INK} strokeWidth={5} />
    {[0, 1, 2].map((i) => (
      <path key={i} d={`M${590 + i * 30},${150 + ((f * 2 + i * 20) % 60)} q10,-12 0,-24`} fill="none" stroke="#7FD3FF" strokeWidth={6} strokeLinecap="round" opacity={0.8} />
    ))}
    <Tag x={180} y={110} text={text} />
  </Frame>
);

const Breaker: React.FC<{f: number; text?: string}> = ({f, text}) => {
  const trip = Math.floor(f / 20) % 2 === 0;
  return (
    <Frame bg="#E9EEF5">
      <rect x={160} y={60} width={560} height={420} rx={26} fill="#FBFCFE" {...S} />
      <rect x={200} y={110} width={480} height={150} rx={14} fill="#DCE3EE" stroke={INK} strokeWidth={6} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <g key={i} transform={`translate(${230 + i * 76} 130)`}>
          <rect width={52} height={110} rx={8} fill="#fff" stroke={INK} strokeWidth={5} />
          <rect x={12} y={i === 3 && trip ? 62 : 14} width={28} height={34} rx={6} fill={i === 3 ? '#FF5C5C' : INK} />
        </g>
      ))}
      <rect x={250} y={300} width={380} height={130} rx={14} fill="#DCE3EE" stroke={INK} strokeWidth={6} />
      <rect x={280} y={330} width={120} height={70} rx={8} fill="#fff" stroke={INK} strokeWidth={5} />
      <circle cx={340} cy={365} r={14} fill="#2E9E6B" />
      <text x={520} y={380} textAnchor="middle" fontSize={34} fontWeight={700} fill={INK} fontFamily="Mali">RCBO</text>
      {trip && <path d="M520,150 L548,120 M536,180 L578,176 M520,210 L548,240" stroke="#FF5C5C" strokeWidth={8} strokeLinecap="round" />}
      <Tag x={440} y={515} text={text} />
    </Frame>
  );
};

const Meter: React.FC<{f: number; text?: string}> = ({f, text}) => (
  <Frame bg="#E9EEF5">
    <rect x={250} y={50} width={380} height={460} rx={30} fill="#FBFCFE" {...S} />
    <rect x={290} y={110} width={300} height={110} rx={12} fill="#BFEBD3" stroke={INK} strokeWidth={6} />
    <text x={440} y={190} textAnchor="middle" fontSize={64} fontWeight={700} fill={INK} fontFamily="monospace">{String(12345 + Math.floor(f / 6)).padStart(6, '0')}</text>
    <text x={440} y={260} textAnchor="middle" fontSize={34} fontWeight={700} fill={INK} fontFamily="Mali">kWh</text>
    <circle cx={440} cy={360} r={46} fill="#fff" stroke={INK} strokeWidth={6} />
    <circle cx={440} cy={360} r={10} fill={Math.floor(f / 8) % 2 ? '#FF5C5C' : '#7A1F2B'} />
    <Tag x={440} y={470} text={text} />
  </Frame>
);

const Bill: React.FC<{f: number; text?: string}> = ({f, text}) => (
  <Frame>
    <g transform={`rotate(${-4 + Math.sin(f / 20) * 1.5} 440 280)`}>
      <rect x={240} y={40} width={400} height={480} rx={18} fill="#fff" {...S} />
      <rect x={240} y={40} width={400} height={80} rx={18} fill="#7A4FBF" stroke={INK} strokeWidth={8} />
      {[160, 210, 260, 310].map((y) => (
        <g key={y}>
          <rect x={280} y={y} width={180} height={18} rx={9} fill="#DCE3EE" />
          <rect x={500} y={y} width={100} height={18} rx={9} fill="#DCE3EE" />
        </g>
      ))}
      <rect x={280} y={380} width={320} height={90} rx={14} fill={Y} {...S} />
      <text x={440} y={442} textAnchor="middle" fontSize={50} fontWeight={700} fill={INK} fontFamily="Mali">{text ?? '฿ ???'}</text>
    </g>
  </Frame>
);

const PowerStrip: React.FC<{f: number; text?: string}> = ({f, text}) => (
  <Frame>
    <rect x={0} y={430} width={880} height={130} fill="#1A2747" />
    <rect x={150} y={360} width={580} height={90} rx={22} fill="#FBFCFE" {...S} />
    {[0, 1, 2, 3, 4].map((i) => (
      <g key={i} transform={`translate(${200 + i * 100} 372)`}>
        <rect width={64} height={60} rx={10} fill={['#FF5C5C', Y, '#7FD3FF', '#2E9E6B', '#C9D4E5'][i]} stroke={INK} strokeWidth={6} />
        <path d={`M32,0 Q${10 + i * 8},-120 ${-60 + i * 60},-220`} fill="none" stroke={INK} strokeWidth={10} />
      </g>
    ))}
    <circle cx={690} cy={405} r={14} fill={Math.floor(f / 5) % 2 ? '#FF5C5C' : '#FFE27A'} />
    {Math.floor(f / 5) % 2 === 1 && <path d="M700,330 L730,300 M720,350 L770,344 M700,300 L700,260" stroke={Y} strokeWidth={9} strokeLinecap="round" />}
    <Tag x={440} y={80} text={text} />
  </Frame>
);

const WaterHeater: React.FC<{f: number; text?: string}> = ({f, text}) => (
  <Frame bg="#BFE3F2">
    <rect x={320} y={40} width={240} height={300} rx={30} fill="#FBFCFE" {...S} />
    <circle cx={440} cy={140} r={40} fill="#fff" stroke={INK} strokeWidth={6} />
    <path d="M440,140 L466,118" stroke="#FF5C5C" strokeWidth={8} strokeLinecap="round" />
    <rect x={380} y={220} width={120} height={30} rx={8} fill="#2E9E6B" stroke={INK} strokeWidth={5} />
    <path d="M440,340 L440,400 Q440,420 470,420 L600,420" fill="none" stroke="#9FB0C8" strokeWidth={18} />
    <circle cx={620} cy={430} r={34} fill="#9FB0C8" {...S} />
    {[0, 1, 2, 3].map((i) => (
      <line key={i} x1={600 + i * 14} y1={470 + ((f * 3 + i * 9) % 50)} x2={596 + i * 14} y2={490 + ((f * 3 + i * 9) % 50)} stroke="#4FA3E0" strokeWidth={6} strokeLinecap="round" />
    ))}
    <Tag x={180} y={110} text={text} />
  </Frame>
);

const FanArt: React.FC<{f: number; text?: string}> = ({f, text}) => (
  <Frame>
    <rect x={0} y={460} width={880} height={100} fill="#1A2747" />
    <circle cx={440} cy={220} r={170} fill="#EAF3FF" {...S} />
    <g transform={`rotate(${f * 18} 440 220)`}>
      {[0, 120, 240].map((a) => (
        <path key={a} d="M440,220 Q520,80 470,60 Q410,70 440,220 Z" fill={Y} stroke={INK} strokeWidth={6} transform={`rotate(${a} 440 220)`} />
      ))}
    </g>
    <circle cx={440} cy={220} r={24} fill={INK} />
    <path d="M440,390 L440,460 M360,470 L520,470" stroke={INK} strokeWidth={14} strokeLinecap="round" />
    <Tag x={720} y={90} text={text} />
  </Frame>
);

export const Art: React.FC<{k: ArtKey; f: number; text?: string}> = ({k, f, text}) => {
  switch (k) {
    case 'ac-bedroom':
      return <AcBedroom f={f} text={text} />;
    case 'energy-label':
      return <EnergyLabel f={f} text={text} />;
    case 'solar-roof':
      return <SolarRoof f={f} text={text} />;
    case 'fridge':
      return <Fridge f={f} text={text} />;
    case 'breaker':
      return <Breaker f={f} text={text} />;
    case 'meter':
      return <Meter f={f} text={text} />;
    case 'bill':
      return <Bill f={f} text={text} />;
    case 'power-strip':
      return <PowerStrip f={f} text={text} />;
    case 'water-heater':
      return <WaterHeater f={f} text={text} />;
    case 'fan':
      return <FanArt f={f} text={text} />;
  }
};
