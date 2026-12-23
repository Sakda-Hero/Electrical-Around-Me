// Import adapters: each one turns a platform's export (CSV today, API later) into ViewStat / IncomeEntry rows.
// Column names below are the ones the platforms' export screens use as far as we know, plus Thai variants.
// Exports change wording over time, so every field takes several aliases and the generic template always works.
import {parseCsv, pick, num, toDate} from './csv';
import type {IncomeEntry, IncomeSource, Platform, ViewStat, UsageRecord, Publication, AffiliateProgram, ProductInfo} from '../types';
import {PLATFORMS, INCOME_SOURCES} from '../types';

export interface ImportOptions {
  periodStart?: string; // the range the export covers, when rows carry no date
  periodEnd: string;
  usdToThb: number;
}
export type ParsedView = Omit<ViewStat, 'id' | 'origin'>;
export type ParsedIncome = Omit<IncomeEntry, 'id' | 'origin'>;
export type ParsedUsage = Omit<UsageRecord, 'id' | 'origin'>;
export interface ParsedClip {
  id: string;
  title: string;
  publications: Publication[];
  product?: ProductInfo;
  note?: string;
}
export interface ImportResult {
  views: ParsedView[];
  income: ParsedIncome[];
  usage?: ParsedUsage[];
  clips?: ParsedClip[];
  links?: {platform: Platform; url: string; label?: string; date: string}[]; // posts with no numbers yet
  warnings: string[];
  skipped: number;
}

const PLATFORM_ALIASES: Record<string, Platform> = {
  facebook: 'facebook', fb: 'facebook', 'facebook reels': 'facebook',
  instagram: 'instagram', ig: 'instagram', 'instagram reels': 'instagram',
  youtube: 'youtube', yt: 'youtube', 'youtube shorts': 'youtube',
  tiktok: 'tiktok', tt: 'tiktok',
};
export const toPlatform = (s?: string) => PLATFORM_ALIASES[(s ?? '').trim().toLowerCase()];

function toProgram(s?: string): AffiliateProgram {
  const v = (s ?? '').toLowerCase();
  if (v.includes('shopee')) return 'shopee';
  if (v.includes('lazada')) return 'lazada';
  if (v.includes('tiktok')) return 'tiktok-shop';
  return 'other';
}
const empty = (): ImportResult => ({views: [], income: [], warnings: [], skipped: 0});

export interface Adapter {
  id: string;
  label: string;
  platform?: Platform;
  hint: string; // where to get the file, shown in the UI
  columns: string; // what we read, shown in the UI
  parse(text: string, opt: ImportOptions): ImportResult;
}

const A = {
  title: ['video title', 'title', 'content', 'description', 'ชื่อวิดีโอ', 'ชื่อ', 'คำอธิบาย', 'caption'],
  link: ['video link', 'permalink', 'link', 'url', 'ลิงก์'],
  date: ['date', 'วันที่'],
  views: ['views', 'video views', 'total views', 'plays', 'reels plays', 'การดู', 'ยอดดู', 'จำนวนการดู', 'การเล่น'],
  likes: ['likes', 'total likes', 'reactions', 'ถูกใจ', 'การแสดงความรู้สึก'],
  comments: ['comments', 'total comments', 'ความคิดเห็น'],
  shares: ['shares', 'total shares', 'แชร์'],
};

