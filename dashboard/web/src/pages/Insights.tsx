import type {ReactNode} from 'react';
import type {State} from '../api';
import {Card, Empty, PlatformDot} from '../ui';
import {BarList} from '../charts';
import {compact, int, pct, baht, dateLabel, PLATFORM_ORDER, PLATFORM_COLOR, monthsBack} from '../format';
import {median, platformSources, costInMonth, incomeInMonth} from '../finance';
import {PLATFORM_LABEL, type Platform, type ViewStat} from '../../../server/types';

// Rough topic and hook buckets from the title, so patterns show up without tagging every clip by hand.
const topicOf = (t: string) =>
  /รีวิว|deli|kksky|ตะกร้า/i.test(t) ? 'รีวิวสินค้า' : /โซลาร์|แผง|แดด|kw|ขายไฟ|อินเวอร์เตอร์|solar/i.test(t) ? 'โซลาร์เซลล์' : /ไฟดูด|ไฟรั่ว|เบรกเกอร์|ปลอดภัย|อันตราย/.test(t) ? 'ความปลอดภัย' : 'ค่าไฟในบ้าน';
const hookOf = (t: string) => (/จริงหรือมั่ว|จริงไหม|จริงเหรอ/.test(t) ? 'จริงหรือมั่ว / จริงไหม' : /กี่บาท|กี่หน่วย|กี่เท่า|กี่ปี|กี่เปอร์เซ็นต์|เท่าไหร่/.test(t) ? 'ตัวเลข (กี่บาท/กี่หน่วย)' : /\?/.test(t) ? 'คำถามอื่น' : 'บอกเล่า / วิธีทำ');
const slotOf = (iso?: string) => {
  const h = iso ? Number(iso.slice(11, 13)) : NaN;
  if (Number.isNaN(h)) return null;
  return h < 6 ? 'ดึก (00–06)' : h < 12 ? 'เช้า (06–12)' : h < 17 ? 'บ่าย (12–17)' : h < 21 ? 'เย็น (17–21)' : 'ค่ำ (21–24)';
};

interface Post {
  v: ViewStat;
  title: string; // our clip title (short), for display
  text: string; // clip title + the platform's own title/caption, for topic and hook buckets
}

function groupMedian(posts: Post[], key: (p: Post) => string | null) {
  const g = new Map<string, number[]>();
  for (const p of posts) {
    const k = key(p);
    if (k) g.set(k, [...(g.get(k) ?? []), p.v.views]);
  }
  return [...g.entries()].map(([k, xs]) => ({k, n: xs.length, med: median(xs), total: xs.reduce((a, b) => a + b, 0)})).sort((a, b) => b.med - a.med);
}

