import {useEffect, useState} from 'react';
import {api, refreshAll, type State} from '../api';
import {Card, useAction, PlatformDot, Segmented} from '../ui';
import {ago, dateTime} from '../format';
import {PLATFORMS, type AutopilotConfig, type AutopilotState, type Platform} from '../../../server/types';

interface Conn {
  appReady: boolean;
  connected: boolean;
  account?: string;
  missing: string[];
  instagram?: boolean;
}
interface Product {
  id: string;
  name: string;
  links: {tiktokShop?: string; shopee?: string; lazada?: string};
  active?: boolean;
}
interface Autopilot {
  config: AutopilotConfig;
  state: AutopilotState;
  nextSlots: Partial<Record<Platform, string>>;
  connections: {youtube: Conn; meta: Conn; tiktok: Conn};
  dryPublish: boolean;
  publishing: boolean;
  products: Product[];
  productsFile: string;
  active: boolean;
  metricool: {server: string | null; lastAt: string | null; followers: (Partial<Record<Platform, number>> & {at?: string}) | null};
  mirror: {at: string; host: string} | null;
  mirrorPush: {enabled: boolean; lastOkAt: string | null; error: string | null; url: string | null} | null;
}

const FLOW = ['รีเสิร์ชสินค้า / คุณสั่งหัวข้อเอง', 'คิดไอเดีย (ความรู้ + ขายของ)', 'เลือกหัวข้อของวัน', 'เขียนสคริปต์', 'ภาพ + เสียง + เรนเดอร์', 'แคปชันทุกแพลตฟอร์ม', 'ตรวจคลิปอัตโนมัติ', 'คุณดูและกดอนุมัติ', 'โพสต์ตามเวลา', 'ดึงยอดวิว / รายได้'];