function platformAdapter(
  platform: Platform,
  label: string,
  hint: string,
  revenue: {thb: string[]; usd: string[]},
): Adapter {
  return {
    id: platform,
    label,
    platform,
    hint,
    columns: `ชื่อ/ลิงก์คลิป, ยอดวิว, ถูกใจ, คอมเมนต์, แชร์, รายได้ (${[...revenue.usd, ...revenue.thb].slice(0, 2).join(' / ')})`,
    parse(text, opt) {
      const {rows, headers} = parseCsv(text);
      const res: ImportResult = {views: [], income: [], warnings: [], skipped: 0};
      if (!headers.some((h) => A.views.some((a) => h.toLowerCase().includes(a))))
        res.warnings.push('ไม่พบคอลัมน์ยอดวิว ตรวจว่าเลือกไฟล์และแพลตฟอร์มถูก หรือใช้แม่แบบ CSV ของระบบ');
      for (const r of rows) {
        const clipLabel = pick(r, A.link) ?? pick(r, A.title);
        // YouTube puts a "Total" row first.
        if (!clipLabel || /^(total|รวม)$/i.test(clipLabel)) {
          res.skipped++;
          continue;
        }
        const date = toDate(pick(r, A.date)) ?? opt.periodEnd;
        const views = num(pick(r, A.views));
        if (views !== undefined)
          res.views.push({
            date,
            periodStart: opt.periodStart,
            platform,
            clipLabel,
            views,
            likes: num(pick(r, A.likes)),
            comments: num(pick(r, A.comments)),
            shares: num(pick(r, A.shares)),
          });
        else res.skipped++;
        const thb = num(pick(r, revenue.thb));
        const usd = thb === undefined ? num(pick(r, revenue.usd)) : undefined;
        const amount = thb ?? (usd !== undefined ? usd * opt.usdToThb : undefined);
        if (amount)
          res.income.push({
            date,
            platform,
            source: 'platform',
            amount: Math.round(amount * 100) / 100,
            note: `${clipLabel}${usd !== undefined ? ` (USD ${usd} × ${opt.usdToThb})` : ''}`,
            clipId: undefined,
          });
      }
      return res;
    },
  };
}

// A scheduled-time cell: "2026-12-28T17:30", "2026-12-28 17:30" or "23 Dec 18:30" (year from the row, else this year).
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
function cellTime(cell: string, rowDate: string): string | undefined {
  const iso = cell.match(/^(\d{4}-\d{2}-\d{2})(?:[T ](\d{1,2}):(\d{2}))?/);
  if (iso) return iso[2] ? `${iso[1]}T${iso[2].padStart(2, '0')}:${iso[3]}` : iso[1];
  const dm = cell.match(/^(\d{1,2})\s+([a-z]{3})[a-z]*\.?\s*(?:(\d{1,2}):(\d{2}))?/i);
  if (!dm) return undefined;
  const mon = MONTHS.indexOf(dm[2].toLowerCase());
  if (mon < 0) return undefined;
  const year = rowDate.slice(0, 4) || String(new Date().getFullYear());
  const d = `${year}-${String(mon + 1).padStart(2, '0')}-${dm[1].padStart(2, '0')}`;
  return dm[3] ? `${d}T${dm[3].padStart(2, '0')}:${dm[4]}` : d;
}

