// Cover / profile-grid thumbnail for a cartoon clip (owner, 15 Dec 2026: "the cover should show what the clip is
// about" and make people tap in). Drawn for the TikTok grid crop (centre ~3:4) and its in-feed safe zone:
// the subject's real photo, a huge two-line headline, a small tag, and the host pointing at it.
import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {loadFont} from '@remotion/fonts';
import {INK} from './Scientist';
import {SpriteHost} from './SpriteHost';

const HEAD = 'Prompt';
for (const sub of ['thai', 'latin']) loadFont({family: HEAD, url: staticFile(`fonts/prompt-${sub}-800-normal.woff2`), weight: '800'});

const Y = '#FFC629';
const len = (t: string) => t.replace(/[ัิ-ฺ็-๎]/g, '').length;
// as big as fits in 880 px (Prompt 800 Thai letter ~0.62 em)
const fit = (t: string) => Math.min(210, Math.floor(880 / (len(t) * 0.62)));

export type CoverSpec = {tag: string; lines: string[]; photos: string[]; labels?: string[]; contain?: boolean};

const Card: React.FC<{src: string; w: number; h: number; x: number; y: number; rot: number; label?: string; contain?: boolean}> = ({src, w, h, x, y, rot, label, contain}) => (
  <div style={{position: 'absolute', left: x, top: y, width: w, transform: `rotate(${rot}deg)`, background: '#fff', padding: 14, borderRadius: 18, border: `7px solid ${INK}`, boxShadow: `14px 16px 0 rgba(10,18,36,0.6)`}}>
    <Img src={staticFile(src)} style={{width: '100%', height: h, objectFit: contain ? 'contain' : 'cover', background: '#fff', borderRadius: 8, display: 'block'}} />
    {label && <div style={{fontFamily: 'Mali', fontSize: 46, fontWeight: 700, color: INK, textAlign: 'center', marginTop: 6}}>{label}</div>}
  </div>
);

export const Cover: React.FC<{c: CoverSpec; host?: boolean}> = ({c, host = true}) => {
  const two = c.photos.length > 1;
  return (
    <AbsoluteFill style={{background: INK, overflow: 'hidden'}}>
      <Img src={staticFile(c.photos[0])} style={{position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', transform: 'scale(1.15)', filter: 'blur(10px) brightness(0.5) saturate(1.1)'}} />
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(10,18,36,0.85) 0%, rgba(10,18,36,0.35) 40%, rgba(10,18,36,0.2) 70%, rgba(10,18,36,0.7) 100%)'}} />
      {/* tag + channel */}
      <div style={{position: 'absolute', top: 290, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 18}}>
        <div style={{fontFamily: 'Mali', fontSize: 50, fontWeight: 700, color: INK, background: Y, border: `6px solid ${INK}`, borderRadius: 50, padding: '2px 34px', transform: 'rotate(-2deg)', boxShadow: `6px 6px 0 ${INK}`}}>{c.tag}</div>
      </div>
      {/* headline */}
      <div style={{position: 'absolute', top: 385, left: 50, right: 50, textAlign: 'center', fontFamily: HEAD, fontWeight: 800, lineHeight: 1.18}}>
        {c.lines.map((l, i) => (
          <div key={i} style={{fontSize: fit(l), color: i === c.lines.length - 1 && c.lines.length > 1 ? Y : '#fff', WebkitTextStroke: `18px ${INK}`, paintOrder: 'stroke fill', textShadow: `0 10px 0 ${INK}`, whiteSpace: 'nowrap'} as React.CSSProperties}>{l}</div>
        ))}
      </div>
      {/* subject photo(s) */}
      {two ? (
        <>
          <Card src={c.photos[0]} w={420} h={460} x={60} y={880} rot={-4} label={c.labels?.[0]} contain />
          <Card src={c.photos[1]} w={420} h={460} x={560} y={900} rot={4} label={c.labels?.[1]} contain />
          <div style={{position: 'absolute', left: 455, top: 1060, width: 150, height: 150, borderRadius: 75, background: Y, border: `8px solid ${INK}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: HEAD, fontWeight: 800, fontSize: 64, color: INK, transform: 'rotate(-8deg)'}}>VS</div>
        </>
      ) : (
        <Card src={c.photos[0]} w={660} h={520} x={330} y={870} rot={3} label={c.labels?.[0]} contain={c.contain} />
      )}
      {host && !two && (
        <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, transform: 'scale(0.82)', transformOrigin: '0 1700px'}}>
          <SpriteHost pose="present" frame={0} mouth={0} speaking={false} left={10} bottom={1700} />
        </div>
      )}
      {/* channel badge */}
      <div style={{position: 'absolute', right: 190, top: 1560, display: 'flex', alignItems: 'center', gap: 10, background: INK, borderRadius: 50, padding: '6px 26px', border: `5px solid ${Y}`, fontFamily: 'Mali', fontSize: 44, fontWeight: 700, color: Y}}>⚡ ไฟแลบ</div>
    </AbsoluteFill>
  );
};
