// Automatic check of a rendered clip before the owner reviews it. Anything a machine can catch is caught here,
// so the owner only has to judge content: format, loudness, silence, black/frozen video, missing pictures or
// voice, unchecked numbers, caption limits, and missing shop links on selling clips.
import fs from 'node:fs';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {VIDEO_DIR, readClipFile} from './repo';
import {readCaptions, postTexts} from './captions';
import {productById} from './products';
import {nowIso} from './store';
import type {QaItem, QaResult} from './types';

const run = promisify(execFile);
const FFMPEG = process.env.FFMPEG_PATH ?? 'ffmpeg';
const FFPROBE = process.env.FFPROBE_PATH ?? 'ffprobe';

// Claims a short clip about electricity should never make without proof (platform rules + consumer law).
const RISKY = [/ลดค่าไฟ\s*\d{2,}\s*%/, /รับประกัน\s*100/, /ประหยัด(ไฟ)?\s*(ได้)?\s*[5-9]\d\s*%/, /ไม่มีอันตราย(เลย)?/, /ดีที่สุดในโลก/, /รักษา(โรค)?/];

async function ffmpegStderr(args: string[]) {
  try {
    const r = await run(FFMPEG, ['-nostdin', '-hide_banner', ...args, '-f', 'null', '-'], {maxBuffer: 64 * 1024 * 1024});
    return r.stderr;
  } catch (e: any) {
    return String(e.stderr ?? '');
  }
}

