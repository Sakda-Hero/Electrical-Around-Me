import {api, refreshAll, type State} from '../api';
import {Card, useAction} from '../ui';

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
      <div className="grid grid-2">
        <Card title="คีย์ API ของ pipeline" sub="ใส่ในไฟล์ .env ที่ root ของ repo (ไม่ถูก commit) แล้วรีสตาร์ตแดชบอร์ด หน้านี้แสดงแค่ว่ามีหรือไม่มี">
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
          <Card title="ข้อมูลตัวอย่าง" sub="ตัวเลขสมมติไว้ดูหน้าตาแดชบอร์ด ทุกรายการมีป้าย “ตัวอย่าง”">
            <div className="row">
              <button className="btn" disabled={busy} onClick={() => run(() => api('/api/sample/load', {}).then(refreshAll), 'โหลดข้อมูลตัวอย่างแล้ว')}>
                โหลดข้อมูลตัวอย่างใหม่
              </button>
              <button className="btn danger" disabled={busy || !s.hasSample} onClick={() => run(() => api('/api/sample/clear', {}).then(refreshAll), 'ลบข้อมูลตัวอย่างแล้ว')}>
                ลบข้อมูลตัวอย่าง
              </button>
            </div>
          </Card>
        </div>
      </div>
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