export const ADAPTERS: Adapter[] = [
  {
    id: 'template',
    label: 'แม่แบบของระบบ (ทุกแพลตฟอร์ม)',
    hint: 'ดาวน์โหลดแม่แบบด้านล่าง กรอกใน Excel/Google Sheets แล้วบันทึกเป็น CSV',
    columns: 'date, platform, clip_id, views, likes, comments, shares, income_thb, income_source, note',
    parse(text, opt) {
      const {rows} = parseCsv(text);
      const res: ImportResult = {views: [], income: [], warnings: [], skipped: 0};
      rows.forEach((r, i) => {
        const p = (pick(r, ['platform']) ?? '').toLowerCase();
        const platform = PLATFORMS.find((x) => x === p);
        const date = toDate(pick(r, ['date'])) ?? opt.periodEnd;
        const clip = pick(r, ['clip_id', 'clip']);
        const views = num(pick(r, ['views']));
        if (views !== undefined) {
          if (!platform) res.warnings.push(`แถว ${i + 2}: platform "${p}" ไม่รู้จัก (tiktok/youtube/facebook/instagram)`);
          else
            res.views.push({
              date,
              platform,
              clipId: clip,
              views,
              likes: num(pick(r, ['likes'])),
              comments: num(pick(r, ['comments'])),
              shares: num(pick(r, ['shares'])),
            });
        }
        const amount = num(pick(r, ['income_thb', 'income', 'amount']));
        if (amount) {
          const s = (pick(r, ['income_source', 'source']) ?? 'platform').toLowerCase();
          res.income.push({
            date,
            platform: platform ?? 'none',
            source: (INCOME_SOURCES as readonly string[]).includes(s) ? (s as IncomeSource) : 'other',
            amount,
            clipId: clip,
            note: pick(r, ['note']),
          });
        }
        if (views === undefined && !amount) res.skipped++;
      });
      return res;
    },
  },
  {
    id: 'metricool',
    label: 'Metricool (ยอดต่อโพสต์ ทุกแพลตฟอร์ม)',
    hint: 'ไฟล์ยอดต่อโพสต์จาก Metricool (date, time, platform, title, url, views, likes, comments, shares, reach, saves) ยอดเป็นยอดสะสมของโพสต์ นำเข้าซ้ำได้ ระบบจะแทนค่าเดิมของโพสต์นั้น',
    columns: 'date, time, platform, title, url, views, likes, comments, shares, reach, saves, watch_time_sec',
    parse(text) {
      const {rows} = parseCsv(text);
      const res = empty();
      rows.forEach((r, i) => {
        const platform = toPlatform(pick(r, ['platform', 'network', 'แพลตฟอร์ม']));
        const date = toDate(pick(r, ['date', 'วันที่']));
        const views = num(pick(r, ['views', 'plays', 'video views', 'ยอดดู']));
        if (!platform || !date || views === undefined) {
          const url = pick(r, ['url', 'link', 'permalink']);
          if (platform && date && url) (res.links ??= []).push({platform, url, date, label: pick(r, ['title', 'text', 'caption', 'ชื่อ'])});
          res.skipped++;
          if (!platform) res.warnings.push(`แถว ${i + 2}: ไม่รู้จักแพลตฟอร์ม`);
          return;
        }
        const time = (pick(r, ['time', 'เวลา']) ?? '').match(/^(\d{1,2}):(\d{2})/);
        res.views.push({
          date,
          periodStart: date,
          platform,
          clipLabel: pick(r, ['title', 'text', 'caption', 'ชื่อ']) ?? pick(r, ['url']),
          url: pick(r, ['url', 'link', 'permalink']),
          postedAt: time ? `${date}T${time[1].padStart(2, '0')}:${time[2]}` : undefined,
          views,
          likes: num(pick(r, ['likes', 'reactions'])),
          comments: num(pick(r, ['comments'])),
          shares: num(pick(r, ['shares'])),
          reach: num(pick(r, ['reach'])),
          saves: num(pick(r, ['saves', 'saved'])),
          watchTimeSec: num(pick(r, ['watch_time_sec', 'watch time'])),
        });
      });
      return res;
    },
  },
  {
    id: 'posted-log',
    label: 'บันทึกการโพสต์ (POSTED-LOG.csv)',
    hint: 'ไฟล์ POSTED-LOG.csv หรือ clip-status.csv: สถานะการโพสต์ของแต่ละคลิป (yes = ลงแล้ว, scheduled หรือวันเวลา เช่น 2026-12-28T17:30 = ตั้งเวลา, failed = ไม่สำเร็จ) และสินค้า/ลิงก์ของคลิปขาย นำเข้าซ้ำได้ โพสต์ที่รู้ว่าลงแล้วจะไม่ถูกเปลี่ยนกลับ',
    columns: 'date, clip_id, title, facebook, instagram, youtube, tiktok, note (+ product, needs_product, shopee, lazada, tiktok_basket)',
    parse(text) {
      const {rows} = parseCsv(text);
      const res = {...empty(), clips: [] as ParsedClip[]};
      for (const r of rows) {
        const id = (pick(r, ['clip_id']) ?? '').trim();
        if (!/^[a-z0-9][a-z0-9-]*$/i.test(id)) {
          res.skipped++;
          continue;
        }
        const raw = pick(r, ['date']) ?? '';
        const m = raw.match(/^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}))?/);
        const publishedAt = m ? (m[2] ? `${m[1]}T${m[2]}` : m[1]) : ''; // "before-2026-12-20": date unknown
        const publications: Publication[] = [];
        for (const p of PLATFORMS) {
          const cell = (r[p] ?? '').trim();
          const v = cell.toLowerCase();
          if (['yes', 'posted', 'done', '✅', 'ลงแล้ว'].includes(v)) publications.push({platform: p, url: /^https?:/.test(cell) ? cell : '', publishedAt, state: 'published'});
          else if (/^https?:\/\//.test(cell)) publications.push({platform: p, url: cell, publishedAt, state: 'published'});
          else if (v === 'scheduled') publications.push({platform: p, url: '', publishedAt, state: 'scheduled'});
          else if (v === 'failed') publications.push({platform: p, url: '', publishedAt, state: 'failed'});
          else if (cell) {
            const at = cellTime(cell, publishedAt);
            if (at) publications.push({platform: p, url: '', publishedAt: at, state: 'scheduled'});
          }
        }
        const name = pick(r, ['product', 'สินค้า']);
        const needed = /^(yes|y|1|true|ใช่)$/i.test(pick(r, ['needs_product']) ?? '');
        const product: ProductInfo | undefined =
          name || needed
            ? {
                name: name ?? '',
                spec: pick(r, ['spec', 'สเปก']) || undefined,
                needed,
                shopee: pick(r, ['shopee']) || undefined,
                lazada: pick(r, ['lazada']) || undefined,
                tiktokBasket: /^(yes|y|1|true|ใช่|มีแล้ว)$/i.test(pick(r, ['tiktok_basket']) ?? ''),
              }
            : undefined;
        res.clips.push({id, title: pick(r, ['title']) ?? id, publications, product, note: pick(r, ['note']) || undefined});
      }
      return res;
    },
  },
  {
    id: 'credits',
    label: 'เครดิต ElevenLabs ต่อคลิป (credits.csv)',
    hint: 'ไฟล์ daily/credits.csv: เครดิตที่แต่ละคลิปใช้ ระบบแปลงเป็นบาทจากราคาแพ็กเกจในหน้าต้นทุน (ใส่ราคาและโควตาเครดิตของแพ็กเกจก่อน)',
    columns: 'date, clip, credits_used, estimated_left',
    parse(text) {
      const {rows} = parseCsv(text);
      const res = {...empty(), usage: [] as ParsedUsage[]};
      for (const r of rows) {
        const credits = num(pick(r, ['credits_used', 'credits']));
        const date = toDate(pick(r, ['date']));
        if (!credits || !date) {
          res.skipped++;
          continue;
        }
        res.usage.push({date, service: (pick(r, ['service']) ?? 'elevenlabs').toLowerCase(), clipLabel: pick(r, ['clip', 'clip_id']), credits});
      }
      return res;
    },
  },
  {
    id: 'commission',
    label: 'ค่าคอมมิชชัน (Shopee / Lazada / TikTok Shop)',
    hint: 'แม่แบบ: date, program (shopee/lazada/tiktok-shop), platform, clip_id, orders, commission_thb, note หรือไฟล์ "03 ตารางติดตามยอดขาย" ของ FAILAB (นำเข้าเฉพาะแถวที่กรอกคอมมิชชันแล้ว)',
    columns: 'date, program, platform, clip_id, orders, commission_thb, note',
    parse(text, opt) {
      const {rows} = parseCsv(text);
      const res = empty();
      for (const r of rows) {
        const amount = num(pick(r, ['commission_thb', 'commission', 'คอมมิชชัน(บาท)', 'คอมมิชชัน']));
        if (!amount) {
          res.skipped++;
          continue;
        }
        const platform = toPlatform(pick(r, ['platform', 'แพลตฟอร์ม'])) ?? 'none';
        res.income.push({
          date: toDate(pick(r, ['date', 'วันที่โพสต์', 'วันที่'])) ?? opt.periodEnd,
          platform,
          source: 'affiliate',
          program: toProgram(pick(r, ['program', 'ร้าน(TikTok Shop/Shopee/Lazada)', 'ร้าน'])),
          orders: num(pick(r, ['orders', 'ยอดขาย(ชิ้น)'])),
          amount,
          clipId: pick(r, ['clip_id']),
          note: [pick(r, ['รหัส']), pick(r, ['สินค้า', 'product']), pick(r, ['note', 'หมายเหตุ/ตัดสินใจ'])].filter(Boolean).join(' · ') || undefined,
        });
      }
      return res;
    },
  },
  platformAdapter(
    'youtube',
    'YouTube Studio',
    'YouTube Studio → Analytics → Advanced mode → เลือกช่วงวันที่ → Export → CSV แล้วอัปโหลดไฟล์ "Table data.csv"',
    {thb: ['estimated revenue (thb)', 'รายได้โดยประมาณ (thb)'], usd: ['estimated revenue (usd)', 'estimated revenue', 'รายได้โดยประมาณ']},
  ),
  platformAdapter(
    'tiktok',
    'TikTok Studio',
    'TikTok Studio → Analytics → Content → Download data (เลือกช่วงวันที่) แล้วอัปโหลดไฟล์ CSV',
    {thb: ['estimated rewards (thb)', 'รางวัลโดยประมาณ (thb)'], usd: ['estimated rewards', 'rewards', 'รางวัลโดยประมาณ']},
  ),
  platformAdapter(
    'facebook',
    'Facebook (Meta Business Suite)',
    'Meta Business Suite → Insights → Content → Export data → เลือก Facebook แล้วอัปโหลด CSV',
    {thb: ['estimated earnings (thb)', 'รายได้โดยประมาณ (thb)'], usd: ['estimated earnings (usd)', 'estimated earnings', 'รายได้โดยประมาณ']},
  ),
  platformAdapter(
    'instagram',
    'Instagram (Meta Business Suite)',
    'Meta Business Suite → Insights → Content → Export data → เลือก Instagram แล้วอัปโหลด CSV',
    {thb: ['earnings (thb)'], usd: ['estimated earnings (usd)', 'earnings']},
  ),
];