export async function runQa(id: string, productId?: string): Promise<QaResult> {
  const items: QaItem[] = [];
  const ok = (label: string, detail?: string) => items.push({level: 'ok', label, detail});
  const warn = (label: string, detail?: string) => items.push({level: 'warn', label, detail});
  const fail = (label: string, detail?: string) => items.push({level: 'fail', label, detail});

  const file = path.join(VIDEO_DIR, `${id}.mp4`);
  const clip = readClipFile(id) as any;
  if (!fs.existsSync(file)) fail('ไฟล์วิดีโอ', `ไม่พบ out/${id}.mp4`);
  else {
    // ---- format
    let probe: any = {};
    try {
      probe = JSON.parse((await run(FFPROBE, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file])).stdout);
    } catch (e) {
      fail('อ่านไฟล์วิดีโอไม่ได้', (e as Error).message.slice(0, 200));
    }
    const v = probe.streams?.find((s: any) => s.codec_type === 'video');
    const a = probe.streams?.find((s: any) => s.codec_type === 'audio');
    const dur = Number(probe.format?.duration ?? 0);
    if (v) {
      if (v.width === 1080 && v.height === 1920) ok('ขนาดภาพ 1080x1920 (แนวตั้ง 9:16)');
      else if (v.height > v.width) warn('ขนาดภาพ', `${v.width}x${v.height} แนวตั้งแต่ไม่ใช่ 1080x1920`);
      else fail('ขนาดภาพ', `${v.width}x${v.height} ไม่ใช่แนวตั้ง`);
      if (v.codec_name !== 'h264') warn('codec วิดีโอ', `${v.codec_name} (แนะนำ h264)`);
    } else fail('ไม่มีภาพในไฟล์');
    if (!a) fail('ไม่มีเสียงในไฟล์');
    if (dur) {
      if (dur < 8) fail('ความยาว', `${dur.toFixed(1)} วินาที สั้นเกินไป`);
      else if (dur > 180) fail('ความยาว', `${dur.toFixed(1)} วินาที เกิน 3 นาที YouTube จะไม่นับเป็น Shorts`);
      else if (dur > 90) warn('ความยาว', `${dur.toFixed(1)} วินาที คลิปสั้นที่คนดูจนจบมักยาว 20-60 วินาที`);
      else ok('ความยาว', `${dur.toFixed(1)} วินาที`);
    }
    const size = fs.statSync(file).size / 1024 / 1024;
    if (size > 64) warn('ขนาดไฟล์', `${size.toFixed(1)} MB เกิน 64 MB TikTok อัปโหลดผ่าน API ไม่ได้`);

    if (a && v) {
      // ---- loudness, silence, black and frozen picture in one decode
      const err = await ffmpegStderr(['-i', file, '-filter_complex', '[0:a]ebur128=peak=true,silencedetect=noise=-45dB:d=2.5[ao];[0:v]blackdetect=d=1:pix_th=0.08,freezedetect=n=0.001:d=6[vo]', '-map', '[ao]', '-map', '[vo]']);
      const lufs = Number(err.match(/Integrated loudness:\s*\n\s*I:\s*(-?[\d.]+)/)?.[1]);
      if (!Number.isFinite(lufs)) warn('วัดความดังไม่ได้');
      else if (lufs < -18 || lufs > -10) fail('ความดังเสียง', `${lufs} LUFS (มาตรฐานช่อง -14)`);
      else ok('ความดังเสียง', `${lufs} LUFS`);
      const silences = [...err.matchAll(/silence_start:\s*([\d.]+)[\s\S]*?silence_end:\s*([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
      // The clip opens with a ~1 s quiet lead-in and may end on music-less end card: ignore the edges.
      const inner = silences.filter(([s, e]) => s > 1.5 && e < dur - 1.5);
      if (inner.length) fail('เสียงเงียบกลางคลิป', inner.map(([s, e]) => `${s.toFixed(1)}-${e.toFixed(1)} วิ`).join(', '));
      else ok('ไม่มีช่วงเงียบผิดปกติ');
      const blacks = [...err.matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)].map((m) => `${Number(m[1]).toFixed(1)}-${Number(m[2]).toFixed(1)} วิ`);
      if (blacks.length) fail('ภาพดำ', blacks.join(', '));
      else ok('ไม่มีภาพดำ');
      const freezes = [...err.matchAll(/freeze_start: ([\d.]+)/g)].map((m) => `${Number(m[1]).toFixed(1)} วิ`);
      if (freezes.length) warn('ภาพนิ่งนานเกิน 6 วินาที', `เริ่มที่ ${freezes.join(', ')} (ตรวจว่าไม่ได้ค้าง)`);
    }
  }

  // ---- the spec
  if (!clip) fail('ไม่พบสคริปต์', `clips/${id}/clip.json`);
  else {
    const scenes: any[] = clip.scenes ?? [];
    const placeholders = scenes.filter((s) => s.type === 'media' && !s.src);
    if (placeholders.length) fail('ฉากที่ยังไม่มีภาพ (กรอบเหลือง)', placeholders.map((s) => s.need ?? s.narration?.slice(0, 40)).join(' | '));
    const noVoice = scenes.filter((s) => s.narration?.trim() && !s.audio);
    if (noVoice.length) fail('ฉากที่ยังไม่มีเสียงพากย์', `${noVoice.length} ฉาก`);
    const text = [clip.title, clip.caption, ...scenes.map((s) => s.narration)].join('\n');
    const risky = RISKY.filter((r) => r.test(text)).map((r) => text.match(r)![0]);
    if (risky.length) fail('คำกล่าวอ้างที่เสี่ยงผิดกฎแพลตฟอร์ม/โฆษณาเกินจริง', risky.join(', '));
    const facts = clip.factChecks ?? [];
    if (facts.length) warn(`ตัวเลขที่ต้องตรวจเอง ${facts.length} ข้อ`, facts.map((f: any) => f.claim).join(' | ').slice(0, 600));
    else if (/\d/.test(text)) warn('คลิปมีตัวเลขแต่ไม่มีรายการ factChecks', 'ตรวจตัวเลขในคลิปเองก่อนอนุมัติ');
  }

  // ---- captions
  const caps = readCaptions(id);
  if (!caps) warn('ยังไม่มีแคปชันแยกแพลตฟอร์ม', 'จะใช้แคปชันจากสคริปต์แทน');
  if (clip) {
    const texts = postTexts(id, productId);
    if (texts.youtube.title && texts.youtube.title.length > 100) fail('ชื่อคลิป YouTube ยาวเกิน 100 ตัวอักษร');
    for (const p of ['tiktok', 'facebook', 'instagram'] as const) if (texts[p].text.length > 2200) fail(`แคปชัน ${p} ยาวเกิน 2,200 ตัวอักษร`);
    if ((texts.instagram.text.match(/#/g) ?? []).length > 30) fail('Instagram ใส่แฮชแท็กได้ไม่เกิน 30');
    if (texts.facebook.text.length) ok('แคปชันพร้อม');
  }
  const pid = productId ?? clip?.productId;
  if (clip?.shop || pid) {
    const p = productById(pid);
    if (!p) warn('คลิปขายของแต่ยังไม่ผูกกับสินค้าใน products.json', 'แคปชันจะไม่มีลิงก์สินค้า');
    else {
      const missing = (['tiktokShop', 'shopee', 'lazada'] as const).filter((k) => !p.links[k]);
      if (missing.length === 3) fail('ยังไม่มีลิงก์ affiliate ของสินค้า', `ใส่ลิงก์ใน products/products.json (${p.id})`);
      else if (missing.length) warn('ลิงก์สินค้าที่ยังว่าง', missing.join(', '));
    }
  }
  return {at: nowIso(), pass: !items.some((i) => i.level === 'fail'), items};
}
