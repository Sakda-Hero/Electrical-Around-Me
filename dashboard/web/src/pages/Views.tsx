import {useMemo, useState} from 'react';
import type {State} from '../api';
import {Card, Stat, Segmented, SampleTag, Empty, PlatformDot} from '../ui';
import {StackedBars, Legend, BarList, type Bucket} from '../charts';
import {compact, int, monthsBack, today, ym, pct, baht, dateLabel, PLATFORM_ORDER, PLATFORM_COLOR, monthLabel} from '../format';
import {byMonth, platformSeries, sum, totalsBy} from '../stats';
import {PLATFORM_LABEL, type Platform} from '../../../server/types';

type Range = '30' | '90' | '180';
type SortKey = 'total' | Platform | 'eng' | 'income' | 'date';

export function Views({s}: {s: State}) {
  const [range, setRange] = useState<Range>('90');
  const [sort, setSort] = useState<SortKey>('total');
  const from = new Date(Date.now() - Number(range) * 864e5).toISOString().slice(0, 10);
  const rows = s.views.filter((v) => v.date >= from);
  const total = sum(rows, (v) => v.views);
  const byPlatform = totalsBy(rows, (v) => v.platform, (v) => v.views);
  const likes = sum(rows, (v) => (v.likes ?? 0) + (v.comments ?? 0) + (v.shares ?? 0));

  // Weekly buckets for 30/90 days, monthly for 180.
  const buckets: Bucket[] = useMemo(() => {
    if (range === '180') return byMonth(rows, monthsBack(6), (v) => v.views);
    const weeks = Math.ceil(Number(range) / 7);
    const end = Date.parse(today());
    return Array.from({length: weeks}, (_, i) => {
      const hi = new Date(end - (weeks - 1 - i) * 7 * 864e5).toISOString().slice(0, 10);
      const lo = new Date(Date.parse(hi) - 6 * 864e5).toISOString().slice(0, 10);
      const values: Record<string, number> = {};
      for (const v of rows) if (v.date >= lo && v.date <= hi) values[v.platform] = (values[v.platform] ?? 0) + v.views;
      return {key: hi, label: dateLabel(lo).replace(/ \d+$/, ''), values};
    });
  }, [rows, range]);

  const clipRows = s.clips
    .map((c) => {
      const vs = rows.filter((v) => v.clipId === c.id);
      const per = totalsBy(vs, (v) => v.platform, (v) => v.views);
      const t = sum(vs, (v) => v.views);
      const eng = t ? sum(vs, (v) => (v.likes ?? 0) + (v.comments ?? 0) + (v.shares ?? 0)) / t : 0;
      const income = sum(s.income.filter((i) => i.clipId === c.id && i.date >= from), (i) => i.amount);
      const pub = c.publications.map((p) => p.publishedAt).sort()[0];
      return {key: c.id, title: c.title, href: `#/clip/${c.id}` as string | undefined, sample: c.sample, per, total: t, eng, income, pub};
    })
    .filter((r) => r.total > 0);
  // posts made outside the dashboard (e.g. read from Metricool): one row per caption
  const unmatched = rows.filter((v) => !v.clipId);
  const byLabel = new Map<string, typeof rows>();
  for (const v of unmatched) if (v.clipLabel) byLabel.set(v.clipLabel, [...(byLabel.get(v.clipLabel) ?? []), v]);
  for (const [label, vs] of byLabel) {
    const t = sum(vs, (v) => v.views);
    if (!t) continue;
    clipRows.push({
      key: `post:${label}`,
      title: label,
      href: undefined,
      sample: false,
      per: totalsBy(vs, (v) => v.platform, (v) => v.views),
      total: t,
      eng: sum(vs, (v) => (v.likes ?? 0) + (v.comments ?? 0) + (v.shares ?? 0)) / t,
      income: 0,
      pub: vs.map((v) => v.periodStart ?? v.date).sort()[0],
    });
  }
  const unlabeled = unmatched.filter((v) => !v.clipLabel);
  const sorted = [...clipRows].sort((a, b) =>
    sort === 'total' ? b.total - a.total : sort === 'eng' ? b.eng - a.eng : sort === 'income' ? b.income - a.income : sort === 'date' ? (b.pub ?? '').localeCompare(a.pub ?? '') : (b.per[sort] ?? 0) - (a.per[sort] ?? 0),
  );
  const th = (k: SortKey, label: string) => (
    <th className={`r sortable ${sort === k ? 'sorted' : ''}`} onClick={() => setSort(k)}>
      {label}
      {sort === k ? ' ↓' : ''}
    </th>
  );

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>ยอดวิว</h1>
          <p>แยกตามแพลตฟอร์มและรายคลิป</p>
        </div>
        <div className="head-actions">
          <Segmented value={range} onChange={setRange} options={[['30', '30 วัน'], ['90', '90 วัน'], ['180', '6 เดือน']]} />
          <a className="btn" href="#/import">
            นำเข้ายอดวิว
          </a>
        </div>
      </header>

      <div className="stats">
        <Stat label={`ยอดวิวรวม ${range === '180' ? '6 เดือน' : range + ' วัน'}`} value={compact(total)} foot={<span className="muted">{int(total)} ครั้ง</span>} />
        {PLATFORM_ORDER.filter((p) => byPlatform[p]).sort((a, b) => byPlatform[b] - byPlatform[a]).slice(0, 2).map((p) => (
          <Stat key={p} label={`${PLATFORM_LABEL[p]} (อันดับ ${PLATFORM_ORDER.filter((x) => byPlatform[x]).sort((a, b) => byPlatform[b] - byPlatform[a]).indexOf(p) + 1})`} value={compact(byPlatform[p])} foot={<span className="muted">{pct(byPlatform[p] / total)} ของยอดวิว</span>} />
        ))}
        <Stat label="อัตราการมีส่วนร่วม" value={total ? pct(likes / total, 1) : '–'} foot={<span className="muted">(ถูกใจ + คอมเมนต์ + แชร์) ÷ วิว</span>} />
      </div>

      <div className="grid grid-2-1">
        <Card title={range === '180' ? 'ยอดวิวรายเดือน' : 'ยอดวิวรายสัปดาห์'} sub="แยกสีตามแพลตฟอร์ม">
          <Legend series={platformSeries()} />
          <StackedBars buckets={buckets} series={platformSeries()} format={int} axisFormat={compact} height={260} />
        </Card>
        <Card title="สัดส่วนยอดวิว">
          {total ? (
            <BarList format={compact} rows={PLATFORM_ORDER.filter((p) => byPlatform[p]).map((p) => ({key: p, label: <PlatformDot p={p} />, value: byPlatform[p], color: PLATFORM_COLOR[p]}))} />
          ) : (
            <Empty>ยังไม่มียอดวิว</Empty>
          )}
        </Card>
      </div>

      <Card title="ยอดวิวรายคลิป" sub="คลิกหัวคอลัมน์เพื่อเรียง · รายได้ = รายได้ที่ผูกกับคลิปนั้นโดยตรง">
        {sorted.length ? (
          <div className="table-wrap">
            <table className="table num-table">
              <thead>
                <tr>
                  <th>คลิป</th>
                  {th('date', 'โพสต์')}
                  {PLATFORM_ORDER.map((p) => th(p, PLATFORM_LABEL[p]))}
                  {th('total', 'รวม')}
                  {th('eng', 'มีส่วนร่วม')}
                  {th('income', 'รายได้')}
                </tr>
              </thead>
              <tbody>
                {sorted.map(({key, title, href, sample, per, total: t, eng, income, pub}) => (
                  <tr key={key}>
                    <td className="clip-cell">
                      {href ? <a href={href}>{title}</a> : <span title="โพสต์ที่ยังไม่ได้ผูกกับคลิปในระบบ">{title}</span>} {sample && <SampleTag />}
                      <div className="mini-stack">
                        {PLATFORM_ORDER.map((p) => (per[p] ? <i key={p} style={{flex: per[p], background: PLATFORM_COLOR[p]}} /> : null))}
                      </div>
                    </td>
                    <td className="r nowrap muted">{pub ? dateLabel(pub) : '–'}</td>
                    {PLATFORM_ORDER.map((p) => (
                      <td key={p} className="r">
                        {per[p] ? int(per[p]) : <span className="muted">–</span>}
                      </td>
                    ))}
                    <td className="r strong">{int(t)}</td>
                    <td className="r">{pct(eng, 1)}</td>
                    <td className="r">{income ? baht(income) : <span className="muted">–</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>ยังไม่มียอดวิวของคลิปในช่วงนี้</Empty>
        )}
        {byLabel.size > 0 && <p className="note">ชื่อที่ไม่มีลิงก์ = โพสต์ที่ยังไม่ได้ผูกกับคลิปในระบบ (เช่นคลิปที่โพสต์เองก่อนมีระบบนี้) แสดงตามแคปชัน</p>}
        {unlabeled.length > 0 && (
          <p className="note">
            มี {unlabeled.length} แถวจากไฟล์นำเข้าที่ยังจับคู่กับคลิปไม่ได้ ({compact(sum(unlabeled, (v) => v.views))} วิว) ระบบจับคู่จากลิงก์โพสต์ที่บันทึกในหน้าคลิป หรือจากชื่อคลิป
          </p>
        )}
      </Card>
    </div>
  );
}