export const TEMPLATE_CSV =
  'date,platform,clip_id,views,likes,comments,shares,income_thb,income_source,note\n' +
  '2026-12-01,tiktok,ac-cost,12500,640,85,40,,,\n' +
  '2026-12-01,youtube,ac-cost,3400,210,18,5,42.50,platform,\n' +
  '2026-12-05,none,,,,,,1500,sponsor,รีวิวปลั๊กไฟ\n';

// --- Later: direct API sync -------------------------------------------------------------------------
// Each connector returns the same ParsedView / ParsedIncome rows as a CSV import, tagged origin "api:<id>".
// None is switched on yet: the channels need to exist and each platform must approve access first.
export interface ApiConnector {
  id: string;
  platform: Platform;
  label: string;
  needs: string;
  configured(): boolean;
  sync?(since: string): Promise<{views: ParsedView[]; income: ParsedIncome[]}>;
}

export const CONNECTORS: ApiConnector[] = [
  {
    id: 'youtube',
    platform: 'youtube',
    label: 'YouTube Analytics API',
    needs: 'Google Cloud project + OAuth ของช่อง (ยอดวิวใช้ได้ทันที, รายได้ต้องเข้าร่วม YouTube Partner Program)',
    configured: () => Boolean(process.env.YOUTUBE_OAUTH_REFRESH_TOKEN),
  },
  {
    id: 'tiktok',
    platform: 'tiktok',
    label: 'TikTok API (Display API)',
    needs: 'TikTok for Developers app ที่ผ่านการอนุมัติ (ยอดวิวต่อคลิป, ไม่มีข้อมูลรายได้)',
    configured: () => Boolean(process.env.TIKTOK_ACCESS_TOKEN),
  },
  {
    id: 'meta',
    platform: 'facebook',
    label: 'Meta Graph API (Facebook + Instagram)',
    needs: 'Meta app + Page access token พร้อมสิทธิ์ read_insights / instagram_manage_insights',
    configured: () => Boolean(process.env.META_PAGE_TOKEN),
  },
];
