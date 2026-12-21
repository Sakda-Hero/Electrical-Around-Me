import {useEffect, useState} from 'react';
import {useStudio, api, refreshAll} from './api';
import {Icon, Svg, Toasts, useAction} from './ui';
import {Overview} from './pages/Overview';
import {Income} from './pages/Income';
import {Views} from './pages/Views';
import {Studio} from './pages/Studio';
import {ClipDetail} from './pages/ClipDetail';
import {Jobs} from './pages/Jobs';
import {DataImport} from './pages/DataImport';
import {SettingsPage} from './pages/Settings';
import {AutopilotPage} from './pages/Autopilot';
import {ProductsPage} from './pages/Products';

const NAV = [
  ['', 'ภาพรวม', Icon.overview],
  ['income', 'รายได้', Icon.money],
  ['views', 'ยอดวิว', Icon.views],
  ['autopilot', 'Autopilot', Icon.autopilot],
  ['products', 'สั่งคลิป & สินค้า', Icon.money],
  ['studio', 'ผลิตคลิป', Icon.studio],
  ['jobs', 'งานที่สั่ง', Icon.jobs],
  ['import', 'นำเข้าข้อมูล', Icon.import],
  ['settings', 'ตั้งค่า', Icon.settings],
] as const;

function useRoute() {
  const get = () => location.hash.replace(/^#\/?/, '');
  const [r, setR] = useState(get());
  useEffect(() => {
    const on = () => (setR(get()), window.scrollTo(0, 0));
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return r.split('/');
}

export function App() {
  const {state, error} = useStudio();
  const [page, arg] = useRoute();
  const [busy, run] = useAction();

  const running = state?.jobs.filter((j) => j.status === 'running' || j.status === 'queued').length ?? 0;
  const review = state?.clips.filter((c) => c.status === 'review').length ?? 0;

  return (
    <div className="shell">
      <aside className="side">
        <a className="brand" href="#/">
          <span className="logo">
            <svg viewBox="0 0 32 32" width="30" height="30">
              <rect width="32" height="32" rx="8" fill="#1757ac" />
              <path d="M18 4 8 18h7l-2 10 11-15h-7z" fill="#ffd34d" />
            </svg>
          </span>
          <span>
            <b>Clip Studio</b>
            <small>ไฟฟ้ารอบตัว</small>
          </span>
        </a>
        <nav>
          {NAV.map(([href, label, icon]) => (
            <a key={href} href={`#/${href}`} className={(page || '') === href || (href === 'studio' && page === 'clip') ? 'on' : ''}>
              <Svg d={icon} />
              <span>{label}</span>
              {href === 'studio' && review > 0 && <em className="badge">{review}</em>}
              {href === 'jobs' && running > 0 && <em className="badge badge-live">{running}</em>}
            </a>
          ))}
        </nav>
        <div className="side-foot">
          {state?.dryRun && <div className="tag tag-warn">โหมดทดลอง: ไม่รันคำสั่งจริง</div>}
          <span>ข้อมูลอัปเดตอัตโนมัติ</span>
        </div>
      </aside>
      <main className="main">
        {state?.hasSample && (
          <div className="banner">
            <b>กำลังแสดงข้อมูลตัวอย่าง</b>
            <span>ตัวเลขที่มีป้าย “ตัวอย่าง” ไม่ใช่ข้อมูลจริง ใช้ดูหน้าตาแดชบอร์ดก่อนช่องเปิดจริง เมื่อเริ่มนำเข้าข้อมูลจริงแล้วกดลบได้เลย</span>
            <button className="btn btn-sm" disabled={busy} onClick={() => run(() => api('/api/sample/clear', {}).then(refreshAll), 'ลบข้อมูลตัวอย่างแล้ว')}>
              ลบข้อมูลตัวอย่าง
            </button>
          </div>
        )}
        {state?.mirror && (
          <div className="banner">
            <b>เว็บออนไลน์ (ดูอย่างเดียว)</b>
            <span>ข้อมูลจากคอมเครื่อง {state.mirror.host} อัปเดตล่าสุด {new Date(state.mirror.at).toLocaleString('th-TH', {dateStyle: 'short', timeStyle: 'short'})} สั่งทำคลิปหรือแก้ไขได้ที่คอมพิวเตอร์</span>
          </div>
        )}
        {error && <div className="banner banner-err">เชื่อมต่อเซิร์ฟเวอร์ไม่ได้: {error}</div>}
        {!state ? (
          <div className="loading">กำลังโหลด…</div>
        ) : page === 'income' ? (
          <Income s={state} />
        ) : page === 'views' ? (
          <Views s={state} />
        ) : page === 'studio' ? (
          <Studio s={state} />
        ) : page === 'clip' && arg ? (
          <ClipDetail s={state} id={arg} />
        ) : page === 'jobs' ? (
          <Jobs s={state} open={arg} />
        ) : page === 'import' ? (
          <DataImport s={state} />
        ) : page === 'products' ? (
          <ProductsPage s={state} />
        ) : page === 'autopilot' ? (
          <AutopilotPage s={state} />
        ) : page === 'settings' ? (
          <SettingsPage s={state} />
        ) : (
          <Overview s={state} />
        )}
      </main>
      <Toasts />
    </div>
  );
}
