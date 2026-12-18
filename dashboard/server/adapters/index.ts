// Import adapters: each one turns a platform's export (CSV today, API later) into ViewStat / IncomeEntry rows.
// Column names below are the ones the platforms' export screens use as far as we know, plus Thai variants.
// Exports change wording over time, so every field takes several aliases and the generic template always works.
import {parseCsv, pick, num, toDate} from './csv';
import type {IncomeEntry, IncomeSource, Platform, ViewStat} from '../types';
import {PLATFORMS, INCOME_SOURCES} from '../types';
import {youtubeStatus} from '../platforms/youtube';
import {metaStatus} from '../platforms/meta';
import {tiktokStatus} from '../platforms/tiktok';

export interface ImportOptions {
  periodStart?: string; // the range the export covers, when rows carry no date
  periodEnd: string;
  usdToThb: number;
}
export type ParsedView = Omit<ViewStat, 'id' | 'origin'>;
export type ParsedIncome = Omit<IncomeEntry, 'id' | 'origin'>;
export interface ImportResult {
  views: ParsedView[];
  income: ParsedIncome[];
  warnings: string[];
  skipped: number;
}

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

// Affiliate / shop order reports. Each row is one order line; rows are grouped per day + product (+ sub_id)
// into one income row with the number of items sold. Cancelled orders are skipped.
function affiliateAdapter(id: string, label: string, hint: string, platform: Platform | 'none'): Adapter {
  const C = {
    date: ['purchase time', 'order time', 'order created time', 'order date', 'created time', 'click time', 'วันที่สั่งซื้อ', 'เวลาสั่งซื้อ', 'date', 'วันที่'],
    status: ['order status', 'status', 'สถานะคำสั่งซื้อ', 'สถานะ'],
    item: ['item name', 'product name', 'product', 'ชื่อสินค้า', 'สินค้า'],
    qty: ['item quantity', 'qty', 'quantity', 'จำนวน', 'จำนวนสินค้า'],
    commission: ['net commission', 'total commission', 'estimated commission', 'est. commission', 'est. payout', 'commission', 'payout', 'ค่าคอมมิชชั่น', 'ค่าคอมมิชชัน', 'คอมมิชชั่นสุทธิ', 'คอมมิชชันโดยประมาณ'],
    sub: ['sub_id1', 'sub_id', 'subid', 'content id', 'video id', 'sub id'],
  };
  return {
    id,
    label,
    platform: platform === 'none' ? undefined : platform,
    hint,
    columns: 'วันที่สั่งซื้อ, สถานะ, ชื่อสินค้า, จำนวน, ค่าคอมมิชชัน, Sub_id (ถ้าใส่รหัสคลิปไว้ในลิงก์)',
    parse(text, opt) {
      const {rows, headers} = parseCsv(text);
      const res: ImportResult = {views: [], income: [], warnings: [], skipped: 0};
      if (!headers.some((h) => C.commission.some((a) => h.toLowerCase().includes(a)))) res.warnings.push('ไม่พบคอลัมน์ค่าคอมมิชชัน ตรวจว่าเลือกรายงานคำสั่งซื้อ/Conversion report');
      const groups = new Map<string, {date: string; item: string; sub?: string; amount: number; orders: number}>();
      for (const r of rows) {
        const status = (pick(r, C.status) ?? '').toLowerCase();
        if (/cancel|ยกเลิก|invalid|ไม่สำเร็จ|refund|คืน/.test(status)) {
          res.skipped++;
          continue;
        }
        const amount = num(pick(r, C.commission));
        if (amount === undefined) {
          res.skipped++;
          continue;
        }
        const date = toDate(pick(r, C.date)) ?? opt.periodEnd;
        const item = pick(r, C.item) ?? 'สินค้า';
        const sub = pick(r, C.sub);
        const key = `${date}|${item}|${sub ?? ''}`;
        const g = groups.get(key) ?? {date, item, sub, amount: 0, orders: 0};
        g.amount += amount;
        g.orders += num(pick(r, C.qty)) ?? 1;
        groups.set(key, g);
      }
      for (const g of groups.values())
        res.income.push({
          date: g.date,
          platform,
          source: 'affiliate',
          amount: Math.round(g.amount * 100) / 100,
          orders: g.orders,
          clipId: g.sub && /^[a-z0-9][a-z0-9-]*$/i.test(g.sub) ? g.sub : undefined,
          note: `${label}: ${g.item}`.slice(0, 200),
        });
      return res;
    },
  };
}

ADAPTERS.push(
  affiliateAdapter('shopee-affiliate', 'Shopee Affiliate (ยอดขาย/ค่าคอม)', 'affiliate.shopee.co.th → รายงาน → Conversion Report → ส่งออก CSV', 'none'),
  affiliateAdapter('lazada-affiliate', 'Lazada Affiliate (ยอดขาย/ค่าคอม)', 'adsense.lazada.co.th → Report → Conversion/Order report → Export', 'none'),
  affiliateAdapter('tiktok-shop-affiliate', 'TikTok Shop Affiliate (ยอดขาย/ค่าคอม)', 'TikTok Shop Affiliate Center (affiliate.tiktok.com) → Orders/Data → Export', 'tiktok'),
);

export const TEMPLATE_CSV =
  'date,platform,clip_id,views,likes,comments,shares,income_thb,income_source,note\n' +
  '2026-12-01,tiktok,ac-cost,12500,640,85,40,,,\n' +
  '2026-12-01,youtube,ac-cost,3400,210,18,5,42.50,platform,\n' +
  '2026-12-05,none,,,,,,1500,sponsor,รีวิวปลั๊กไฟ\n';

// --- Later: direct API sync -------------------------------------------------------------------------
// Each connector returns the same ParsedView / ParsedIncome rows as a CSV import, tagged origin "api:<id>".
// The real sync lives in ../sync.ts (autopilot); these entries only describe the connection on the Settings page.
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
    configured: () => youtubeStatus().connected,
  },
  {
    id: 'tiktok',
    platform: 'tiktok',
    label: 'TikTok API (Display API)',
    needs: 'TikTok for Developers app ที่ผ่านการอนุมัติ (ยอดวิวต่อคลิป, ไม่มีข้อมูลรายได้)',
    configured: () => tiktokStatus().connected,
  },
  {
    id: 'meta',
    platform: 'facebook',
    label: 'Meta Graph API (Facebook + Instagram)',
    needs: 'Meta app + Page access token พร้อมสิทธิ์ read_insights / instagram_manage_insights',
    configured: () => metaStatus().connected,
  },
];
