import {useEffect, useState} from 'react';
import {api, refreshAll, type State} from '../api';
import {Card, useAction, Empty} from '../ui';
import {ago} from '../format';

interface Product {
  id: string;
  name: string;
  links: {tiktokShop?: string; shopee?: string; lazada?: string};
  active?: boolean;
  candidate?: boolean;
  why?: string;
  priceRange?: string;
  commission?: string;
  problem?: string;
  sources?: string[];
}
interface Data {
  products: Product[];
  research: {file?: string; at?: string; tips?: string};
  lastResearchAt?: string;
}

const LINKS = [
  ['tiktokShop', 'TikTok Shop'],
  ['shopee', 'Shopee'],
  ['lazada', 'Lazada'],
] as const;

export function ProductsPage({s}: {s: State}) {
  const [d, setD] = useState<Data | null>(null);
  const [busy, run] = useAction();
  const [brief, setBrief] = useState({topic: '', notes: '', productId: '', productName: '', tiktokShop: '', shopee: '', lazada: '', pillar: 'ไฟฟ้าในบ้าน'});
  const [edit, setEdit] = useState<Record<string, Product['links']>>({});
  const load = () => api<Data>('/api/products').then(setD);
  useEffect(() => {
    load();
  }, []);
  const researching = s.jobs.find((j) => j.kind === 'research' && (j.status === 'running' || j.status === 'queued'));
  useEffect(() => {
    if (!researching) load();
  }, [researching?.id]);
  if (!d) return <div className="loading">กำลังโหลด…</div>;
  const active = d.products.filter((p) => p.active !== false && !p.candidate);
  const candidates = d.products.filter((p) => p.candidate);
  const other = d.products.filter((p) => p.active === false && !p.candidate);
  const newProduct = brief.productId === '__new';

  const submit = () =>
    run(
      () =>
        api('/api/brief', {
          topic: brief.topic,
          notes: brief.notes,
          pillar: brief.pillar,
          productId: newProduct ? undefined : brief.productId || undefined,
          productName: newProduct ? brief.productName : undefined,
          tiktokShop: brief.tiktokShop,
          shopee: brief.shopee,
          lazada: brief.lazada,
        }).then(() => (setBrief({...brief, topic: '', notes: '', productName: '', tiktokShop: '', shopee: '', lazada: ''}), load(), refreshAll())),
      'รับคำสั่งแล้ว Claude กำลังเขียนสคริปต์ แล้วจะผลิต ตรวจ และส่งให้คุณดูในหน้าผลิตคลิป',
    );

  const saveLinks = (p: Product) => run(() => api(`/api/products/${p.id}`, {links: edit[p.id]}, 'PUT').then(() => (setEdit({...edit, [p.id]: undefined as any}), load())), 'บันทึกลิงก์แล้ว');
  const setActive = (p: Product, v: boolean) => run(() => api(`/api/products/${p.id}`, {active: v}, 'PUT').then(load), v ? 'เปิดขายสินค้านี้แล้ว' : 'ปิดแล้ว');

  const row = (p: Product) => (
    <li key={p.id} className="product">
      <div className="row">
        <b>{p.name}</b>
        <span className="row">
          {p.candidate && <span className="tag tag-warn">จากรีเสิร์ช</span>}
          <label className="check">
            <input type="checkbox" checked={p.active !== false && !p.candidate} disabled={busy} onChange={(e) => setActive(p, e.target.checked)} />
            ใช้ทำคลิปขาย
          </label>
        </span>
      </div>
      {(p.why || p.priceRange || p.commission) && (
        <p className="small">
          {p.priceRange && <span className="tag">{p.priceRange}</span>} {p.commission && <span className="tag">{p.commission}</span>} {p.why}
        </p>
      )}
      {p.problem && <p className="muted small">ปัญหาที่คลิปเล่าได้: {p.problem}</p>}
      {p.sources?.length ? (
        <p className="small">
          ที่มา:{' '}
          {p.sources.map((u, i) => (
            <a key={i} href={u} target="_blank" rel="noreferrer">
              [{i + 1}]{' '}
            </a>
          ))}
        </p>
      ) : null}
      {edit[p.id] ? (
        <div className="form-grid">
          {LINKS.map(([k, label]) => (
            <label key={k}>
              ลิงก์ {label}
              <input value={edit[p.id][k] ?? ''} placeholder="https://..." onChange={(e) => setEdit({...edit, [p.id]: {...edit[p.id], [k]: e.target.value}})} />
            </label>
          ))}
          <div className="row">
            <button className="btn btn-sm" onClick={() => setEdit({...edit, [p.id]: undefined as any})}>
              ยกเลิก
            </button>
            <button className="btn btn-sm btn-primary" disabled={busy} onClick={() => saveLinks(p)}>
              บันทึกลิงก์
            </button>
          </div>
        </div>
      ) : (
        <p className="small">
          {LINKS.map(([k, label]) => (
            <span key={k} className={p.links[k] ? 'ok' : 'muted'}>
              {label} {p.links[k] ? '✓' : '–'} ·{' '}
            </span>
          ))}
          <button className="btn-link" onClick={() => setEdit({...edit, [p.id]: {...p.links}})}>
            ใส่ลิงก์ affiliate
          </button>
        </p>
      )}
    </li>
  );

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>สั่งคลิป & สินค้า</h1>
          <p>บอกหัวข้อและสินค้าที่อยากขาย ระบบจะเขียนสคริปต์ ทำคลิป ตรวจ และส่งให้คุณดูก่อนโพสต์</p>
        </div>
        <div className="head-actions">
          <button className="btn" disabled={busy || Boolean(researching)} onClick={() => run(() => api('/api/research', {}).then(refreshAll), 'เริ่มรีเสิร์ชแล้ว ใช้เวลาประมาณ 5-15 นาที')}>
            {researching ? 'กำลังรีเสิร์ช…' : 'รีเสิร์ชสินค้าขายดีตอนนี้'}
          </button>
        </div>
      </header>

      <div className="grid grid-2">
        <div className="stack">
          <Card title="สั่งทำคลิปใหม่" sub="ใส่เท่าที่รู้ ช่องที่เหลือ Claude จะคิดให้">
            <div className="cap-edit">
              <label>
                หัวข้อคลิป *
                <input value={brief.topic} onChange={(e) => setBrief({...brief, topic: e.target.value})} placeholder="เช่น ปลั๊กพ่วงเสียบแอร์ได้ไหม" />
              </label>
              <label>
                หมวด
                <select value={brief.pillar} onChange={(e) => setBrief({...brief, pillar: e.target.value})}>
                  <option>ไฟฟ้าในบ้าน</option>
                  <option>โซลาร์เซลล์</option>
                </select>
              </label>
              <label>
                สิ่งที่อยากให้พูด / ตัวเลขที่มี (ไม่บังคับ)
                <textarea rows={3} value={brief.notes} onChange={(e) => setBrief({...brief, notes: e.target.value})} placeholder="เช่น เน้นว่าต้องดูวัตต์รวม, ตัวนี้รับได้ 2300W" />
              </label>
              <label>
                สินค้าที่จะขายในคลิปนี้
                <select value={brief.productId} onChange={(e) => setBrief({...brief, productId: e.target.value})}>
                  <option value="">ไม่ขาย (คลิปความรู้)</option>
                  {[...active, ...candidates, ...other].map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {p.candidate ? ' (จากรีเสิร์ช)' : ''}
                    </option>
                  ))}
                  <option value="__new">+ สินค้าใหม่…</option>
                </select>
              </label>
              {newProduct && (
                <>
                  <label>
                    ชื่อสินค้า *
                    <input value={brief.productName} onChange={(e) => setBrief({...brief, productName: e.target.value})} />
                  </label>
                  {LINKS.map(([k, label]) => (
                    <label key={k}>
                      ลิงก์ {label}
                      <input value={brief[k]} onChange={(e) => setBrief({...brief, [k]: e.target.value})} placeholder="https://..." />
                    </label>
                  ))}
                </>
              )}
              <button className="btn btn-primary" disabled={busy || !brief.topic.trim() || (newProduct && !brief.productName.trim())} onClick={submit}>
                สร้างคลิป
              </button>
            </div>
          </Card>

          <Card title="เทคนิคขายจากรีเสิร์ชล่าสุด" sub={d.research.at ? `อัปเดต ${ago(d.research.at)}` : 'ยังไม่เคยรีเสิร์ช'}>
            {d.research.tips ? <div className="pre small">{d.research.tips}</div> : <p className="muted">กด “รีเสิร์ชสินค้าขายดีตอนนี้” ระบบจะค้นแล้วสรุปเทคนิคพร้อมแหล่งที่มา</p>}
          </Card>
        </div>

        <div className="stack">
          <Card title={`สินค้าที่ขายอยู่ (${active.length})`} sub="คลิปขายของอัตโนมัติจะเลือกจากรายการนี้">
            {active.length ? <ul className="products">{active.map(row)}</ul> : <Empty>ยังไม่มี เลือกจากรีเสิร์ชด้านล่าง หรือเพิ่มตอนสั่งคลิป</Empty>}
          </Card>
          <Card title={`สินค้าน่าขายจากรีเสิร์ช (${candidates.length})`} sub="ติ๊ก “ใช้ทำคลิปขาย” แล้วใส่ลิงก์ affiliate ของคุณ ตัวเลขยอดขายมาจากแหล่งที่อ้างอิง ควรเปิดดูก่อนตัดสินใจ">
            {candidates.length ? <ul className="products">{candidates.map(row)}</ul> : <p className="muted">ยังไม่มี</p>}
          </Card>
          {other.length > 0 && (
            <Card title={`ปิดไว้ (${other.length})`}>
              <ul className="products">{other.map(row)}</ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
