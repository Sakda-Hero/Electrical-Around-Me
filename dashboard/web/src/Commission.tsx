import type {State} from './api';
import {Card} from './ui';
import {baht, int, dateLabel} from './format';
import {AFFILIATE_LABEL, type AffiliateProgram} from '../../server/types';

// Commission per affiliate program. Programs with nothing recorded say so instead of showing ฿0.
const SHOWN: AffiliateProgram[] = ['shopee', 'lazada', 'tiktok-shop'];

export function CommissionCard({s, from}: {s: State; from?: string}) {
  const rows = s.income.filter((i) => i.source === 'affiliate' && i.origin !== 'sample' && (!from || i.date >= from));
  const programs = [...SHOWN, ...(rows.some((r) => !r.program || r.program === 'other') ? (['other'] as AffiliateProgram[]) : [])];
  return (
    <Card title="ค่าคอมมิชชัน Affiliate" sub="ยังไม่มี API ของ Shopee / Lazada / TikTok Shop ที่ต่อได้ตอนนี้ บันทึกเองหรือนำเข้าไฟล์ในหน้านำเข้าข้อมูล" action={<a href="#/import">+ บันทึก</a>}>
      <ul className="keys">
        {programs.map((p) => {
          const rs = rows.filter((r) => (r.program ?? 'other') === p);
          const total = rs.reduce((a, r) => a + r.amount, 0);
          const orders = rs.reduce((a, r) => a + (r.orders ?? 0), 0);
          const last = rs.map((r) => r.date).sort().pop();
          return (
            <li key={p}>
              <span className={`dot ${rs.length ? 'dot-done' : 'dot-idle'}`} />
              <span>
                {AFFILIATE_LABEL[p]}
                <small>{rs.length ? `${rs.length} รายการ${orders ? ` · ${int(orders)} ชิ้น` : ''} · ล่าสุด ${dateLabel(last!)}` : 'ยังไม่มีข้อมูล (ยังไม่เชื่อมต่อ)'}</small>
              </span>
              <b className={rs.length ? '' : 'muted'}>{rs.length ? baht(total, 2) : '–'}</b>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
