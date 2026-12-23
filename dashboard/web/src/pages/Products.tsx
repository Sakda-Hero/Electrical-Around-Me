import {useState} from 'react';
import {api, refreshAll, type State, type ClipView} from '../api';
import {Card, useAction} from '../ui';

// One card per product the selling clips need: what to pick, which clips use it, and its links.
interface Item {
  name: string;
  spec?: string;
  clips: ClipView[];
  shopee?: string;
  lazada?: string;
  basket: boolean;
}

const ep = (c: ClipView) => c.id.match(/^EP\d+/i)?.[0] ?? c.id;
const epNum = (c: ClipView) => Number(c.id.match(/^EP0*(\d+)/i)?.[1] ?? 1000);

function items(s: State): Item[] {
  const map = new Map<string, Item>();
  for (const c of s.clips) {
    const p = c.product;
    if (!p?.name || !p.needed) continue;
    const it = map.get(p.name) ?? {name: p.name, spec: p.spec, clips: [], shopee: p.shopee, lazada: p.lazada, basket: Boolean(p.tiktokBasket)};
    it.clips.push(c);
    it.spec ||= p.spec;
    it.shopee ||= p.shopee;
    it.lazada ||= p.lazada;
    it.basket ||= Boolean(p.tiktokBasket);
    map.set(p.name, it);
  }
  for (const it of map.values()) it.clips.sort((a, b) => epNum(a) - epNum(b));
  // Items without a link first, those used by more clips first.
  return [...map.values()].sort((a, b) => Number(Boolean(a.shopee || a.lazada)) - Number(Boolean(b.shopee || b.lazada)) || b.clips.length - a.clips.length || epNum(a.clips[0]) - epNum(b.clips[0]));
}

function ProductCard({it}: {it: Item}) {
  const [busy, run] = useAction();
  const [shopee, setShopee] = useState(it.shopee ?? '');
  const [lazada, setLazada] = useState(it.lazada ?? '');
  const [basket, setBasket] = useState(it.basket);
  const has = Boolean(it.shopee || it.lazada);
  const dirty = shopee !== (it.shopee ?? '') || lazada !== (it.lazada ?? '') || basket !== it.basket;
  const valid = (v: string) => !v || v === it.shopee || v === it.lazada || /^https?:\/\/\S+$/.test(v.trim());
  return (
    <div className={`product-card ${has ? 'has' : ''}`}>
      <div className="product-head">
        <b>{it.name}</b>
        <span className={`tag ${has ? 'st-done' : 'st-link'}`}>{has ? 'มีลิงก์แล้ว' : 'ยังขาดลิงก์'}</span>
      </div>
      <p className="product-clips">
        ใช้ใน {it.clips.map((c) => (
          <a key={c.id} href={`#/clip/${c.id}`} title={c.title}>
            {ep(c)}
          </a>
        ))}
        {it.clips.length > 1 && <span className="muted"> (ชิ้นเดียวใช้ได้ {it.clips.length} คลิป)</span>}
      </p>
      {it.spec && <p className="product-spec">เลือกแบบ: {it.spec}</p>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid(shopee) || !valid(lazada)) return;
          void run(() => api('/api/products', {name: it.name, shopee, lazada, tiktokBasket: basket}).then(refreshAll), `บันทึกลิงก์ ${it.name} แล้ว`);
        }}
      >
        <label>
          Shopee
          <input value={shopee} onChange={(e) => setShopee(e.target.value)} placeholder="https://s.shopee.co.th/…" className={valid(shopee) ? '' : 'invalid'} />
        </label>
        <label>
          Lazada
          <input value={lazada} onChange={(e) => setLazada(e.target.value)} placeholder="https://s.lazada.co.th/…" className={valid(lazada) ? '' : 'invalid'} />
        </label>
        <label className="check">
          <input type="checkbox" checked={basket} onChange={(e) => setBasket(e.target.checked)} /> เลือกสินค้าในตะกร้า TikTok แล้ว
        </label>
        <button className="btn btn-primary btn-sm" disabled={busy || !dirty || !valid(shopee) || !valid(lazada)}>
          บันทึก
        </button>
      </form>
    </div>
  );
}

export function Products({s}: {s: State}) {
  const list = items(s);
  const missing = list.filter((i) => !i.shopee && !i.lazada);
  const clipsWaiting = missing.reduce((n, i) => n + i.clips.length, 0);
  const [copied, setCopied] = useState(false);
  const copyAll = () => {
    const lines = list
      .filter((i) => i.shopee || i.lazada)
      .map((i) => `${i.clips.map(ep).join(', ')} | ${i.name} | Shopee: ${i.shopee ?? '-'} | Lazada: ${i.lazada ?? '-'} | ตะกร้า TikTok: ${i.basket ? 'เลือกแล้ว' : 'ยัง'}`);
    void navigator.clipboard.writeText(lines.join('\n')).then(() => (setCopied(true), setTimeout(() => setCopied(false), 2000)));
  };
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>ลิงก์สินค้า</h1>
          <p>
            {list.length} สินค้า สำหรับคลิปขาย · ยังขาดลิงก์ {missing.length} ชิ้น ({clipsWaiting} คลิปรออยู่) · ใส่ลิงก์ครั้งเดียว ใช้กับทุกคลิปของสินค้านั้น
          </p>
        </div>
        <button className="btn" onClick={copyAll} disabled={!list.some((i) => i.shopee || i.lazada)}>
          {copied ? 'คัดลอกแล้ว' : 'คัดลอกลิงก์ทั้งหมด'}
        </button>
      </header>
      {!list.length ? (
        <Card>
          <p className="muted">ยังไม่มีรายการสินค้า นำเข้าไฟล์ clip-status.csv (แบบ “บันทึกการโพสต์”) ในหน้านำเข้าข้อมูลก่อน</p>
        </Card>
      ) : (
        <div className="product-grid">
          {list.map((it) => (
            <ProductCard key={it.name} it={it} />
          ))}
        </div>
      )}
    </div>
  );
}
