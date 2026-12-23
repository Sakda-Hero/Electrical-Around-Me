import {useState} from 'react';
import {api, refreshAll, type State, type ClipView} from '../api';
import {Card, Segmented, useAction} from '../ui';
import {ago} from '../format';
import type {Platform, Publication} from '../../../server/types';

// Per-clip posting status across the four platforms, plus the product link a selling clip needs.
const COLS: [Platform, string][] = [
  ['facebook', 'Facebook'],
  ['instagram', 'Instagram'],
  ['youtube', 'YouTube'],
  ['tiktok', 'TikTok'],
];

type Overall = 'done' | 'partial' | 'scheduled' | 'needs-link' | 'queued';
const OVERALL: Record<Overall, {label: string; cls: string}> = {
  done: {label: 'สำเร็จ 100%', cls: 'st-done'},
  partial: {label: 'ลงแล้วบางช่อง', cls: 'st-partial'},
  scheduled: {label: 'ตั้งเวลาแล้ว', cls: 'st-scheduled'},
  'needs-link': {label: 'ขาดลิงก์สินค้า', cls: 'st-link'},
  queued: {label: 'รอจัดคิว', cls: 'st-queued'},
};
const ORDER: Overall[] = ['done', 'partial', 'scheduled', 'needs-link', 'queued'];

const bangkokNow = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 16);
const hasLink = (c: ClipView) => Boolean(c.product?.shopee || c.product?.lazada);
const epNum = (c: ClipView) => Number(c.id.match(/^EP0*(\d+)/i)?.[1] ?? 1000);
const pub = (c: ClipView, p: Platform) => c.publications.find((x) => x.platform === p);

function overall(c: ClipView): Overall {
  const live = COLS.filter(([p]) => pub(c, p)?.state === 'published').length;
  if (live === COLS.length) return 'done';
  if (live === 0 && c.product?.needed && !hasLink(c)) return 'needs-link';
  if (live > 0) return 'partial';
  if (c.publications.some((p) => p.state === 'scheduled')) return 'scheduled';
  return 'queued';
}

const when = (at: string) => {
  const [d, t] = at.split('T');
  const today = bangkokNow().slice(0, 10);
  const tomorrow = new Date(Date.parse(today + 'T00:00:00Z') + 86400_000).toISOString().slice(0, 10);
  const label = d === today ? 'วันนี้' : d === tomorrow ? 'พรุ่งนี้' : new Date(d + 'T00:00:00').toLocaleDateString('th-TH', {day: 'numeric', month: 'short'});
  return t ? `${label} ${t}` : label;
};
const dayOf = (at: string) => when(at.slice(0, 10));

const Check = () => (
  <svg className="ok-box" viewBox="0 0 16 16" width="18" height="18" aria-label="ลงแล้ว">
    <rect width="16" height="16" rx="3.5" fill="#3cb371" />
    <path d="m4 8.3 2.6 2.6L12 5.5" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const shortTitle = (c: ClipView) => `${c.id.match(/^EP\d+/i)?.[0] ?? ''} ${c.title}`.trim();

function Cell({p, c, platform}: {p?: Publication; c: ClipView; platform: Platform}) {
  if (!p) {
    const mine = platform === 'tiktok' && c.product?.needed;
    return <span className="cell-none">{mine ? 'คุณลงเอง' : '–'}</span>;
  }
  if (p.state === 'published')
    return p.url ? (
      <a className="cell-live" href={p.url} target="_blank" rel="noreferrer" title="เปิดโพสต์">
        <Check />
      </a>
    ) : (
      <span className="cell-live">
        <Check />
      </span>
    );
  if (p.state === 'failed') return <span className="cell-failed">✕ ไม่สำเร็จ</span>;
  if (p.publishedAt && p.publishedAt < bangkokNow()) return <span className="cell-late" title="เลยเวลาที่ตั้งไว้ รอข้อมูลยืนยันว่าลงแล้ว">เลยเวลา · {when(p.publishedAt)}</span>;
  return <span className="cell-sched">{p.publishedAt ? when(p.publishedAt) : 'ตั้งเวลาแล้ว'}</span>;
}

function LinkLabel({v, name}: {v?: string; name: string}) {
  if (!v) return null;
  return /^https?:\/\//.test(v) ? (
    <a href={v} target="_blank" rel="noreferrer">
      {name} ✓
    </a>
  ) : (
    <span>{name} ✓</span>
  );
}

