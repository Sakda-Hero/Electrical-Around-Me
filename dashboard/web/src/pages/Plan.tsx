import {useCallback, useEffect, useState} from 'react';
import {api} from '../api';
import {Card, useAction} from '../ui';

// Daily plan from the posting feed (built hourly in the cloud from Metricool + Buffer, see server/feed.ts):
// what the owner must do each day, a month calendar of posts, and which EPs are on all four platforms.

type Row = Record<string, any>;
export interface TodoRow {date: string; type: string; clip: string; item: string; note: string; done: boolean; why: string; late: boolean; day: string; name: string}
export interface Feed {
  status: Row[];
  calendar: Row[];
  todo: Row[];
  asOf: {status?: string; calendar?: string; todo?: string};
  receivedAt: string | null;
  source: 'url' | 'worker' | null;
  lastTry?: {at: string; ok: boolean; message: string};
}

export function useFeed() {
  const [feed, setFeed] = useState<Feed | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => api<Feed>('/api/feed').then((f) => (setFeed(f), setError(null))).catch((e) => setError(e.message)), []);
  useEffect(() => {
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [load]);
  return {feed, error, setFeed};
}

const P = ['facebook', 'instagram', 'youtube', 'tiktok'] as const;
const AB: Record<string, string> = {facebook: 'FB', instagram: 'IG', youtube: 'YT', tiktok: 'TT'};
const PNAME: Record<string, string> = {facebook: 'Facebook', instagram: 'Instagram', youtube: 'YouTube', tiktok: 'TikTok'};
const WD = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
const MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const MONTH = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const ICON: Record<string, string> = {tiktok: '🎵', link: '🔗', review: '👀', check: '☑'};

export const bkkToday = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
const thDay = (iso: string) => {
  const d = new Date(iso + 'T00:00:00Z');
  return `${WD[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`;
};
export const epLabel = (code?: string, name?: string) => {
  const m = /^EP\d+/i.exec(code ?? '');
  return m ? m[0].toUpperCase() + (name ? ' · ' + name : '') : name || code || '';
};
const epNum = (code: string) => Number(/^EP(\d+)/i.exec(code)?.[1] ?? 9999);
const asOfText = (s?: string) => (s ? `${thDay(s.slice(0, 10))} ${s.slice(11, 16)} น.` : '–');

/** To-do items with done/late flags: TikTok items tick when TikTok is live, link items when the clip has a link. */
export function todoState(feed: Feed): TodoRow[] {
  const by = Object.fromEntries(feed.status.map((c) => [c.clip, c]));
  const today = bkkToday();
  return feed.todo.map((t) => {
    const c = by[t.clip] ?? {};
    let done = Boolean(t.done);
    let why = '';
    if (t.type === 'tiktok') {
      done ||= c.tiktok_state === 'live';
      if (!done && c.link === 'ขาดลิงก์') why = 'ยังไม่มีลิงก์สินค้า';
    }
    if (t.type === 'link') done ||= c.link === 'มีแล้ว';
    const late = !done && t.date < today;
    return {...(t as TodoRow), done, why, late, day: late ? today : t.date, name: c.name ?? ''};
  });
}

export function TodoItem({t}: {t: TodoRow}) {
  const notes = [t.late && 'เลยกำหนดจาก ' + thDay(t.date), t.why, t.note].filter(Boolean);
  return (
    <div className={`todo-item${t.done ? ' done' : ''}`}>
      <span className="todo-ic">{t.done ? '✓' : ICON[t.type] ?? '•'}</span>
      <div>
        <div className="todo-tx">
          {t.clip && <b>{t.clip} </b>}
          {t.item}
        </div>
        {notes.length > 0 && <div className={`todo-nt${t.late || t.why ? ' warn' : ''}`}>{notes.join(' · ')}</div>}
      </div>
    </div>
  );
}