export function AutopilotPage({s}: {s: State}) {
  const [a, setA] = useState<Autopilot | null>(null);
  const [busy, run] = useAction();
  const [times, setTimes] = useState<Record<Platform, string> | null>(null);
  const load = () => api<Autopilot>('/api/autopilot').then((x) => (setA(x), setTimes((t) => t ?? (Object.fromEntries(PLATFORMS.map((p) => [p, (x.config.postTimes[p] ?? []).join(', ')])) as Record<Platform, string>))));
  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, []);
  if (!a) return <div className="loading">กำลังโหลด…</div>;
  const c = a.config;
  const save = (patch: Partial<AutopilotConfig>) => run(() => api('/api/autopilot', patch, 'PUT').then(load), 'บันทึกแล้ว');
  const connOf = (p: Platform): Conn => (p === 'youtube' ? a.connections.youtube : p === 'tiktok' ? a.connections.tiktok : a.connections.meta);
  const provider = (p: Platform) => (p === 'youtube' ? 'google' : p === 'tiktok' ? 'tiktok' : 'meta');
  const review = s.clips.filter((x) => x.status === 'review').length;
  const approved = s.clips.filter((x) => x.status === 'approved').length;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Autopilot</h1>
          <p>ระบบทำงานเองทุกครั้งที่เปิดคอมพิวเตอร์ คุณมีหน้าที่แค่ดูคลิปแล้วกดอนุมัติ</p>
        </div>
        {!a.mirror && <div className="head-actions">
          <button className="btn" disabled={busy} onClick={() => run(() => api('/api/autopilot/sync', {}).then(load).then(refreshAll), 'ดึงยอดแล้ว')}>
            ดึงยอดตอนนี้
          </button>
          <button className="btn btn-primary" disabled={busy} onClick={() => run(() => api('/api/autopilot/run', {}).then(load), 'สั่งให้ทำงานรอบนี้แล้ว')}>
            ทำงานรอบนี้เลย
          </button>
        </div>}
      </header>

      {!a.active && !a.mirror && <div className="banner banner-err">Autopilot ไม่ได้ทำงานบนเซิร์ฟเวอร์นี้ (ต้องรันบนคอมพิวเตอร์ของคุณ ด้วย start-autopilot.cmd)</div>}
      {a.dryPublish && <div className="banner">โหมดทดลองโพสต์ (STUDIO_PUBLISH_DRY_RUN=1): ระบบจะทำทุกขั้นแต่ไม่อัปโหลดจริง</div>}

      <ol className="stepper stepper-wrap">
        {FLOW.map((f, i) => (
          <li key={f} className={i === 7 ? 'now' : ''}>
            <span>{i + 1}</span>
            {f}
          </li>
        ))}
      </ol>

      <div className="grid grid-2">
        <div className="stack">
          <Card title="สถานะ" sub={a.state.lastTickAt ? `ตรวจงานล่าสุด ${ago(a.state.lastTickAt)}` : 'ยังไม่เริ่มรอบแรก'}>
            <div className="mini-stats">
              <div>
                <small>รอคุณตรวจ</small>
                <b>
                  <a href="#/studio">{review}</a>
                </b>
              </div>
              <div>
                <small>อนุมัติแล้ว รอโพสต์</small>
                <b>{approved}</b>
              </div>
              <div>
                <small>โพสต์รอบถัดไป</small>
                <b className="small">{Object.values(a.nextSlots).sort()[0] ? dateTime(Object.values(a.nextSlots).sort()[0]!) : '–'}</b>
              </div>
            </div>
            <p className="muted small">ดึงยอดล่าสุด: {a.state.lastSyncAt ? `${ago(a.state.lastSyncAt)} · ${a.state.lastSyncResult ?? ''}` : 'ยังไม่เคย'}</p>
            <label className="check">
              <input type="checkbox" checked={c.enabled} disabled={busy} onChange={(e) => save({enabled: e.target.checked})} />
              <b>เปิด Autopilot</b>
            </label>
          </Card>

          <Card title="ตั้งค่าการผลิต">
            <div className="form-grid">
              <label>
                คลิปใหม่ต่อวัน
                <input type="number" min={0} max={5} value={c.clipsPerDay} onChange={(e) => save({clipsPerDay: Number(e.target.value)})} />
              </label>
              <label>
                สัดส่วนคลิปขายของ
                <select value={c.sellRatio} onChange={(e) => save({sellRatio: Number(e.target.value)})}>
                  {[0, 0.2, 0.3, 0.4, 0.5].map((r) => (
                    <option key={r} value={r}>
                      {r === 0 ? 'ไม่ขาย (ความรู้ล้วน)' : `${r * 100}% (ทุก ${Math.round(1 / r)} คลิป ขาย 1)`}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                ขอไอเดียเพิ่มเมื่อเหลือน้อยกว่า
                <input type="number" min={0} max={30} value={c.minIdeas} onChange={(e) => save({minIdeas: Number(e.target.value)})} />
              </label>
              <label>
                รีเสิร์ชสินค้าขายดีทุกกี่วัน (0 = ปิด)
                <input type="number" min={0} max={60} value={c.researchEveryDays} onChange={(e) => save({researchEveryDays: Number(e.target.value)})} />
              </label>
              <label>
                ดึงยอดทุกกี่ชั่วโมง
                <input type="number" min={1} max={48} value={c.syncEveryHours} onChange={(e) => save({syncEveryHours: Number(e.target.value)})} />
              </label>
            </div>
            <label className="check">
              <input type="checkbox" checked={c.autoProduce} onChange={(e) => save({autoProduce: e.target.checked})} />
              เขียนสคริปต์เสร็จแล้วผลิตคลิปต่อเลย
            </label>
            <label className="check">
              <input type="checkbox" checked={c.autoPublish} onChange={(e) => save({autoPublish: e.target.checked})} />
              ข้ามการอนุมัติ: คลิปที่ผ่านการตรวจอัตโนมัติจะโพสต์เอง <span className="warn small">(ไม่แนะนำ ตัวเลขในคลิปยังต้องมีคนตรวจ)</span>
            </label>
          </Card>

          <Card title="เวลาโพสต์แต่ละแพลตฟอร์ม" sub="ค่าเริ่มต้นมาจากรีเสิร์ชช่วงเวลาที่คนไทยดูมากที่สุด แพลตฟอร์มละ 1 คลิปต่อรอบ ถ้าเปิดเครื่องหลังเวลาโพสต์ จะโพสต์ทันทีที่เปิด (ภายในวันเดียวกัน)">
            {times && (
              <div className="form-grid">
                {PLATFORMS.map((p) => (
                  <label key={p}>
                    <span>
                      <PlatformDot p={p} /> {a.nextSlots[p] && <span className="muted small">ถัดไป {dateTime(a.nextSlots[p]!)}</span>}
                    </span>
                    <input value={times[p]} onChange={(e) => setTimes({...times, [p]: e.target.value})} placeholder="เช่น 11:30, 19:00" />
                  </label>
                ))}
              </div>
            )}
            <button
              className="btn btn-sm btn-primary"
              disabled={busy || !times}
              onClick={() => save({postTimes: Object.fromEntries(PLATFORMS.map((p) => [p, times![p].split(/[,\s]+/).filter(Boolean)])) as AutopilotConfig['postTimes']})}
            >
              บันทึกเวลา
            </button>
            <div className="form-grid">
              <label>
                TikTok
                <Segmented
                  value={c.tiktokMode}
                  options={[
                    ['draft', 'ส่งเป็นฉบับร่าง (ปักตะกร้าเองในแอป)'],
                    ['direct', 'โพสต์ตรง'],
                  ]}
                  onChange={(v) => save({tiktokMode: v})}
                />
              </label>
              <label>
                YouTube
                <select value={c.youtubePrivacy} onChange={(e) => save({youtubePrivacy: e.target.value as AutopilotConfig['youtubePrivacy']})}>
                  <option value="public">สาธารณะ</option>
                  <option value="unlisted">ไม่เป็นสาธารณะ (มีลิงก์ดูได้)</option>
                  <option value="private">ส่วนตัว</option>
                </select>
              </label>
            </div>
          </Card>
        </div>

        <div className="stack">
          <Card title="ยอดวิวจาก Metricool" sub="ดึงยอดวิว ไลก์ แชร์ ของทุกโพสต์ทั้ง 4 แพลตฟอร์ม (รวมคลิปที่โพสต์เองก่อนมีระบบนี้) ผ่าน Claude Code กับ connector Metricool ไม่ต้องซื้อแพ็กเกจ API">
            <p className="small">
              {a.metricool.server ? <span className="tag tag-ok">พบ Metricool ใน Claude Code</span> : <span className="tag tag-warn">ยังไม่พบ Metricool ใน Claude Code บนเครื่องนี้</span>}{' '}
              <span className="muted">ดึงล่าสุด: {a.metricool.lastAt ? ago(a.metricool.lastAt) : 'ยังไม่เคย'}</span>
            </p>
            {a.metricool.followers && (
              <p className="small">
                ผู้ติดตาม:{' '}
                {PLATFORMS.filter((p) => a.metricool.followers?.[p]).map((p) => (
                  <span key={p} className="tag">
                    <PlatformDot p={p} /> {a.metricool.followers![p]!.toLocaleString()}
                  </span>
                ))}
              </p>
            )}
            <label>
              แหล่งยอดวิว
              <select value={c.statsSource ?? 'auto'} disabled={busy} onChange={(e) => save({statsSource: e.target.value as AutopilotConfig['statsSource']})}>
                <option value="auto">อัตโนมัติ (ใช้ Metricool ถ้ามี ไม่นับซ้ำ)</option>
                <option value="metricool">Metricool เท่านั้น</option>
                <option value="direct">API ของแต่ละแพลตฟอร์มโดยตรง</option>
              </select>
            </label>
            {!a.metricool.server && a.active && (
              <p className="muted small">วิธีเปิด: ที่ claude.ai ไปที่ Settings → Connectors เพิ่ม Metricool แล้วล็อกอิน Claude Code บนเครื่องนี้ด้วยบัญชีเดียวกัน จากนั้นกด “ดึงยอดตอนนี้”</p>
            )}
          </Card>

          <Card title="ดูผ่านมือถือ / ออนไลน์" sub="คอมเครื่องนี้ผลิตคลิป แล้วส่งสำเนาข้อมูลไปที่เว็บออนไลน์ทุก 3 นาที เว็บออนไลน์ดูได้อย่างเดียว">
            {a.mirror ? (
              <p className="small">
                <span className="tag tag-ok">นี่คือเว็บออนไลน์</span> ข้อมูลจากเครื่อง {a.mirror.host} อัปเดต {ago(a.mirror.at)}
              </p>
            ) : a.mirrorPush?.enabled ? (
              <p className="small">
                ส่งไปที่ <a href={a.mirrorPush.url ?? '#'} target="_blank" rel="noreferrer">{a.mirrorPush.url}</a>{' '}
                {a.mirrorPush.error ? <span className="warn">ส่งไม่สำเร็จ: {a.mirrorPush.error}</span> : <span className="muted">ส่งล่าสุด {a.mirrorPush.lastOkAt ? ago(a.mirrorPush.lastOkAt) : 'กำลังเริ่ม'}</span>}
              </p>
            ) : (
              <p className="muted small">ยังไม่เปิด ใส่ STUDIO_SERVER_URL และ STUDIO_WORKER_TOKEN ในไฟล์ .env แล้วเปิดระบบใหม่ (ดู AUTOPILOT.md หัวข้อ “ดูผ่านมือถือ”)</p>
            )}
          </Card>

          <Card title="บัญชีที่เชื่อมต่อ" sub="กดเชื่อมต่อแล้วล็อกอินในหน้าต่างที่เปิดขึ้น token เก็บไว้บนเครื่องนี้เท่านั้น">
            <table className="table">
              <tbody>
                {PLATFORMS.map((p) => {
                  const k = connOf(p);
                  const ok = p === 'instagram' ? k.connected && k.instagram : k.connected;
                  return (
                    <tr key={p}>
                      <td>
                        <label className="check">
                          <input type="checkbox" checked={c.platforms[p]} onChange={(e) => save({platforms: {...c.platforms, [p]: e.target.checked}})} />
                          <PlatformDot p={p} />
                        </label>
                      </td>
                      <td className="small">
                        {ok ? <b className="ok">เชื่อมต่อแล้ว</b> : k.appReady ? <span className="muted">ยังไม่เชื่อมต่อ</span> : <span className="warn">ใส่ {k.missing.join(', ')} ใน .env ก่อน</span>}
                        {k.account && <div className="muted">{k.account}</div>}
                      </td>
                      <td className="r">
                        {p !== 'instagram' &&
                          (k.connected ? (
                            <button className="btn-link danger" onClick={() => run(() => api(`/oauth/${provider(p)}/disconnect`, {}).then(load), 'ยกเลิกการเชื่อมต่อแล้ว')}>
                              ยกเลิก
                            </button>
                          ) : (
                            <a className={`btn btn-sm ${k.appReady ? 'btn-primary' : 'disabled'}`} href={k.appReady ? `/oauth/${provider(p)}/start` : undefined} target="_blank" rel="noreferrer">
                              เชื่อมต่อ
                            </a>
                          ))}
                        {p === 'instagram' && <span className="muted small">มากับ Facebook</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>

          <Card title={`สินค้าที่ขาย (${a.products.filter((p) => p.active !== false).length})`} sub={<a href="#/products">จัดการสินค้า ใส่ลิงก์ และดูผลรีเสิร์ช →</a>}>
            {a.products.length ? (
              <ul className="facts">
                {a.products.filter((p) => p.active !== false).map((p) => (
                  <li key={p.id}>
                    <b>
                      {p.name} {p.active === false && <span className="tag">ปิดอยู่</span>}
                    </b>
                    <span>
                      TikTok Shop {p.links.tiktokShop ? '✓' : '–'} · Shopee {p.links.shopee ? '✓' : '–'} · Lazada {p.links.lazada ? '✓' : '–'}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">ยังไม่มีสินค้า ระบบจะทำแต่คลิปความรู้</p>
            )}
          </Card>

          <Card title="บันทึกการทำงาน">
            <ul className="log-list">
              {a.state.log.length ? (
                a.state.log.slice(0, 60).map((l, i) => (
                  <li key={i} className={`log-${l.level}`}>
                    <span className="muted small">{dateTime(l.at)}</span> {l.text}
                  </li>
                ))
              ) : (
                <li className="muted">ยังไม่มี</li>
              )}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}