function ProductCell({c, onEdit}: {c: ClipView; onEdit: () => void}) {
  const pr = c.product;
  if (!pr?.needed && !pr?.name) return <span className="cell-none">ไม่ต้องใช้</span>;
  return (
    <div className="prod">
      <b>{pr.name || 'สินค้า'}</b>
      {hasLink(c) ? (
        <span className="prod-links">
          <LinkLabel v={pr.shopee} name="Shopee" />
          <LinkLabel v={pr.lazada} name="Lazada" />
          <span className={pr.tiktokBasket ? '' : 'muted'}>{pr.tiktokBasket ? 'ตะกร้า TikTok ✓' : 'ยังไม่เลือกตะกร้า TikTok'}</span>
        </span>
      ) : (
        <span className="cell-failed">ขาดลิงก์</span>
      )}
      <button className="linkish" onClick={onEdit}>
        {hasLink(c) ? 'แก้ลิงก์' : 'ใส่ลิงก์'}
      </button>
    </div>
  );
}

function LinkForm({c, onDone}: {c: ClipView; onDone: () => void}) {
  const [busy, run] = useAction();
  const [shopee, setShopee] = useState(c.product?.shopee ?? '');
  const [lazada, setLazada] = useState(c.product?.lazada ?? '');
  const [basket, setBasket] = useState(Boolean(c.product?.tiktokBasket));
  return (
    <form
      className="link-form"
      onSubmit={(e) => {
        e.preventDefault();
        void run(() => api(`/api/clips/${c.id}/product`, {shopee, lazada, tiktokBasket: basket}).then(refreshAll).then(onDone), 'บันทึกลิงก์แล้ว');
      }}
    >
      <label>
        ลิงก์ Shopee
        <input value={shopee} onChange={(e) => setShopee(e.target.value)} placeholder="https://s.shopee.co.th/…" />
      </label>
      <label>
        ลิงก์ Lazada
        <input value={lazada} onChange={(e) => setLazada(e.target.value)} placeholder="https://s.lazada.co.th/…" />
      </label>
      <label className="check">
        <input type="checkbox" checked={basket} onChange={(e) => setBasket(e.target.checked)} /> เลือกสินค้าในตะกร้า TikTok แล้ว
      </label>
      <div className="row">
        <button className="btn btn-primary btn-sm" disabled={busy}>
          บันทึก
        </button>
        <button type="button" className="btn btn-sm" onClick={onDone}>
          ยกเลิก
        </button>
      </div>
    </form>
  );
}

