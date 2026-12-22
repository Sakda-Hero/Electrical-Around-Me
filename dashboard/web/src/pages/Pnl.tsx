import {useState} from 'react';
import {api, refreshAll, type State} from '../api';
import {Card, Stat, Empty, useAction, Segmented} from '../ui';
import {StackedBars, Legend} from '../charts';
import {baht, compact, int, monthsBack, monthLabel, today, ym, dateLabel} from '../format';
import {costInMonth, incomeInMonth, creditRate, clipCost, subscriptionInMonth} from '../finance';
import type {Expense} from '../../../server/types';

const SERIES = [
  {key: 'income', label: 'รายได้', color: '#00b894'},
  {key: 'cost', label: 'ต้นทุน', color: '#f47230'},
];

export function Pnl({s}: {s: State}) {
  const [range, setRange] = useState<'3' | '6' | '12'>('6');
  const months = monthsBack(Number(range));
  const cur = ym(today());
  const inc = (m: string) => incomeInMonth(s.income, m);
  const cost = (m: string) => costInMonth(s.expenses, m);
  const totalInc = months.reduce((a, m) => a + inc(m), 0);
  const totalCost = months.reduce((a, m) => a + cost(m), 0);
  const net = totalInc - totalCost;
  const curNet = inc(cur) - cost(cur);
  const published = s.clips.filter((c) => !c.sample && c.publications.some((p) => p.state !== 'scheduled' && p.state !== 'failed'));
  const viewsTotal = s.views.filter((v) => ym(v.date) >= months[0]).reduce((a, v) => a + v.views, 0);
  const noCosts = s.expenses.length === 0;
  const nothing = noCosts && !s.income.length;
  const money = (n: number) => (nothing ? '–' : <span className={n < 0 ? 'bad' : n > 0 ? 'ok' : ''}>{n < 0 ? '−' : ''}{baht(Math.abs(n))}</span>);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>ต้นทุน & กำไร/ขาดทุน</h1>
          <p>ค่าสมาชิกบริการ ค่าใช้จ่ายรายครั้ง และเครดิตที่แต่ละคลิปใช้ เทียบกับรายได้ทั้งหมด</p>
        </div>
        <Segmented value={range} onChange={setRange} options={[['3', '3 เดือน'], ['6', '6 เดือน'], ['12', '12 เดือน']]} />
      </header>

      {noCosts && (
        <div className="callout callout-warn">
          ยังไม่มีค่าใช้จ่ายในระบบ ตัวเลขกำไร/ขาดทุนจะยังไม่ครบจนกว่าจะใส่ค่าสมาชิกของแต่ละบริการ (เช่น ElevenLabs, Metricool, Claude) ด้านล่าง
        </div>
      )}

      <div className="stats">
        <Stat label={`กำไร/ขาดทุน ${range} เดือน`} value={money(net)} foot={<span className="muted">รายได้ {baht(totalInc)} − ต้นทุน {baht(totalCost)}</span>} />
        <Stat label="เดือนนี้" value={money(curNet)} foot={<span className="muted">{curNet < 0 ? 'ขาดทุน' : curNet > 0 ? 'กำไร' : 'เท่าทุน'} · ต้นทุนเดือนนี้ {baht(cost(cur))}</span>} />
        <Stat label="ต้นทุนต่อคลิปที่โพสต์" value={published.length && totalCost ? baht(totalCost / published.length) : '–'} foot={<span className="muted">{published.length} คลิปที่โพสต์แล้ว</span>} />
        <Stat label="ต้นทุนต่อ 1,000 วิว" value={viewsTotal && totalCost ? baht((totalCost / viewsTotal) * 1000, 2) : '–'} foot={<span className="muted">{compact(viewsTotal)} วิวในช่วงนี้</span>} />
      </div>

      <Card title="รายได้เทียบต้นทุน รายเดือน" sub="บาท · ชี้ที่แท่งเพื่อดูตัวเลข">
        <Legend series={SERIES} />
        <GroupedBars months={months} inc={inc} cost={cost} />
        <div className="table-wrap">
          <table className="table num-table compact">
            <thead>
              <tr>
                <th>เดือน</th>
                {months.map((m) => (
                  <th key={m} className="r">
                    {monthLabel(m)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>รายได้</td>
                {months.map((m) => (
                  <td key={m} className="r">
                    {baht(inc(m))}
                  </td>
                ))}
              </tr>
              <tr>
                <td>ต้นทุน</td>
                {months.map((m) => (
                  <td key={m} className="r">
                    {baht(cost(m))}
                  </td>
                ))}
              </tr>
              <tr className="strong">
                <td>กำไร/ขาดทุน</td>
                {months.map((m) => {
                  const n = inc(m) - cost(m);
                  return (
                    <td key={m} className={`r ${n < 0 ? 'bad' : n > 0 ? 'ok' : ''}`}>
                      {n < 0 ? '−' : ''}
                      {baht(Math.abs(n))}
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid grid-2">
        <Expenses s={s} />
        <Usage s={s} />
      </div>

      <ClipPnl s={s} />
    </div>
  );
}

function GroupedBars({months, inc, cost}: {months: string[]; inc: (m: string) => number; cost: (m: string) => number}) {
  const buckets = months.map((m) => ({key: m, label: monthLabel(m), values: {income: inc(m), cost: cost(m)}}));
  return <StackedBars grouped buckets={buckets} series={SERIES} format={(n) => baht(n)} axisFormat={compact} height={240} highlightLast={ym(today())} />;
}

const blank = {kind: 'subscription' as Expense['kind'], name: '', service: '', amount: '', cycle: 'monthly', start: today(), end: '', date: today(), creditQuota: '', clipId: '', note: ''};

function Expenses({s}: {s: State}) {
  const [f, setF] = useState(blank);
  const [busy, run] = useAction();
  const cur = ym(today());
  const subs = s.expenses.filter((e) => e.kind === 'subscription');
  const oneOff = s.expenses.filter((e) => e.kind === 'one-off').sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  const edit = (e: Expense) =>
    setF({...blank, ...e, amount: String(e.amount), creditQuota: e.creditQuota ? String(e.creditQuota) : '', service: e.service ?? '', end: e.end ?? '', start: e.start ?? today(), date: e.date ?? today(), clipId: e.clipId ?? '', note: e.note ?? '', cycle: e.cycle ?? 'monthly'} as typeof blank);
  return (
    <Card title="ค่าใช้จ่าย" sub="ค่าสมาชิกนับทุกเดือนตั้งแต่วันที่เริ่ม (รายปีนับ 1/12 ต่อเดือน) ค่าใช้จ่ายรายครั้งนับตามวันที่จ่าย">
      {s.expenses.length ? (
        <table className="table compact">
          <thead>
            <tr>
              <th>รายการ</th>
              <th className="r">ต่อเดือน (เดือนนี้)</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {subs.map((e) => (
              <tr key={e.id}>
                <td>
                  <b>{e.name}</b>
                  <div className="muted small">
                    {baht(e.amount)}/{e.cycle === 'yearly' ? 'ปี' : 'เดือน'} · เริ่ม {dateLabel(e.start!)}
                    {e.end ? ` · ถึง ${dateLabel(e.end)}` : ''}
                    {e.creditQuota ? ` · ${int(e.creditQuota)} เครดิต (${baht(e.amount / e.creditQuota, 4)}/เครดิต)` : ''}
                  </div>
                </td>
                <td className="r">{baht(subscriptionInMonth(e, cur))}</td>
                <td className="r nowrap">
                  <button className="btn-link" onClick={() => edit(e)}>
                    แก้
                  </button>{' '}
                  <button className="btn-link danger" disabled={busy} onClick={() => confirm(`ลบ ${e.name}?`) && run(() => api(`/api/expenses/${e.id}`, undefined, 'DELETE').then(refreshAll), 'ลบแล้ว')}>
                    ลบ
                  </button>
                </td>
              </tr>
            ))}
            {oneOff.map((e) => (
              <tr key={e.id}>
                <td>
                  <b>{e.name}</b>
                  <div className="muted small">
                    จ่ายครั้งเดียว {dateLabel(e.date!)}
                    {e.clipId ? ` · คลิป ${e.clipId}` : ''}
                  </div>
                </td>
                <td className="r">{baht(e.amount)}</td>
                <td className="r nowrap">
                  <button className="btn-link" onClick={() => edit(e)}>
                    แก้
                  </button>{' '}
                  <button className="btn-link danger" disabled={busy} onClick={() => confirm(`ลบ ${e.name}?`) && run(() => api(`/api/expenses/${e.id}`, undefined, 'DELETE').then(refreshAll), 'ลบแล้ว')}>
                    ลบ
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <Empty>ยังไม่มีค่าใช้จ่าย</Empty>
      )}
      <h3 className="form-title">{s.expenses.some((e) => e.id === (f as any).id) ? 'แก้ไขรายการ' : 'เพิ่มรายการ'}</h3>
      <div className="form">
        <label>
          ประเภท
          <select value={f.kind} onChange={(e) => setF({...f, kind: e.target.value as Expense['kind']})}>
            <option value="subscription">ค่าสมาชิก (จ่ายประจำ)</option>
            <option value="one-off">จ่ายครั้งเดียว</option>
          </select>
        </label>
        <label>
          ชื่อ
          <input placeholder="เช่น ElevenLabs Creator" value={f.name} onChange={(e) => setF({...f, name: e.target.value})} />
        </label>
        <label>
          จำนวนเงิน (บาท){f.kind === 'subscription' ? ' ต่อรอบ' : ''}
          <input type="number" min="0" step="0.01" value={f.amount} onChange={(e) => setF({...f, amount: e.target.value})} />
        </label>
        {f.kind === 'subscription' ? (
          <>
            <label>
              รอบการจ่าย
              <select value={f.cycle} onChange={(e) => setF({...f, cycle: e.target.value})}>
                <option value="monthly">รายเดือน</option>
                <option value="yearly">รายปี</option>
              </select>
            </label>
            <label>
              เริ่มสมัคร
              <input type="date" value={f.start} onChange={(e) => setF({...f, start: e.target.value})} />
            </label>
            <label>
              ยกเลิกเมื่อ (ถ้ามี)
              <input type="date" value={f.end} onChange={(e) => setF({...f, end: e.target.value})} />
            </label>
            <label>
              บริการที่ใช้เครดิต (ถ้ามี)
              <input placeholder="elevenlabs" value={f.service} onChange={(e) => setF({...f, service: e.target.value})} />
            </label>
            <label>
              เครดิตที่ได้ต่อรอบ
              <input type="number" min="0" placeholder="เช่น 40000" value={f.creditQuota} onChange={(e) => setF({...f, creditQuota: e.target.value})} />
            </label>
          </>
        ) : (
          <>
            <label>
              วันที่จ่าย
              <input type="date" value={f.date} onChange={(e) => setF({...f, date: e.target.value})} />
            </label>
            <label>
              คลิป (ถ้าเป็นค่าใช้จ่ายของคลิปเดียว)
              <select value={f.clipId} onChange={(e) => setF({...f, clipId: e.target.value})}>
                <option value="">ไม่ผูกกับคลิป</option>
                {s.clips.filter((c) => !c.sample).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
      </div>
      <div className="form-actions">
        {(f as any).id && (
          <button className="btn" onClick={() => setF(blank)}>
            ยกเลิก
          </button>
        )}
        <button className="btn btn-primary" disabled={busy} onClick={() => run(() => api('/api/expenses', f).then(() => (setF(blank), refreshAll())), 'บันทึกแล้ว')}>
          บันทึก
        </button>
      </div>
    </Card>
  );
}

function Usage({s}: {s: State}) {
  const services = [...new Set(s.usage.map((u) => u.service))];
  const title = (id?: string) => s.clips.find((c) => c.id === id)?.title;
  const rows = [...s.usage].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <Card title="เครดิตที่ใช้ต่อคลิป" sub="นำเข้าจาก credits.csv ในหน้านำเข้าข้อมูล ราคาต่อเครดิตคิดจากค่าสมาชิกที่ใส่ “เครดิตที่ได้ต่อรอบ”">
      {services.map((sv) => {
        const r = creditRate(s.expenses, sv);
        const used = s.usage.filter((u) => u.service === sv).reduce((a, u) => a + u.credits, 0);
        return (
          <p key={sv} className="hint">
            <b>{sv}</b>: ใช้ไปแล้ว {int(used)} เครดิต {r === null ? '· ยังไม่ได้ใส่ราคาแพ็กเกจ จึงยังแปลงเป็นบาทไม่ได้' : `· ${baht(r, 4)}/เครดิต ≈ ${baht(used * r)}`}
          </p>
        );
      })}
      {rows.length ? (
        <div className="table-wrap tall">
          <table className="table compact">
            <thead>
              <tr>
                <th>วันที่</th>
                <th>คลิป</th>
                <th className="r">เครดิต</th>
                <th className="r">บาท</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => {
                const r = creditRate(s.expenses, u.service);
                return (
                  <tr key={u.id}>
                    <td className="nowrap">{dateLabel(u.date)}</td>
                    <td>{title(u.clipId) ?? <span className="muted">{u.clipLabel ?? '–'} (ยังจับคู่คลิปไม่ได้)</span>}</td>
                    <td className="r">{int(u.credits)}</td>
                    <td className="r">{r === null ? <span className="muted">–</span> : baht(u.credits * r, 2)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>
          ยังไม่มีบันทึกเครดิตต่อคลิป · <a href="#/import">นำเข้า credits.csv</a>
        </Empty>
      )}
    </Card>
  );
}

function ClipPnl({s}: {s: State}) {
  const rows = s.clips
    .filter((c) => !c.sample)
    .map((c) => {
      const income = s.income.filter((i) => i.clipId === c.id).reduce((a, i) => a + i.amount, 0);
      const cost = clipCost(s.expenses, s.usage, c.id);
      const views = s.views.filter((v) => v.clipId === c.id).reduce((a, v) => a + v.views, 0);
      return {c, income, cost, views};
    })
    .filter((r) => r.views || r.income || r.cost.credits || r.cost.thb)
    .sort((a, b) => b.views - a.views);
  return (
    <Card title="รายคลิป: รายได้ ต้นทุน และยอดวิว" sub="ต้นทุนต่อคลิป = เครดิตที่คลิปใช้ × ราคาต่อเครดิต + ค่าใช้จ่ายรายครั้งที่ผูกกับคลิป (ค่าสมาชิกส่วนที่เหลือเป็นต้นทุนคงที่ของช่อง)">
      {rows.length ? (
        <div className="table-wrap">
          <table className="table num-table">
            <thead>
              <tr>
                <th>คลิป</th>
                <th className="r">ยอดวิว</th>
                <th className="r">รายได้</th>
                <th className="r">เครดิต</th>
                <th className="r">ต้นทุน</th>
                <th className="r">กำไร/ขาดทุน</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({c, income, cost, views}) => {
                const n = income - cost.thb;
                return (
                  <tr key={c.id}>
                    <td className="clip-cell">
                      <a href={`#/clip/${c.id}`}>{c.title}</a>
                    </td>
                    <td className="r">{views ? int(views) : <span className="muted">–</span>}</td>
                    <td className="r">{income ? baht(income) : <span className="muted">–</span>}</td>
                    <td className="r">{cost.credits ? int(cost.credits) : <span className="muted">–</span>}</td>
                    <td className="r">{cost.thb ? baht(cost.thb, 2) : cost.unpriced ? <span className="muted">ยังไม่มีราคา</span> : <span className="muted">–</span>}</td>
                    <td className={`r strong ${n < 0 ? 'bad' : n > 0 ? 'ok' : ''}`}>{income || cost.thb ? `${n < 0 ? '−' : ''}${baht(Math.abs(n), 2)}` : <span className="muted">–</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>ยังไม่มีข้อมูลรายคลิป</Empty>
      )}
    </Card>
  );
}