export function Insights({s}: {s: State}) {
  const rows = s.views.filter((v) => v.origin !== 'sample' && v.views >= 0);
  const titleOf = (v: ViewStat) => s.clips.find((c) => c.id === v.clipId)?.title ?? v.clipLabel ?? '';
  const posts: Post[] = rows.map((v) => ({v, title: titleOf(v), text: `${titleOf(v)} ${v.clipLabel ?? ''}`}));
  const sources = platformSources(s.views);
  const missing = PLATFORM_ORDER.filter((p) => !sources[p].rows);

  if (!posts.length)
    return (
      <div className="page">
        <header className="page-head">
          <h1>วิเคราะห์ช่อง</h1>
        </header>
        <Empty>
          ยังไม่มียอดวิวจริง · <a href="#/import">นำเข้าไฟล์ Metricool</a>
        </Empty>
      </div>
    );

  const byPlatform = groupMedian(posts, (p) => p.v.platform);
  const byTopic = groupMedian(posts, (p) => topicOf(p.text));
  const byHook = groupMedian(posts, (p) => hookOf(p.text));
  const bySlot = groupMedian(posts, (p) => slotOf(p.v.postedAt));
  const eng = PLATFORM_ORDER.map((p) => {
    const ps = posts.filter((x) => x.v.platform === p && x.v.views > 0);
    const views = ps.reduce((a, x) => a + x.v.views, 0);
    const acts = ps.reduce((a, x) => a + (x.v.likes ?? 0) + (x.v.comments ?? 0) + (x.v.shares ?? 0) + (x.v.saves ?? 0), 0);
    return {p, views, rate: views ? acts / views : null, n: ps.length};
  }).filter((x) => x.n);
  const platMed = Object.fromEntries(byPlatform.map((g) => [g.k, g.med]));
  const breakouts = posts.filter((p) => p.v.views >= 5 * Math.max(20, platMed[p.v.platform] ?? 0)).sort((a, b) => b.v.views - a.v.views);
  const sorted = [...posts].sort((a, b) => b.v.views - a.v.views);
  // The same clip posted twice on one platform.
  const reposts = new Map<string, Post[]>();
  for (const p of posts) if (p.v.clipId) reposts.set(`${p.v.platform}|${p.v.clipId}`, [...(reposts.get(`${p.v.platform}|${p.v.clipId}`) ?? []), p]);
  const twice = [...reposts.values()].filter((xs) => xs.length > 1).map((xs) => xs.sort((a, b) => (a.v.postedAt ?? a.v.date).localeCompare(b.v.postedAt ?? b.v.date)));

  const months = monthsBack(3);
  const cost3 = months.reduce((a, m) => a + costInMonth(s.expenses, m), 0);
  const inc3 = months.reduce((a, m) => a + incomeInMonth(s.income, m), 0);
  const views3 = rows.filter((v) => v.date >= `${months[0]}-01`).reduce((a, v) => a + v.views, 0);

  const notes: {tone: 'good' | 'warn' | 'info'; text: ReactNode}[] = [];
  const small = (n: number) => (n < 5 ? ' (ข้อมูลยังน้อย ใช้เป็นสัญญาณเบื้องต้น)' : '');
  if (byPlatform.length > 1) {
    const [a, b] = byPlatform;
    notes.push({tone: 'good', text: <>ต่อโพสต์ <b>{PLATFORM_LABEL[a.k as Platform]}</b> ได้วิวกลาง ๆ {int(a.med)} วิว มากกว่า {PLATFORM_LABEL[b.k as Platform]} ({int(b.med)}){small(a.n)}</>});
  }
  if (byTopic.length > 1)
    notes.push({tone: 'info', text: <>หัวข้อที่ได้วิวต่อโพสต์ดีสุดคือ <b>{byTopic[0].k}</b> (ค่ากลาง {int(byTopic[0].med)} วิว จาก {byTopic[0].n} โพสต์) ต่ำสุดคือ {byTopic[byTopic.length - 1].k} ({int(byTopic[byTopic.length - 1].med)}){small(byTopic[0].n)}</>});
  if (byHook.length > 1) notes.push({tone: 'info', text: <>รูปแบบชื่อ/hook ที่ดีสุดตอนนี้: <b>{byHook[0].k}</b> (ค่ากลาง {int(byHook[0].med)} วิว){small(byHook[0].n)}</>});
  if (bySlot.length > 1) notes.push({tone: 'info', text: <>ช่วงเวลาโพสต์ที่ได้วิวดีสุด: <b>{bySlot[0].k}</b> (ค่ากลาง {int(bySlot[0].med)} วิว จาก {bySlot[0].n} โพสต์){small(bySlot[0].n)}</>});
  if (breakouts.length)
    notes.push({tone: 'good', text: <>คลิปที่หลุดขึ้นฟีด: <b>{breakouts[0].title}</b> บน {PLATFORM_LABEL[breakouts[0].v.platform]} ได้ {int(breakouts[0].v.views)} วิว (สูงกว่าค่ากลางของแพลตฟอร์มหลายเท่า) ทำต่อในแนวเดียวกันได้เลย</>});
  for (const xs of twice.slice(0, 2)) {
    const [a, b] = xs;
    notes.push({tone: 'info', text: <>{xs[0].title} โพสต์ซ้ำบน {PLATFORM_LABEL[a.v.platform]}: ครั้งแรก {int(a.v.views)} วิว ครั้งหลัง {int(b.v.views)} วิว · คลิปที่ไม่ติดรอบแรกยังมีโอกาสถ้าลงใหม่</>});
  }
  if (missing.length) notes.push({tone: 'warn', text: <>ยังไม่มียอดวิวจาก {missing.map((p) => PLATFORM_LABEL[p]).join(', ')} ช่องนี้ยังวิเคราะห์ไม่ได้ (ไม่ใช่ 0 วิว)</>});
  if (!s.income.length) notes.push({tone: 'warn', text: <>ยังไม่มีรายได้หรือคอมมิชชันในระบบ จึงยังคำนวณรายได้ต่อ 1,000 วิวและจุดคุ้มทุนไม่ได้</>});
  else if (views3 && inc3) {
    const rpm = (inc3 / views3) * 1000;
    notes.push({tone: inc3 >= cost3 ? 'good' : 'warn', text: <>3 เดือนล่าสุด รายได้ {baht(rpm, 2)} ต่อ 1,000 วิว {cost3 > inc3 ? <>ต้องได้ราว {compact((cost3 / inc3) * views3)} วิวต่อ 3 เดือนถึงจะคุ้มต้นทุน {baht(cost3)}</> : 'คุ้มต้นทุนแล้ว'}</>});
  }

  const bars = (g: ReturnType<typeof groupMedian>, label: (k: string) => ReactNode = (k) => k) => (
    <BarList share={false} format={(n) => int(n)} rows={g.map((x) => ({key: x.k, label: label(x.k), sub: `${x.n} โพสต์ · รวม ${compact(x.total)} วิว`, value: x.med}))} />
  );

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>วิเคราะห์ช่อง</h1>
          <p>จากยอดจริง {posts.length} โพสต์ · ค่ากลางของวิวต่อโพสต์ (median) ลดผลของคลิปที่หลุดขึ้นฟีดคลิปเดียว</p>
        </div>
      </header>

      <Card title="สรุปที่เห็นจากข้อมูลตอนนี้" sub="คำนวณอัตโนมัติจากตัวเลขในเว็บ จะเปลี่ยนตามข้อมูลที่นำเข้าเพิ่ม">
        <ul className="insights">
          {notes.map((n, i) => (
            <li key={i} className={`ins-${n.tone}`}>
              {n.text}
            </li>
          ))}
        </ul>
      </Card>

      <div className="grid grid-2">
        <Card title="วิวต่อโพสต์ แยกแพลตฟอร์ม" sub="ค่ากลาง">
          {bars(byPlatform, (k) => <PlatformDot p={k as Platform} />)}
        </Card>
        <Card title="อัตราการมีส่วนร่วม" sub="(ถูกใจ + คอมเมนต์ + แชร์ + บันทึก) ÷ วิว">
          <BarList share={false} format={(n) => pct(n, 1)} rows={eng.filter((x) => x.rate !== null).map((x) => ({key: x.p, label: <PlatformDot p={x.p} />, value: x.rate!, color: PLATFORM_COLOR[x.p], sub: `${x.n} โพสต์`}))} />
        </Card>
        <Card title="วิวต่อโพสต์ แยกหัวข้อ" sub="แยกหัวข้อจากชื่อคลิปอัตโนมัติ">
          {bars(byTopic)}
        </Card>
        <Card title="วิวต่อโพสต์ แยกรูปแบบ hook">{bars(byHook)}</Card>
        <Card title="วิวต่อโพสต์ แยกช่วงเวลาโพสต์" sub="เวลาไทย">
          {bySlot.length ? bars(bySlot) : <Empty>ไฟล์ที่นำเข้าไม่มีเวลาโพสต์</Empty>}
        </Card>
        <Card title="สถานะข้อมูลแต่ละแพลตฟอร์ม">
          <ul className="keys">
            {PLATFORM_ORDER.map((p) => (
              <li key={p}>
                <span className={`dot ${sources[p].rows ? 'dot-done' : 'dot-idle'}`} />
                <span>
                  <PlatformDot p={p} />
                  <small>{sources[p].rows ? `${sources[p].rows} โพสต์ · จาก ${sources[p].origins.join(', ')}` : 'ยังไม่เชื่อมต่อ / ยังไม่มียอด'}</small>
                </span>
                <b className={sources[p].rows ? 'ok' : 'muted'}>{sources[p].last ? `ล่าสุด ${dateLabel(sources[p].last!)}` : '–'}</b>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card title="โพสต์ทั้งหมด เรียงตามวิว">
        <div className="table-wrap">
          <table className="table num-table compact">
            <thead>
              <tr>
                <th>โพสต์</th>
                <th>แพลตฟอร์ม</th>
                <th>หัวข้อ</th>
                <th className="r">วันที่โพสต์</th>
                <th className="r">วิว</th>
                <th className="r">มีส่วนร่วม</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map(({v, title, text}) => (
                <tr key={v.id}>
                  <td className="clip-cell">{v.url ? <a href={v.url} target="_blank" rel="noreferrer">{title}</a> : title}</td>
                  <td>
                    <PlatformDot p={v.platform} />
                  </td>
                  <td className="muted">{topicOf(text)}</td>
                  <td className="r nowrap muted">{dateLabel(v.postedAt?.slice(0, 10) ?? v.date)}</td>
                  <td className="r strong">{int(v.views)}</td>
                  <td className="r">{v.views ? pct(((v.likes ?? 0) + (v.comments ?? 0) + (v.shares ?? 0) + (v.saves ?? 0)) / v.views, 1) : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
