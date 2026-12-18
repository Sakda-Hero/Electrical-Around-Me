import {useState} from 'react';
import {api, refreshAll, type State} from '../api';
import {Card, Stat, Segmented, PlatformDot, SampleTag, Empty, useAction} from '../ui';
import {StackedBars, Legend} from '../charts';
import {baht, int, compact, monthsBack, dateLabel, today, ym, pct} from '../format';
import {byMonth, platformSeries, sum, totalsBy} from '../stats';
import {INCOME_SOURCES, INCOME_SOURCE_LABEL, type IncomeSource, type Platform} from '../../../server/types';
import {PLATFORM_ORDER} from '../format';

type Range = '3' | '6' | '12';

export function Income({s}: {s: State}) {
  const [range, setRange] = useState<Range>('6');
  const [platform, setPlatform] = useState<string>('all');
  const [source, setSource] = useState<string>('all');
  const [limit, setLimit] = useState(15);
  const [busy, run] = useAction();
  const months = monthsBack(Number(range));
  const rows = s.income.filter((i) => ym(i.date) >= months[0]);
  const total = sum(rows, (i) => i.amount);
  const perMonth = total / months.length;
  const curMonth = sum(rows.filter((i) => ym(i.date) === ym(today())), (i) => i.amount);
  const platformsUsed = [...PLATFORM_ORDER, 'none' as const].filter((p) => rows.some((i) => i.platform === p));
  const matrix = (p: string, src: IncomeSource) => sum(rows.filter((i) => i.platform === p && i.source === src), (i) => i.amount);
  const byPlatform = totalsBy(rows, (i) => i.platform, (i) => i.amount);
  const bySource = totalsBy(rows, (i) => i.source, (i) => i.amount);
  const listed = rows
    .filter((i) => (platform === 'all' || i.platform === platform) && (source === 'all' || i.source === source))
    .sort((a, b) => b.date.localeCompare(a.date));
  const clipTitle = (id?: string) => s.clips.find((c) => c.id === id)?.title;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>รายได้</h1>
          <p>แยกตามแพลตฟอร์มและแหล่งรายได้ (บาท)</p>
        </div>
        <div className="head-actions">
          <Segmented value={range} onChange={setRange} options={[['3', '3 เดือน'], ['6', '6 เดือน'], ['12', '12 เดือน']]} />
          <a className="btn btn-primary" href="#/import">
            + บันทึกรายได้
          </a>
        </div>
      </header>

      <div className="stats">
        <Stat label={`รายได้รวม ${range} เดือน`} value={baht(total)} />
        <Stat label="เฉลี่ยต่อเดือน" value={baht(perMonth)} />
        <Stat label="เดือนนี้ (ถึงวันนี้)" value={baht(curMonth)} />
        <Stat
          label="ยอดขายสินค้า (ชิ้น)"
          value={int(sum(rows, (i) => i.orders ?? 0))}
          foot={<span className="muted">ค่าคอม affiliate {baht(sum(rows.filter((i) => i.source === 'affiliate'), (i) => i.amount))}</span>}
        />
        <Stat
          label="แหล่งที่ทำเงินมากที่สุด"
          value={
            Object.keys(bySource).length
              ? INCOME_SOURCE_LABEL[(Object.entries(bySource) as [IncomeSource, number][]).sort((a, b) => b[1] - a[1])[0][0]]
              : '–'
          }
          foot={<span className="muted">{Object.keys(bySource).length ? pct(Math.max(...Object.values(bySource)) / total) + ' ของรายได้' : ''}</span>}
        />
      </div>

      <Card title="รายได้รายเดือน" sub="แยกสีตามแพลตฟอร์ม · ชี้ที่แท่งเพื่อดูตัวเลข">
        <Legend series={platformSeries(platformsUsed.includes('none'))} />
        <StackedBars buckets={byMonth(rows, months, (i) => i.amount)} series={platformSeries(true)} format={(n) => baht(n)} axisFormat={compact} height={280} highlightLast={ym(today())} />
      </Card>

      <Card title="ตารางรายได้: แพลตฟอร์ม × แหล่งรายได้" sub={`รวม ${range} เดือน`}>
        {rows.length ? (
          <div className="table-wrap">
            <table className="table num-table">
              <thead>
                <tr>
                  <th>แพลตฟอร์ม</th>
                  {INCOME_SOURCES.map((src) => (
                    <th key={src} className="r">
                      {INCOME_SOURCE_LABEL[src]}
                    </th>
                  ))}
                  <th className="r">รวม</th>
                  <th className="r">สัดส่วน</th>
                </tr>
              </thead>
              <tbody>
                {platformsUsed.map((p) => (
                  <tr key={p}>
                    <td>
                      <PlatformDot p={p as Platform} />
                    </td>
                    {INCOME_SOURCES.map((src) => (
                      <td key={src} className="r">
                        {matrix(p, src) ? baht(matrix(p, src)) : <span className="muted">–</span>}
                      </td>
                    ))}
                    <td className="r strong">{baht(byPlatform[p] ?? 0)}</td>
                    <td className="r">
                      <div className="share">
                        <span>{pct((byPlatform[p] ?? 0) / total)}</span>
                        <i style={{width: `${((byPlatform[p] ?? 0) / total) * 100}%`}} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>รวม</td>
                  {INCOME_SOURCES.map((src) => (
                    <td key={src} className="r">
                      {bySource[src] ? baht(bySource[src]) : '–'}
                    </td>
                  ))}
                  <td className="r">{baht(total)}</td>
                  <td className="r">100%</td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <Empty>ยังไม่มีรายได้ในช่วงนี้</Empty>
        )}
      </Card>

      <Card
        title="รายการรายได้"
        sub={`${listed.length} รายการ`}
        action={
          <div className="filters">
            <select value={platform} onChange={(e) => setPlatform(e.target.value)} aria-label="กรองแพลตฟอร์ม">
              <option value="all">ทุกแพลตฟอร์ม</option>
              {platformsUsed.map((p) => (
                <option key={p} value={p}>
                  {p === 'none' ? 'ไม่ระบุ' : p}
                </option>
              ))}
            </select>
            <select value={source} onChange={(e) => setSource(e.target.value)} aria-label="กรองแหล่งรายได้">
              <option value="all">ทุกแหล่งรายได้</option>
              {INCOME_SOURCES.map((src) => (
                <option key={src} value={src}>
                  {INCOME_SOURCE_LABEL[src]}
                </option>
              ))}
            </select>
          </div>
        }
      >
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>วันที่</th>
                <th>แพลตฟอร์ม</th>
                <th>แหล่งรายได้</th>
                <th>รายละเอียด</th>
                <th className="r">จำนวนเงิน</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {listed.slice(0, limit).map((i) => (
                <tr key={i.id}>
                  <td className="nowrap">{dateLabel(i.date)}</td>
                  <td>
                    <PlatformDot p={i.platform} />
                  </td>
                  <td>{INCOME_SOURCE_LABEL[i.source]}</td>
                  <td>
                    {i.note ?? clipTitle(i.clipId) ?? <span className="muted">–</span>}
                    {i.orders ? <span className="muted small"> · {int(i.orders)} ชิ้น</span> : null} {i.origin === 'sample' ? <SampleTag /> : <span className="tag">{i.origin === 'manual' ? 'กรอกเอง' : i.origin.replace('csv:', 'CSV ').replace('api:', 'API ')}</span>}
                  </td>
                  <td className="r strong">{baht(i.amount, 2)}</td>
                  <td className="r">
                    <button className="btn-link danger" disabled={busy} onClick={() => confirm('ลบรายการนี้?') && run(() => api(`/api/income/${i.id}`, undefined, 'DELETE').then(refreshAll), 'ลบแล้ว')}>
                      ลบ
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {listed.length > limit && (
          <div className="form-actions">
            <button className="btn btn-sm" onClick={() => setLimit(limit + 30)}>
              แสดงเพิ่ม ({listed.length - limit} รายการ)
            </button>
          </div>
        )}
      </Card>
    </div>
  );
}
