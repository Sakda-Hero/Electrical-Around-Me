// Render a character sheet (turnaround, expressions, clip poses, mouth shapes) to PNG.
// Usage: npx tsx scripts/sheet.tsx <look> <out.png>
import React from 'react';
// @ts-ignore react-dom has no bundled types here
import {renderToStaticMarkup} from 'react-dom/server';
import {writeFileSync} from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {execSync} from 'node:child_process';
import {Scientist, POSES, VISEMES, type Look, type Pose} from '../src/cartoon/Scientist';

const look = (process.argv[2] ?? 'changfai') as Look;
const out = path.resolve(process.argv[3] ?? `sheet-${look}.png`);
const fig = (o: {pose?: Pose; view?: 'front' | 'threeq' | 'side' | 'back'; mouth?: number; viseme?: any; frame?: number}) =>
  renderToStaticMarkup(<Scientist look={look} pose={o.pose ?? 'idle'} from={o.pose ?? 'idle'} frame={o.frame ?? 40} fps={30} mouth={o.mouth ?? 0} view={o.view} viseme={o.viseme} />);
const TH: Record<string, string> = {
  idle: 'ยืนปกติ', talk: 'พูด', present: 'นำเสนอ', point: 'ชี้', think: 'คิด', idea: 'ปิ๊ง!', shock: 'ตกใจ', scared: 'กลัว', happy: 'ดีใจ',
  proud: 'ภูมิใจ', thumbs: 'ยกนิ้ว', wave: 'โบกมือ', warn: 'เตือน', confused: 'งง', shrug: 'ยักไหล่', sad: 'เศร้า', angry: 'โกรธ', laugh: 'หัวเราะ',
  worried: 'กังวล', holdBulb: 'ถือหลอดไฟ', holdPlug: 'ถือปลั๊ก', chart: 'กราฟ', curious: 'สงสัย', surprised: 'ประหลาดใจ', pointUp: 'ชี้ขึ้น',
  presentSide: 'ผายมือ', holdMeter: 'มิเตอร์', facepalm: 'กุมขมับ', screwdriver: 'ไขควง (ใหม่)', pliers: 'คีมตัดสาย (ใหม่)',
};
const cell = (svg: string, label: string, w: number) =>
  `<div class="c" style="width:${w}px"><div style="width:${w}px;height:${w * 1.5}px">${svg}</div><p>${label}</p></div>`;
const turn = (['front', 'threeq', 'side', 'back'] as const).map((v, i) => cell(fig({view: v}), ['ด้านหน้า', 'สามส่วนสี่', 'ด้านข้าง', 'ด้านหลัง'][i], 300)).join('');
const poses = POSES.map((p) => cell(fig({pose: p, mouth: ['talk', 'laugh', 'happy', 'shock'].includes(p) ? 0.5 : 0}), TH[p] ?? p, 190)).join('');
const mouths = VISEMES.map((v) => `<div class="c" style="width:150px"><div style="width:150px;height:150px;overflow:hidden"><div style="width:300px;height:450px;margin:-120px 0 0 -75px">${fig({viseme: v})}</div></div><p>${v}</p></div>`).join('');
const font = (w: number) => `@font-face{font-family:P;font-weight:${w};src:url(file://${path.resolve('public/fonts/prompt-thai-' + w + '-normal.woff2')})}@font-face{font-family:P;font-weight:${w};src:url(file://${path.resolve('public/fonts/prompt-latin-' + w + '-normal.woff2')})}`;
const html = `<html><head><style>${font(400)}${font(800)}
body{margin:0;background:#FFF8EE;font-family:P,sans-serif;color:#0E1726;padding:36px 48px;width:1720px}
h1{font-weight:800;font-size:46px;margin:0 0 4px}h2{font-size:26px;font-weight:800;margin:26px 0 8px;border-top:3px solid #F1E2CC;padding-top:18px}
.sub{font-size:20px;margin:0;opacity:.75}.row{display:flex;flex-wrap:wrap;gap:14px 10px;align-items:flex-end}
.c p{margin:2px 0 0;text-align:center;font-size:19px}.sw{display:flex;gap:14px;margin-top:10px}.sw span{display:flex;align-items:center;gap:6px;font-size:17px}.sw i{width:26px;height:26px;border-radius:6px;border:3px solid #0E1726;display:inline-block}
</style></head><body>
<h1>ช่างไฟแลบ · ตัวละครใหม่ (ร่างที่ 2)</h1>
<p class="sub">หมวกนิรภัยสีส้มมีสายฟ้า · ชุดหมีช่างสีน้ำเงิน · อาร์มสายฟ้าสีส้ม · ถุงมือส้ม · เข็มขัดเครื่องมือกับกระเป๋าส้ม · รองเท้าบูท</p>
<div class="sw">${[['#FF8A1F', 'ส้มหมวก/ถุงมือ'], ['#2F64B5', 'น้ำเงินชุดหมี'], ['#0F1B2D', 'กรมท่า FaiLab'], ['#FFC72C', 'เหลืองสายฟ้า'], ['#6B4226', 'น้ำตาลเข็มขัด']].map(([c, n]) => `<span><i style="background:${c}"></i>${n}</span>`).join('')}</div>
<h2>มุมมองรอบตัว</h2><div class="row">${turn}</div>
<h2>ท่าทางทั้งหมดที่คลิปใช้ (${POSES.length} ท่า)</h2><div class="row">${poses}</div>
<h2>รูปปากตอนพูด (ลิปซิงก์)</h2><div class="row">${mouths}</div>
</body></html>`;
const tmp = path.resolve('.sheet.html');
writeFileSync(tmp, html);
// Playwright is not a project dependency: use a local install, else the global one.
const req = createRequire(import.meta.url);
let pw: any;
try { pw = req('playwright'); } catch { pw = req(path.join(execSync('npm root -g').toString().trim(), 'playwright')); }
const b = await pw.chromium.launch();
const pg = await b.newPage({viewport: {width: 1816, height: 1000}, deviceScaleFactor: Number(process.env.DSF ?? 1)});
await pg.goto('file://' + tmp);
await pg.waitForTimeout(400);
await pg.screenshot({path: out, fullPage: true});
await b.close();
console.log(out);