function Todo({feed}: {feed: Feed}) {
  const [all, setAll] = useState(false);
  const today = bkkToday();
  const items = todoState(feed).filter((t) => all || !t.done);
  const days: Record<string, typeof items> = {};
  for (const t of items) (days[t.day] ||= []).push(t);
  const keys = Object.keys(days).sort();
  // On a phone the days show one at a time: a strip of day chips picks which (today first).
  const [pick, setPick] = useState('');
  const sel = keys.includes(pick) ? pick : keys.includes(today) ? today : keys[0];
  return (
    <Card
      title="งานที่คุณต้องทำเองในแต่ละวัน"
      sub="ลง TikTok 18:00 พร้อมปักตะกร้า หาลิงก์สินค้า และเรื่องที่รอคุณ งานลง TikTok กับหาลิงก์จะขีดฆ่าเองเมื่อระบบเห็นว่าเสร็จ งานที่เลยวันจะยกมาไว้วันนี้"
      action={
        <label className="check-label">
          <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> แสดงงานที่เสร็จแล้ว
        </label>
      }
    >
      {!keys.length ? (
        <div className="empty">{feed.todo.length ? 'ไม่มีงานค้าง' : 'ยังไม่ได้รับรายการงาน'}</div>
      ) : (
        <>
        <div className="todo-strip" role="tablist" aria-label="เลือกวัน">
          {keys.map((k) => {
            const open = days[k].filter((t) => !t.done).length;
            return (
              <button key={k} role="tab" aria-selected={k === sel} className={`todo-chip${k === sel ? ' on' : ''}${k === today ? ' today' : ''}`} onClick={() => setPick(k)}>
                <b>{k === today ? 'วันนี้' : thDay(k)}</b>
                <small>{open ? `${open} งาน` : 'เสร็จ'}</small>
              </button>
            );
          })}
        </div>
        <div className="todo-days">
          {keys.map((k) => {
            const open = days[k].filter((t) => !t.done).length;
            return (
              <div key={k} className={`todo-day${k === today ? ' today' : ''}${k === sel ? ' sel' : ''}`}>
                <h3>
                  <b>{(k === today ? 'วันนี้ · ' : '') + thDay(k)}</b>
                  <span>{open ? `${open} งาน` : 'เสร็จหมดแล้ว'}</span>
                </h3>
                {days[k].map((t, i) => (
                  <TodoItem key={i} t={t} />
                ))}
              </div>
            );
          })}
        </div>
        </>
      )}
    </Card>
  );
}