export function Status({s}: {s: State}) {
  const clips = s.clips.filter((c) => !c.sample && (c.publications.length || c.product || c.note || /^(EP\d|review)/i.test(c.id))).sort((a, b) => epNum(a) - epNum(b) || a.id.localeCompare(b.id));
  const [filter, setFilter] = useState<Overall | 'all'>('all');
  const [editing, setEditing] = useState<string | null>(null);
  const [view, setView] = useState<'groups' | 'table'>('groups');
  const by = (o: Overall) => clips.filter((c) => overall(c) === o);
  const missing = new Set(by('needs-link').map((c) => c.product?.name).filter(Boolean));
  const shown = filter === 'all' ? clips : by(filter);
  const updated = clips.map((c) => c.updatedAt).sort().pop();
  const late = clips.filter((c) => c.publications.some((p) => p.state === 'scheduled' && p.publishedAt && p.publishedAt < bangkokNow())).length;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>สถานะคลิป</h1>
          <p>
            {clips.length} คลิป · ลงช่องไหนแล้ว ตั้งเวลาไว้เมื่อไร และคลิปไหนยังขาดลิงก์สินค้า
            {updated ? ` · ข้อมูลอัปเดต ${ago(updated)}` : ''}
          </p>
        </div>
        <a className="btn" href="#/import">
          อัปเดตสถานะ (นำเข้าไฟล์)
        </a>
      </header>

      {!clips.length ? (
        <Card>
          <p className="muted">ยังไม่มีคลิปในระบบ นำเข้าไฟล์ clip-status.csv หรือ POSTED-LOG.csv (แบบ “บันทึกการโพสต์”) ในหน้านำเข้าข้อมูล</p>
        </Card>
      ) : (
        <>
          <div className="status-tiles">
            {ORDER.map((o) => (
              <button key={o} className={`status-tile ${OVERALL[o].cls} ${filter === o ? 'on' : ''}`} onClick={() => setFilter(filter === o ? 'all' : o)}>
                <span>{OVERALL[o].label}</span>
                <b>{by(o).length}</b>
                {o === 'needs-link' && missing.size > 0 && <small>ต้องหาสินค้า {missing.size} ชิ้น</small>}
              </button>
            ))}
          </div>
          {late > 0 && (
            <p className="callout callout-warn">
              {late} คลิปมีโพสต์ที่เลยเวลาตั้งไว้แล้วแต่ยังไม่มีข้อมูลยืนยันว่าลงแล้ว จะเปลี่ยนเป็น “ลงแล้ว” เองเมื่อนำเข้ายอดวิวจาก Metricool หรือบันทึกการโพสต์ล่าสุด
            </p>
          )}
          <div className="row" style={{marginBottom: 12}}>
            <Segmented value={view} onChange={setView} options={[['groups', 'แยกตามสถานะ'], ['table', 'ตารางทุกคลิป']]} />
          </div>
          {view === 'groups' && filter === 'all' ? (
            <Groups clips={clips} by={by} editing={editing} setEditing={setEditing} />
          ) : (
          <Card title={filter === 'all' ? 'ทุกคลิป' : OVERALL[filter].label} sub={filter === 'all' ? undefined : <button className="linkish" onClick={() => setFilter('all')}>ดูทุกคลิป</button>}>
            <div className="table-wrap">
              <table className="table status-table">
                <thead>
                  <tr>
                    <th>คลิป</th>
                    {COLS.map(([p, l]) => (
                      <th key={p}>{l}</th>
                    ))}
                    <th>สินค้า / ลิงก์</th>
                    <th>สถานะรวม</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((c) => {
                    const o = overall(c);
                    return [
                      <tr key={c.id}>
                        <td>
                          <a className="strong" href={`#/clip/${c.id}`}>
                            {c.id.match(/^EP\d+/i)?.[0] ?? c.id}
                          </a>
                          <small className="sub">{c.title}</small>
                          {c.note && <small className="sub muted">{c.note}</small>}
                        </td>
                        {COLS.map(([p]) => (
                          <td key={p} className="nowrap">
                            <Cell p={pub(c, p)} c={c} platform={p} />
                          </td>
                        ))}
                        <td>
                          <ProductCell c={c} onEdit={() => setEditing(editing === c.id ? null : c.id)} />
                        </td>
                        <td className="nowrap">
                          <span className={`tag ${OVERALL[o].cls}`}>{OVERALL[o].label}</span>
                        </td>
                      </tr>,
                      editing === c.id && (
                        <tr key={c.id + '-edit'} className="edit-row">
                          <td colSpan={COLS.length + 3}>
                            <LinkForm c={c} onDone={() => setEditing(null)} />
                          </td>
                        </tr>
                      ),
                    ];
                  })}
                </tbody>
              </table>
            </div>
          </Card>
          )}
        </>
      )}
    </div>
  );
}

