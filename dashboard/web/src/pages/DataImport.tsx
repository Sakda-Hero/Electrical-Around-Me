import {useState} from 'react';
import {api, refreshAll, type State} from '../api';
import {Card, useAction, Segmented, PlatformDot} from '../ui';
import {INCOME_SOURCES, INCOME_SOURCE_LABEL, PLATFORMS, PLATFORM_LABEL, AFFILIATE_PROGRAMS, AFFILIATE_LABEL, type Platform} from '../../../server/types';
import {today, int, baht, dateLabel} from '../format';

type Tab = 'income' | 'views' | 'csv';

export function DataImport({s}: {s: State}) {
  const [tab, setTab] = useState<Tab>('income');
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>นำเข้าข้อมูล</h1>
          <p>กรอกเอง หรืออัปโหลดไฟล์ที่ export จากแต่ละแพลตฟอร์ม</p>
        </div>
        <Segmented value={tab} onChange={setTab} options={[['income', 'บันทึกรายได้'], ['views', 'บันทึกยอดวิว'], ['csv', 'นำเข้าไฟล์ CSV']]} />
      </header>
      {tab === 'income' && <IncomeForm s={s} />}
      {tab === 'views' && <ViewsForm s={s} />}
      {tab === 'csv' && <CsvImport s={s} />}
    </div>
  );
}

function ClipSelect({s, value, onChange}: {s: State; value: string; onChange: (v: string) => void}) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">ไม่ผูกกับคลิป</option>
      {s.clips
        .filter((c) => !c.sample)
        .map((c) => (
          <option key={c.id} value={c.id}>
            {c.title}
          </option>
        ))}
    </select>
  );
}

