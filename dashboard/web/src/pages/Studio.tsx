import {useState} from 'react';
import {api, refreshAll, type State, type ClipView} from '../api';
import {Card, SampleTag, StatusPill, useAction, Empty, PlatformDot} from '../ui';
import {CLIP_STATUS_LABEL, type ClipStatus, type Idea} from '../../../server/types';
import {ago, clock} from '../format';

const COLS: {s: ClipStatus; hint: string}[] = [
  {s: 'idea', hint: 'Claude เสนอ เลือกเรื่องที่อยากทำ'},
  {s: 'picked', hint: 'สคริปต์พร้อม ตรวจแล้วกดผลิต'},
  {s: 'producing', hint: 'หาภาพ ทำเสียง เรนเดอร์'},
  {s: 'review', hint: 'ดูคลิป คอมเมนต์ หรืออนุมัติ'},
  {s: 'approved', hint: 'พร้อมโพสต์'},
  {s: 'published', hint: 'โพสต์แล้ว'},
];

export function Studio({s}: {s: State}) {
  const [count, setCount] = useState(10);
  const [busy, run] = useAction();
  const missing = s.keys.filter((k) => k.required && !k.set);
  const ideasJob = s.jobs.find((j) => j.kind === 'ideas' && (j.status === 'running' || j.status === 'queued'));
  const openIdeas = s.ideas.filter((i) => !i.pickedClipId);
  const scriptJobs = s.jobs.filter((j) => j.kind === 'script' && (j.status === 'running' || j.status === 'queued'));

  return (
    <div className="page page-wide">
      <header className="page-head">
        <div>
          <h1>ผลิตคลิป</h1>
          <p>ไอเดีย → สคริปต์ → ภาพและเสียง → ตรวจ → อนุมัติ → โพสต์</p>
        </div>
        <div className="head-actions">
          <label className="inline-field">
            จำนวน
            <select value={count} onChange={(e) => setCount(Number(e.target.value))}>
              {[5, 10, 15].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <button className="btn btn-primary" disabled={busy || Boolean(ideasJob)} onClick={() => run(() => api('/api/ideas/generate', {count}).then(refreshAll), 'ส่งงานให้ Claude คิดไอเดียแล้ว')}>
            {ideasJob ? 'Claude กำลังคิดไอเดีย…' : '✦ ขอไอเดียใหม่'}
          </button>
        </div>
      </header>

      {s.pipeline === 'off' && <div className="callout">เซิร์ฟเวอร์นี้ปิดการสั่งผลิตคลิปไว้ (STUDIO_PIPELINE=off)</div>}
      {s.pipeline === 'remote' && <WorkerBanner s={s} />}
      {s.pipeline === 'local' && !s.writer && !s.dryRun && (
        <div className="callout callout-warn">เครื่องนี้ไม่มีทั้ง Claude Code (คำสั่ง claude) และ ANTHROPIC_API_KEY ขั้นไอเดีย/สคริปต์/แก้ไขจะทำไม่ได้</div>
      )}
      {missing.length > 0 && !s.dryRun && s.pipeline !== 'off' && (s.pipeline === 'local' || s.worker) && (
        <div className="callout callout-warn">
          ยังไม่ได้ตั้งค่า {missing.map((k) => k.key).join(', ')} งานที่สั่งจะล้มเหลวจนกว่าจะใส่คีย์ในไฟล์ <code>.env</code> ของ repo แล้วเปิดแดชบอร์ดใหม่ · <a href="#/settings">ดูการตั้งค่า</a>
        </div>
      )}

      <div className="board">
        {COLS.map(({s: st, hint}) => {
          const clips = s.clips.filter((c) => c.status === st).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
          const n = st === 'idea' ? openIdeas.length : clips.length;
          return (
            <section key={st} className={`col col-${st}`}>
              <header>
                <StatusPill s={st} />
                <b>{n}</b>
              </header>
              <p className="col-hint">{hint}</p>
              <div className="col-body">
                {st === 'idea' && (
                  <>
                    {ideasJob && <div className="kcard kcard-live">Claude กำลังคิดไอเดีย…</div>}
                    {openIdeas.map((i) => (
                      <IdeaCard key={i.key} idea={i} />
                    ))}
                    {!openIdeas.length && !ideasJob && <Empty>กด “ขอไอเดียใหม่”</Empty>}
                  </>
                )}
                {st === 'picked' &&
                  scriptJobs.map((j) => (
                    <a key={j.id} href={`#/jobs/${j.id}`} className="kcard kcard-live">
                      Claude กำลังเขียนสคริปต์…
                      <small>{j.title}</small>
                    </a>
                  ))}
                {st !== 'idea' && (st === 'published' ? clips.slice(0, 6) : clips).map((c) => <ClipCard key={c.id} c={c} />)}
                {st === 'published' && clips.length > 6 && (
                  <a className="more" href="#/views">
                    + อีก {clips.length - 6} คลิป (ดูในหน้ายอดวิว)
                  </a>
                )}
                {st !== 'idea' && !clips.length && !(st === 'picked' && scriptJobs.length) && <Empty>–</Empty>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function WorkerBanner({s}: {s: State}) {
  const w = s.worker;
  if (w?.online)
    return (
      <div className="callout callout-ok">
        <span className="dot dot-done" /> เชื่อมกับเครื่อง <b>{w.host}</b> แล้ว งานที่สั่งจะไปทำบนเครื่องนั้น ({w.writer === 'claude-code' ? 'เขียนไอเดีย/สคริปต์ด้วย Claude Code' : w.writer === 'api' ? 'เขียนด้วย Claude API' : 'ไม่พบ Claude Code บนเครื่อง'})
      </div>
    );
  return (
    <div className="callout callout-warn">
      <span className="dot dot-failed" /> เครื่องของคุณยังไม่ได้เชื่อมต่อ{w ? ` (เห็นล่าสุด ${ago(w.lastSeen)})` : ''} สั่งงานได้ แต่งานจะรอคิวจนกว่าจะเปิด worker บนเครื่อง · <a href="#/settings">วิธีเชื่อมต่อ</a>
    </div>
  );
}

function IdeaCard({idea}: {idea: Idea}) {
  const [open, setOpen] = useState(false);
  const [busy, run] = useAction();
  return (
    <div className="kcard">
      <div className="kcard-title">
        {idea.title} {idea.sample && <SampleTag />}
      </div>
      <div className="kcard-meta">
        <span>{idea.style}</span>
        <span>{idea.pillar}</span>
      </div>
      {open && !idea.sample && (
        <div className="kcard-more">
          <p>
            <b>Hook:</b> {idea.hook}
          </p>
          <ol>
            {idea.outline.map((o, i) => (
              <li key={i}>{o}</li>
            ))}
          </ol>
          <p>
            <b>ต้องถ่ายเอง:</b> {idea.realFootage}
          </p>
          {idea.whyNow && <p className="muted">{idea.whyNow}</p>}
        </div>
      )}
      <div className="kcard-actions">
        {!idea.sample && (
          <button className="btn-link" onClick={() => setOpen(!open)}>
            {open ? 'ซ่อน' : 'รายละเอียด'}
          </button>
        )}
        <button className="btn btn-sm btn-primary" disabled={busy || idea.sample} title={idea.sample ? 'ไอเดียตัวอย่าง' : ''} onClick={() => run(() => api('/api/ideas/pick', {key: idea.key}).then(refreshAll), 'ส่งให้ Claude เขียนสคริปต์แล้ว')}>
          เลือกทำ
        </button>
      </div>
    </div>
  );
}

function ClipCard({c}: {c: ClipView}) {
  const [busy, run] = useAction();
  const openComments = c.comments.filter((x) => !x.sentAt).length;
  return (
    <div className={`kcard ${c.status === 'producing' ? 'kcard-live' : ''}`}>
      <a className="kcard-title" href={`#/clip/${c.id}`}>
        {c.title} {c.sample && <SampleTag />}
      </a>
      <div className="kcard-meta">
        {c.style && <span>{c.style}</span>}
        {c.duration ? <span>~{clock(c.duration)}</span> : null}
        {c.missingFootage.some((m) => m.real) && <span className="warn">ต้องถ่ายเอง {c.missingFootage.filter((m) => m.real).length}</span>}
        {openComments > 0 && <span className="warn">คอมเมนต์ใหม่ {openComments}</span>}
      </div>
      {c.status === 'producing' && c.activeJob && (
        <a className="kcard-job" href={`#/jobs/${c.activeJob.id}`}>
          <span className="spinner" /> {c.activeJob.status === 'queued' ? 'รอคิว' : c.activeJob.step}
        </a>
      )}
      {c.status === 'published' && (
        <div className="kcard-meta">
          {c.publications.map((p) => (
            <PlatformDot key={p.platform} p={p.platform} />
          ))}
        </div>
      )}
      <div className="kcard-actions">
        <span className="muted small">{ago(c.updatedAt)}</span>
        {c.status === 'picked' && !c.sample && (
          <button className="btn btn-sm btn-primary" disabled={busy} onClick={() => run(() => api(`/api/clips/${c.id}/produce`, {}).then(refreshAll), 'เริ่มผลิตคลิปแล้ว')}>
            ผลิตคลิป
          </button>
        )}
        {(c.status === 'review' || c.status === 'approved') && (
          <a className="btn btn-sm" href={`#/clip/${c.id}`}>
            {c.status === 'review' ? 'เปิดตรวจ' : 'บันทึกการโพสต์'}
          </a>
        )}
      </div>
    </div>
  );
}

export {CLIP_STATUS_LABEL};