// The grouped view: done clips as one line, partly posted and missing-link clips as tables,
// scheduled-only clips by day.
function Groups({clips, by, editing, setEditing}: {clips: ClipView[]; by: (o: Overall) => ClipView[]; editing: string | null; setEditing: (id: string | null) => void}) {
  const done = by('done');
  const scheduled = by('scheduled');
  const days = new Map<string, ClipView[]>();
  for (const c of scheduled) {
    const first = c.publications.filter((p) => p.state === 'scheduled' && p.publishedAt).map((p) => p.publishedAt).sort()[0] ?? '';
    const k = first.slice(0, 10);
    days.set(k, [...(days.get(k) ?? []), c]);
  }
  const notYt = (c: ClipView) => !pub(c, 'youtube');
  const table = (rows: ClipView[], product = false) => (
    <div className="table-wrap">
      <table className="table status-table grouped">
        <thead>
          <tr>
            <th>คลิป</th>
            {COLS.map(([p, l]) => (
              <th key={p}>{p === 'instagram' ? 'IG' : l}</th>
            ))}
            {product && <th>สินค้า / ลิงก์</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => [
            <tr key={c.id}>
              <td>
                <a href={`#/clip/${c.id}`}>{shortTitle(c)}</a>
                {c.note && <small className="sub muted">{c.note}</small>}
              </td>
              {COLS.map(([p]) => (
                <td key={p} className="nowrap">
                  <Cell p={pub(c, p)} c={c} platform={p} />
                </td>
              ))}
              {product && (
                <td>
                  <ProductCell c={c} onEdit={() => setEditing(editing === c.id ? null : c.id)} />
                </td>
              )}
            </tr>,
            editing === c.id && (
              <tr key={c.id + '-edit'} className="edit-row">
                <td colSpan={COLS.length + 2}>
                  <LinkForm c={c} onDone={() => setEditing(null)} />
                </td>
              </tr>
            ),
          ])}
        </tbody>
      </table>
    </div>
  );
  return (
    <div className="stack">
      <Card>
        <p className="group-line">
          <Check /> <b>สำเร็จ 100%:</b> {done.length ? done.map((c) => c.id.match(/^EP\d+/i)?.[0] ?? c.title).join(', ') : 'ยังไม่มี'}
        </p>
      </Card>
      {by('partial').length > 0 && (
        <Card title={<span><span className="gdot st-partial" />ลงแล้วบางช่อง ที่เหลือตั้งเวลาไว้</span>}>{table(by('partial'))}</Card>
      )}
      {scheduled.length > 0 && (
        <Card title={<span><span className="gdot st-scheduled" />ยังไม่ลงช่องไหน แต่ตั้งเวลาแล้ว</span>}>
          <ul className="day-list">
            {[...days].sort(([a], [b]) => a.localeCompare(b)).map(([d, cs]) => (
              <li key={d}>
                <b>{d ? dayOf(d) : 'ไม่ระบุวัน'}:</b> {cs.map((c) => c.id.match(/^EP\d+/i)?.[0] ?? c.title).join(', ')}
                {cs.some(notYt) && <span className="muted"> ({cs.filter(notYt).map((c) => c.id.match(/^EP\d+/i)?.[0]).join(', ')} ยังไม่ได้ตั้ง YouTube)</span>}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {by('queued').length > 0 && (
        <Card title={<span><span className="gdot st-queued" />รอจัดคิว</span>}>{table(by('queued'))}</Card>
      )}
      {by('needs-link').length > 0 && (
        <Card title={<span><span className="gdot st-link" />ยังไม่ลง เพราะขาดลิงก์สินค้า</span>} sub={<span>ใส่ลิงก์ทีละสินค้าได้ที่หน้า <a href="#/products">ลิงก์สินค้า</a></span>}>
          {table(by('needs-link'), true)}
        </Card>
      )}
    </div>
  );
}
