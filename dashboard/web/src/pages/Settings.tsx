import {api, refreshAll, type State} from '../api';
import {Card, useAction} from '../ui';
import {ago} from '../format';

export function SettingsPage({s}: {s: State}) {
  const [busy, run] = useAction();
  const save = (patch: object) => run(() => api('/api/settings', patch, 'PUT').then(refreshAll), 'บันทึกแล้ว');
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>ตั้งค่า</h1>
          <p>คีย์ของ pipeline, เสียงพากย์, การเชื่อมต่อแพลตฟอร์ม และข้อมูลตัวอย่าง</p>
        </div>
      </header>
      {s.pipeline === 'remote' && <WorkerCard s={s} />}
      <div className="grid grid-2">
        <Card title="คีย์ API ของ pipeline" sub={s.pipeline === 'remote' ? 'คีย์บนเครื่องที่รัน worker (ไฟล์ .env ที่ root ของ repo) หน้านี้แสดงแค่ว่ามีหรือไม่มี' : 'ใส่ในไฟล์ .env ที่ root ของ repo (ไม่ถูก commit) แล้วรีสตาร์ตแดชบอร์ด หน้านี้แสดงแค่ว่ามีหรือไม่มี'}>
          <ul className="keys">
            {s.keys.map((k) => (
              <li key={k.key}>
                <span className={`dot ${k.set ? 'dot-done' : k.required ? 'dot-failed' : 'dot-idle'}`} />
                <span>
                  <code>{k.key}</code>
                  <small>{k.label}</small>
                </span>
                <b className={k.set ? 'ok' : k.required ? 'bad' : 'muted'}>{k.set ? 'ตั้งแล้ว' : k.required ? 'ยังไม่ตั้ง (จำเป็น)' : 'ไม่ได้ตั้ง'}</b>
              </li>
            ))}
          </ul>
        </Card>
        <div className="stack">
          <Card title="เสียงพากย์" sub="เลือก engine ที่ใช้ตอนผลิตคลิป">
            <select value={s.settings.ttsEngine} disabled={busy} onChange={(e) => save({ttsEngine: e.target.value})}>
              <option value="">อัตโนมัติ (Gemini → Azure → Edge ตามคีย์ที่มี)</option>
              <option value="gemini">Gemini TTS</option>
              <option value="botnoi">Botnoi Voice</option>
              <option value="edge">Edge (ฟรี ไม่เป็นทางการ)</option>
              <option value="azure">Azure Speech</option>
              <option value="chirp">Google Chirp 3 HD</option>
            </select>
          </Card>
          {s.hasSample && <Card title="ข้อมูลตัวอย่าง" sub="ตัวเลขสมมติไว้ดูหน้าตาแดชบอร์ด ทุกรายการมีป้าย “ตัวอย่าง”">
            <div className="row">
              <button className="btn" disabled={busy} onClick={() => run(() => api('/api/sample/load', {}).then(refreshAll), 'โหลดข้อมูลตัวอย่างแล้ว')}>
                โหลดข้อมูลตัวอย่างใหม่
              </button>
              <button className="btn danger" disabled={busy || !s.hasSample} onClick={() => run(() => api('/api/sample/clear', {}).then(refreshAll), 'ลบข้อมูลตัวอย่างแล้ว')}>
                ลบข้อมูลตัวอย่าง
              </button>
            </div>
          </Card>}
        </div>
      </div>
      <Card title="ดึงข้อมูลอัตโนมัติ" sub="เว็บดึงเองทุก 6 ชั่วโมงตอนที่เปิดอยู่ ใส่คีย์ใน Environment ของ Render (ไม่ต้องส่งคีย์ในแชท)">
        <ul className="keys">
          {s.pulls.map((p) => (
            <li key={p.id}>
              <span className={`dot ${!p.configured ? 'dot-idle' : p.ok === false ? 'dot-failed' : 'dot-done'}`} />
              <span>
                {p.label}
                <small>
                  {!p.configured ? `ยังไม่เชื่อมต่อ · ต้องมี ${p.needs}` : p.lastRun ? `${p.ok ? '' : 'ดึงไม่สำเร็จ: '}${p.message} · ${ago(p.lastRun)}` : 'มีคีย์แล้ว รอดึงครั้งแรก'}
                </small>
              </span>
              {p.configured && (
                <button className="btn btn-sm" disabled={busy} onClick={() => run(() => api(`/api/pull/${p.id}`, {}).then(refreshAll), 'ดึงข้อมูลแล้ว')}>
                  ดึงตอนนี้
                </button>
              )}
            </li>
          ))}
        </ul>
      </Card>
      <Card title="การเชื่อมต่อ API ของแพลตฟอร์ม (ภายหลัง)" sub="ตอนนี้ใช้การนำเข้า CSV / กรอกเอง เมื่อช่องเปิดและได้รับอนุมัติ API แล้ว จะดึงข้อมูลอัตโนมัติผ่าน adapter เดียวกัน">
        <table className="table">
          <thead>
            <tr>
              <th>บริการ</th>
              <th>สิ่งที่ต้องมี</th>
              <th>สถานะ</th>
            </tr>
          </thead>
          <tbody>
            {s.connectors.map((c) => (
              <tr key={c.id}>
                <td className="strong">{c.label}</td>
                <td>{c.needs}</td>
                <td className="nowrap">{c.configured ? <span className="tag tag-ok">มีโทเคนแล้ว</span> : <span className="tag">ยังไม่เชื่อมต่อ</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function WorkerCard({s}: {s: State}) {
  const w = s.worker;
  const url = location.origin;
  return (
    <Card
      title="เชื่อมกับเครื่องของคุณ (worker)"
      sub="เว็บนี้เก็บคิวงานไว้ worker บนเครื่องของคุณจะดึงงานไปทำด้วย Claude Code และ pipeline ในเครื่อง แล้วส่งผลกับวิดีโอกลับมา"
      action={
        w?.online ? <span className="tag tag-ok">ออนไลน์ · {w.host}</span> : <span className="tag tag-warn">{w ? `ออฟไลน์ (เห็นล่าสุด ${ago(w.lastSeen)})` : 'ยังไม่เคยเชื่อมต่อ'}</span>
      }
    >
      <ol className="steps-howto">
        <li>
          ติดตั้งและล็อกอิน Claude Code บนเครื่องครั้งเดียว (<code>claude</code> ต้องใช้งานได้ใน terminal)
        </li>
        <li>
          ในโฟลเดอร์ repo: <code>git pull</code> แล้ว <code>npm install</code> และ <code>cd dashboard &amp;&amp; npm install</code>
        </li>
        <li>
          เพิ่มในไฟล์ <code>.env</code> ที่ root ของ repo:
          <pre className="log">{`STUDIO_SERVER_URL=${url}\nSTUDIO_WORKER_TOKEN=<ค่า STUDIO_WORKER_TOKEN ในหน้า Environment ของ Render>\nPIXABAY_API_KEY=...\nGEMINI_API_KEY=...   (หรือ BOTNOI_API_KEY)`}</pre>
        </li>
        <li>
          รัน <code>cd dashboard &amp;&amp; npm run worker</code> แล้วเปิด terminal ทิ้งไว้ระหว่างที่อยากให้สั่งงานจากเว็บได้
        </li>
      </ol>
      <p className="note">
        worker สำรองข้อมูลของเว็บไว้ที่ <code>dashboard/data/remote-backup.json</code> บนเครื่อง ถ้า Render ล้างข้อมูลตอนเครื่องหลับ worker จะกู้กลับให้อัตโนมัติ
        {w && <> · เขียนสคริปต์ด้วย: {w.writer === 'claude-code' ? 'Claude Code' : w.writer === 'api' ? 'Claude API' : 'ไม่พบ'}</>}
      </p>
    </Card>
  );
}