function IncomeForm({s}: {s: State}) {
  const [f, setF] = useState({date: today(), platform: 'facebook', source: 'affiliate', program: 'shopee', orders: '', amount: '', clipId: '', note: ''});
  const [busy, run] = useAction();
  const recent = s.income.filter((i) => i.origin === 'manual').slice(-5).reverse();
  return (
    <div className="grid grid-2-1">
      <Card title="บันทึกรายได้" sub="เช่น ยอดโอนจากแพลตฟอร์ม, ค่าคอม Shopee/TikTok Shop, ค่าสปอนเซอร์">
        <div className="form">
          <label>
            วันที่ได้รับ / วันที่สิ้นสุดรอบ
            <input type="date" value={f.date} onChange={(e) => setF({...f, date: e.target.value})} />
          </label>
          <label>
            จำนวนเงิน (บาท)
            <input type="number" inputMode="decimal" min="0" step="0.01" placeholder="0.00" value={f.amount} onChange={(e) => setF({...f, amount: e.target.value})} />
          </label>
          <label>
            แพลตฟอร์ม
            <select value={f.platform} onChange={(e) => setF({...f, platform: e.target.value})}>
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {PLATFORM_LABEL[p]}
                </option>
              ))}
              <option value="none">ไม่ระบุ (เช่น สปอนเซอร์ตรง)</option>
            </select>
          </label>
          <label>
            แหล่งรายได้
            <select value={f.source} onChange={(e) => setF({...f, source: e.target.value})}>
              {INCOME_SOURCES.map((x) => (
                <option key={x} value={x}>
                  {INCOME_SOURCE_LABEL[x]}
                </option>
              ))}
            </select>
          </label>
          {f.source === 'affiliate' && (
            <>
              <label>
                โปรแกรม Affiliate
                <select value={f.program} onChange={(e) => setF({...f, program: e.target.value})}>
                  {AFFILIATE_PROGRAMS.map((p) => (
                    <option key={p} value={p}>
                      {AFFILIATE_LABEL[p]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                จำนวนชิ้นที่ขายได้ (ถ้ามี)
                <input type="number" min="0" value={f.orders} onChange={(e) => setF({...f, orders: e.target.value})} />
              </label>
            </>
          )}
          <label>
            คลิป (ถ้ามี)
            <ClipSelect s={s} value={f.clipId} onChange={(clipId) => setF({...f, clipId})} />
          </label>
          <label>
            หมายเหตุ
            <input placeholder="เช่น Shopee รอบ 1-15 ธ.ค." value={f.note} onChange={(e) => setF({...f, note: e.target.value})} />
          </label>
        </div>
        <div className="form-actions">
          <button className="btn btn-primary" disabled={busy} onClick={() => run(() => api('/api/income', f).then(() => (setF({...f, amount: '', note: ''}), refreshAll())), 'บันทึกรายได้แล้ว')}>
            บันทึก
          </button>
        </div>
      </Card>
      <Card title="บันทึกล่าสุด">
        {recent.length ? (
          <ul className="simple-list">
            {recent.map((i) => (
              <li key={i.id}>
                <span>
                  {dateLabel(i.date)} · <PlatformDot p={i.platform} />
                  <small>{i.note ?? INCOME_SOURCE_LABEL[i.source]}</small>
                </span>
                <b>{baht(i.amount, 2)}</b>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">ยังไม่มีรายการที่กรอกเอง</p>
        )}
      </Card>
    </div>
  );
}

function ViewsForm({s}: {s: State}) {
  const [f, setF] = useState({periodStart: '', date: today(), platform: 'tiktok', clipId: '', views: ''});
  const [busy, run] = useAction();
  return (
    <Card title="บันทึกยอดวิว" sub="ยอดวิวที่ได้ในช่วงวันที่ที่เลือก ถ้าบันทึกคลิป แพลตฟอร์ม และวันที่สิ้นสุดเดิมซ้ำ ระบบจะแทนที่ค่าเก่า">
      <div className="form">
        <label>
          ตั้งแต่วันที่ (ไม่บังคับ)
          <input type="date" value={f.periodStart} onChange={(e) => setF({...f, periodStart: e.target.value})} />
        </label>
        <label>
          ถึงวันที่
          <input type="date" value={f.date} onChange={(e) => setF({...f, date: e.target.value})} />
        </label>
        <label>
          แพลตฟอร์ม
          <select value={f.platform} onChange={(e) => setF({...f, platform: e.target.value as Platform})}>
            {PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {PLATFORM_LABEL[p]}
              </option>
            ))}
          </select>
        </label>
        <label>
          คลิป
          <ClipSelect s={s} value={f.clipId} onChange={(clipId) => setF({...f, clipId})} />
        </label>
        <label>
          ยอดวิว
          <input type="number" min="0" value={f.views} onChange={(e) => setF({...f, views: e.target.value})} />
        </label>
      </div>
      <div className="form-actions">
        <button className="btn btn-primary" disabled={busy} onClick={() => run(() => api('/api/views', f).then(() => (setF({...f, views: ''}), refreshAll())), 'บันทึกยอดวิวแล้ว')}>
          บันทึก
        </button>
      </div>
    </Card>
  );
}

interface Preview {
  views: {date: string; platform: Platform; clipId?: string; clipLabel?: string; views: number}[];
  income: {date: string; platform: Platform | 'none'; amount: number; note?: string; clipId?: string}[];
  warnings: string[];
  skipped: number;
  totalViews: number;
  totalIncome: number;
  totalUsage: number;
  totalClips: number;
}

function CsvImport({s}: {s: State}) {
  const [adapter, setAdapter] = useState('metricool');
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState(today());
  const [rate, setRate] = useState(String(s.settings.usdToThb));
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, run] = useAction();
  const a = s.adapters.find((x) => x.id === adapter)!;
  const body = {adapter, text, periodStart, periodEnd, usdToThb: Number(rate)};
  const title = (id?: string) => s.clips.find((c) => c.id === id)?.title;

  return (
    <div className="grid grid-1-2">
      <Card title="1. เลือกไฟล์">
        <div className="form form-1">
          <label>
            รูปแบบไฟล์
            <select value={adapter} onChange={(e) => (setAdapter(e.target.value), setPreview(null))}>
              {s.adapters.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
            </select>
          </label>
          <p className="hint">
            <b>วิธีได้ไฟล์:</b> {a.hint}
            <br />
            <b>คอลัมน์ที่อ่าน:</b> {a.columns}
          </p>
          {adapter === 'template' && (
            <a className="btn btn-sm" href="/api/template.csv">
              ดาวน์โหลดแม่แบบ CSV
            </a>
          )}
          <label className="file">
            <input
              type="file"
              accept=".csv,text/csv,.tsv,.txt"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setFileName(file.name);
                setText(await file.text());
                setPreview(null);
              }}
            />
            <span>{fileName || 'คลิกเพื่อเลือกไฟล์ .csv'}</span>
          </label>
          <div className="form">
            <label>
              ข้อมูลช่วงวันที่ (เริ่ม)
              <input type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} />
            </label>
            <label>
              ถึง
              <input type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} />
            </label>
          </div>
          {['youtube', 'tiktok', 'facebook', 'instagram'].includes(adapter) && (
            <label>
              อัตราแลกเปลี่ยน (บาทต่อ 1 USD) สำหรับรายได้ที่เป็นดอลลาร์
              <input type="number" step="0.01" value={rate} onChange={(e) => setRate(e.target.value)} />
            </label>
          )}
          <p className="hint">ใช้ช่วงวันที่เมื่อไฟล์ไม่มีคอลัมน์วันที่ (ไฟล์ export ส่วนใหญ่สรุปทั้งช่วง) ควร export ทีละช่วงที่ไม่ทับกัน เช่น ทีละเดือน</p>
        </div>
        <div className="form-actions">
          <button className="btn btn-primary" disabled={busy || !text} onClick={() => run(() => api<Preview>('/api/import/preview', body).then(setPreview))}>
            ตรวจไฟล์
          </button>
        </div>
      </Card>

      <Card title="2. ตรวจก่อนนำเข้า" sub={preview ? [preview.totalClips && `คลิป ${preview.totalClips}`, preview.totalViews && `ยอดวิว ${preview.totalViews} แถว`, preview.totalIncome && `รายได้ ${preview.totalIncome} แถว`, preview.totalUsage && `เครดิต ${preview.totalUsage} แถว`, `ข้าม ${preview.skipped} แถว (ไม่มีตัวเลข)`].filter(Boolean).join(' · ') : 'เลือกไฟล์แล้วกด “ตรวจไฟล์”'}>
        {preview && (
          <>
            {preview.warnings.map((w, i) => (
              <div key={i} className="callout callout-warn">
                {w}
              </div>
            ))}
            {preview.views.length > 0 && (
              <div className="table-wrap tall">
                <table className="table compact">
                  <thead>
                    <tr>
                      <th>ถึงวันที่</th>
                      <th>แพลตฟอร์ม</th>
                      <th>คลิป</th>
                      <th className="r">วิว</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.views.slice(0, 50).map((v, i) => (
                      <tr key={i}>
                        <td className="nowrap">{dateLabel(v.date)}</td>
                        <td>
                          <PlatformDot p={v.platform} />
                        </td>
                        <td>{title(v.clipId) ?? <span className="muted" title="ยังจับคู่กับคลิปไม่ได้">{v.clipLabel ?? v.clipId} (ไม่พบคลิป)</span>}</td>
                        <td className="r">{int(v.views)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {preview.income.length > 0 && (
              <table className="table compact">
                <thead>
                  <tr>
                    <th>วันที่</th>
                    <th>แพลตฟอร์ม</th>
                    <th>รายละเอียด</th>
                    <th className="r">บาท</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.income.slice(0, 30).map((v, i) => (
                    <tr key={i}>
                      <td className="nowrap">{dateLabel(v.date)}</td>
                      <td>
                        <PlatformDot p={v.platform} />
                      </td>
                      <td>{v.note}</td>
                      <td className="r">{baht(v.amount, 2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div className="form-actions">
              <button
                className="btn btn-primary"
                disabled={busy || (!preview.totalViews && !preview.totalIncome && !preview.totalUsage && !preview.totalClips)}
                onClick={() =>
                  run(
                    () =>
                      api<{views: number; income: number}>('/api/import/commit', body).then((r) => {
                        setPreview(null);
                        setText('');
                        setFileName('');
                        refreshAll();
                        return r;
                      }),
                    'นำเข้าข้อมูลแล้ว',
                  )
                }
              >
                ยืนยันนำเข้า
              </button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