function Calendar({feed}: {feed: Feed}) {
  const [month, setMonth] = useState(bkkToday().slice(0, 7));
  const [plat, setPlat] = useState('');
  const [y, m] = month.split('-').map(Number);
  const shift = (n: number) => setMonth(new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7));
  const byDay: Record<string, Row[]> = {};
  for (const r of feed.calendar) if (!plat || r.platform === plat) (byDay[r.date] ||= []).push(r);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const start = new Date(first);
  start.setUTCDate(1 - ((first.getUTCDay() + 6) % 7));
  const cells: Date[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    if (i >= 35 && d.getUTCMonth() !== m - 1) break;
    cells.push(d);
  }
  const today = bkkToday();
  return (
    <Card title="ปฏิทินลงคลิปรายเดือน" sub="กรอบทึบ = ตั้งเวลาใน Buffer หรือ Metricool แล้ว · แถบดำซ้าย = คุณลงเอง · เส้นประ = แผนที่ยังไม่ได้ตั้งเวลา · ชี้ที่รายการเพื่อดูชื่อเต็ม">
      <div className="cal-nav">
        <button className="btn btn-sm" onClick={() => shift(-1)} aria-label="เดือนก่อน">‹</button>
        <b>
          {MONTH[m - 1]} {y + 543}
        </b>
        <button className="btn btn-sm" onClick={() => shift(1)} aria-label="เดือนถัดไป">›</button>
        <select value={plat} onChange={(e) => setPlat(e.target.value)}>
          <option value="">ทุกแพลตฟอร์ม</option>
          {P.map((p) => (
            <option key={p} value={p}>
              {PNAME[p]}
            </option>
          ))}
        </select>
      </div>
      <div className="cal">
        {['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.', 'อา.'].map((w) => (
          <div key={w} className="cal-wd">
            {w}
          </div>
        ))}
        {cells.map((d) => {
          const iso = d.toISOString().slice(0, 10);
          const evs = byDay[iso] ?? [];
          const posts = evs.filter((e) => e.src !== 'failed').length;
          return (
            <div key={iso} className={`cal-day${d.getUTCMonth() !== m - 1 ? ' out' : ''}${iso === today ? ' today' : ''}${evs.length ? '' : ' empty'}`}>
              <div className="cal-dh">
                <b>
                  {d.getUTCDate()}
                  <span className="cal-wdn"> {thDay(iso)}</span>
                </b>
                <span>{posts ? `${posts} โพสต์` : ''}</span>
              </div>
              {evs.map((e, i) => (
                <span
                  key={i}
                  className={`cal-ev ev-${e.src}`}
                  title={[PNAME[e.platform], e.time, epLabel(e.clip, e.name), e.kind && 'คลิป' + e.kind, e.status, e.via && 'ผ่าน ' + (e.via === 'buffer' ? 'Buffer' : 'Metricool'), e.note].filter(Boolean).join(' · ')}
                >
                  <b>{AB[e.platform] ?? e.platform}</b> {e.time || 'ไม่กำหนดเวลา'} {epLabel(e.clip, e.name) || (e.kind === 'ขาย' ? 'คลิปขาย' : e.kind === 'สไลด์' ? 'สไลด์' : 'คลิปความรู้')}
                </span>
              ))}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

const CHIP: Record<string, string> = {live: 'pill-green', scheduled: 'pill-blue', overdue: 'pill-amber', check: 'pill-amber', failed: 'pill-red', owner: 'pill-violet', none: 'pill-gray'};

function Coverage({feed}: {feed: Feed}) {
  const [inc, setInc] = useState(true);
  const rows = [...feed.status].sort((a, b) => epNum(a.clip) - epNum(b.clip));
  const lack = (c: Row) => P.filter((p) => c[p + '_state'] !== 'live').map((p) => AB[p]);
  const shown = rows.filter((c) => !inc || lack(c).length);
  const full = rows.filter((c) => !lack(c).length).length;
  return (
    <Card
      title="แต่ละ EP ลงครบ 4 ช่องหรือยัง"
      sub={`ลงครบแล้ว ${full} จาก ${rows.length} คลิป`}
      action={
        <label className="check-label">
          <input type="checkbox" checked={inc} onChange={(e) => setInc(e.target.checked)} /> เฉพาะ EP ที่ยังไม่ครบ
        </label>
      }
    >
      <div className="table-wrap tall">
        <table className="table">
          <thead>
            <tr>
              <th>EP</th>
              {P.map((p) => (
                <th key={p}>{PNAME[p]}</th>
              ))}
              <th>ลงครบไหม</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((c) => {
              const l = lack(c);
              return (
                <tr key={c.clip}>
                  <td>
                    <b>{epLabel(c.clip, c.name || c.title)}</b>
                    {c.kind === 'คลิปขาย' && <div className="muted small">คลิปขาย · {c.product || '–'} · {c.link}</div>}
                  </td>
                  {P.map((p) => (
                    <td key={p}>
                      <span className={`pill ${CHIP[c[p + '_state']] ?? 'pill-gray'}`}>{c[p]}</span>
                    </td>
                  ))}
                  <td>{l.length ? <span className="pill pill-amber">ขาด {l.join(' ')}</span> : <span className="pill pill-green">ครบ 4 ช่อง</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export function FeedSource({feed}: {feed: Feed}) {
  return (
    <span className="muted small">
      ข้อมูลจากรอบอัปเดตเมื่อ {asOfText(feed.asOf.status ?? feed.asOf.calendar ?? feed.asOf.todo)}
      {feed.lastTry && !feed.lastTry.ok && ` · ดึงรอบล่าสุดไม่สำเร็จ: ${feed.lastTry.message}`}
    </span>
  );
}

export function Plan() {
  const {feed, error, setFeed} = useFeed();
  const [busy, run] = useAction();
  if (error) return <div className="banner banner-err">โหลดแผนไม่ได้: {error}</div>;
  if (!feed) return <div className="loading">กำลังโหลด…</div>;
  const empty = !feed.status.length && !feed.calendar.length && !feed.todo.length;
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>แผนรายวัน</h1>
          <FeedSource feed={feed} />
        </div>
        <button className="btn btn-sm" disabled={busy} onClick={() => run(() => api<Feed>('/api/feed/pull', {}).then(setFeed), 'ดึงข้อมูลล่าสุดแล้ว')}>
          ดึงข้อมูลล่าสุด
        </button>
      </header>
      {empty ? (
        <Card>
          <div className="empty">ยังไม่ได้รับข้อมูลแผน ระบบจะดึงเองทุก 15 นาทีเมื่อรอบอัปเดตรายชั่วโมงส่งข้อมูลมาแล้ว</div>
        </Card>
      ) : (
        <div className="grid">
          <Todo feed={feed} />
          <Calendar feed={feed} />
          <Coverage feed={feed} />
        </div>
      )}
    </div>
  );
}
