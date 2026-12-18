import {useEffect, useRef, useState} from 'react';
import {api, refreshAll, type State, type ClipView} from '../api';
import {Card, SampleTag, StatusPill, useAction, Empty, PlatformDot, toast, Segmented} from '../ui';
import {CLIP_STATUSES, CLIP_STATUS_LABEL, PLATFORMS, PLATFORM_LABEL, type Platform, type Captions} from '../../../server/types';
import {clock, compact, dateLabel, dateTime, int, baht, PLATFORM_ORDER, today} from '../format';
import {clipViews, clipIncome, sum} from '../stats';

export function ClipDetail({s, id}: {s: State; id: string}) {
  const summary = s.clips.find((c) => c.id === id);
  const [clip, setClip] = useState<ClipView | null>(null);
  const [busy, run] = useAction();
  const video = useRef<HTMLVideoElement>(null);
  const [text, setText] = useState('');
  const [useTime, setUseTime] = useState(true);
  const [pub, setPub] = useState<{platform: Platform; url: string; date: string}>({platform: 'tiktok', url: '', date: today()});

  const key = summary ? `${summary.updatedAt}|${summary.status}|${summary.video?.url}` : '';
  useEffect(() => {
    if (summary) api<ClipView>(`/api/clips/${id}`).then(setClip).catch(() => setClip(null));
  }, [id, key]);

  if (!summary) return <div className="page"><Empty>ไม่พบคลิปนี้ <a href="#/studio">กลับไปหน้าผลิตคลิป</a></Empty></div>;
  const c = clip ?? summary;
  const act = (path: string, body: unknown, ok: string, method?: string) =>
    run(() => api<ClipView>(path, body, method).then((x) => (x && 'id' in x && 'title' in x && setClip(x), refreshAll())), ok);

  const addComment = () => {
    const t = useTime && video.current ? Math.round(video.current.currentTime * 10) / 10 : null;
    act(`/api/clips/${id}/comments`, {t, text}, 'บันทึกคอมเมนต์แล้ว').then((ok) => ok && setText(''));
  };
  const open = c.comments.filter((x) => !x.sentAt);
  const per = clipViews(s.views, id);
  const totalViews = sum(Object.values(per), (v) => v);
  const income = clipIncome(s.income, id);
  const stepIdx = CLIP_STATUSES.indexOf(c.status);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <a href="#/studio" className="back">
            ← ผลิตคลิป
          </a>
          <h1>
            {c.title} {c.sample && <SampleTag />}
          </h1>
          <p>
            <StatusPill s={c.status} /> {c.style && <span className="muted">· {c.style}</span>} {c.duration ? <span className="muted">· ประมาณ {clock(c.duration)} นาที</span> : null}
          </p>
        </div>
        <div className="head-actions">
          {c.status === 'picked' && !c.sample && (
            <button className="btn btn-primary" disabled={busy} onClick={() => act(`/api/clips/${id}/produce`, {}, 'เริ่มผลิตคลิปแล้ว')}>
              ผลิตคลิป (ภาพ + เสียง + เรนเดอร์)
            </button>
          )}
          {c.status === 'review' && (
            <>
              <button className="btn" disabled={busy || !open.length || c.sample} onClick={() => act(`/api/clips/${id}/revise`, {}, 'ส่งให้ Claude แก้ตามคอมเมนต์แล้ว')} title={open.length ? '' : 'เพิ่มคอมเมนต์ก่อน'}>
                ส่งแก้ตามคอมเมนต์ ({open.length})
              </button>
              <button className="btn btn-primary" disabled={busy} onClick={() => act(`/api/clips/${id}/status`, {status: 'approved'}, 'อนุมัติแล้ว จะโพสต์ตามเวลาที่ตั้งไว้')}>
                ✓ อนุมัติ (โพสต์ตามเวลา)
              </button>
            </>
          )}
          {c.status === 'approved' && (
            <button className="btn" disabled={busy} onClick={() => act(`/api/clips/${id}/status`, {status: 'review'}, 'ย้ายกลับไปรอตรวจ')}>
              ยกเลิกอนุมัติ
            </button>
          )}
          {(c.status === 'review' || c.status === 'approved') && c.video && !c.sample && (
            <button className="btn btn-primary" disabled={busy} onClick={() => act(`/api/clips/${id}/publish`, {}, 'อนุมัติแล้ว กำลังโพสต์ทุกแพลตฟอร์ม')}>
              🚀 โพสต์เลย
            </button>
          )}
        </div>
      </header>

      <ol className="stepper">
        {CLIP_STATUSES.map((st, i) => (
          <li key={st} className={i < stepIdx ? 'done' : i === stepIdx ? 'now' : ''}>
            <span>{i < stepIdx ? '✓' : i + 1}</span>
            {CLIP_STATUS_LABEL[st]}
          </li>
        ))}
      </ol>

      <div className="grid grid-clip">
        <div className="stack">
          <Card className="video-card">
            {c.video ? (
              <video ref={video} src={c.video.url} controls playsInline preload="metadata" />
            ) : (
              <div className="video-empty">
                {c.status === 'producing' ? (
                  <>
                    <span className="spinner" /> กำลังผลิต: {c.activeJob?.step ?? 'รอคิว'}
                  </>
                ) : c.sample ? (
                  'คลิปตัวอย่าง ไม่มีไฟล์วิดีโอ'
                ) : (
                  'ยังไม่ได้เรนเดอร์ กด “ผลิตคลิป”'
                )}
              </div>
            )}
            {c.video && (
              <div className="video-meta">
                <span>เรนเดอร์ {dateTime(c.video.renderedAt)}</span>
                <a href={c.video.url} download={`${id}.mp4`}>
                  ดาวน์โหลด MP4
                </a>
              </div>
            )}
          </Card>
          {c.activeJob && (
            <a className="callout" href={`#/jobs/${c.activeJob.id}`}>
              <span className="spinner" /> กำลังทำงาน: {c.activeJob.step ?? 'รอคิว'} · ดู log →
            </a>
          )}
        </div>

        <div className="stack">
          <Card title="คอมเมนต์สำหรับแก้ไข" sub="Claude จะแก้เฉพาะจุดที่คอมเมนต์ แล้วทำเสียงและเรนเดอร์ใหม่ให้">
            <div className="comment-form">
              <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="เช่น ตัวเลขค่าไฟต่อหน่วยใช้งวดล่าสุด, ฉากนี้ยาวไป ตัดให้สั้นลง" rows={3} />
              <div className="row">
                <label className="check">
                  <input type="checkbox" checked={useTime} onChange={(e) => setUseTime(e.target.checked)} disabled={!c.video} />
                  ผูกกับเวลาที่หยุดวิดีโอไว้
                </label>
                <button className="btn btn-primary btn-sm" disabled={busy || !text.trim()} onClick={addComment}>
                  เพิ่มคอมเมนต์
                </button>
              </div>
            </div>
            {c.comments.length ? (
              <ul className="comments">
                {[...c.comments].sort((a, b) => Number(!!a.sentAt) - Number(!!b.sentAt) || (a.t ?? -1) - (b.t ?? -1)).map((x) => (
                  <li key={x.id} className={x.sentAt ? 'sent' : ''}>
                    <button
                      className="time"
                      disabled={x.t === null || !c.video}
                      onClick={() => {
                        if (video.current && x.t !== null) {
                          video.current.currentTime = x.t;
                          video.current.pause();
                        }
                      }}
                    >
                      {x.t === null ? 'ทั้งคลิป' : clock(x.t)}
                    </button>
                    <span className="ctext">{x.text}</span>
                    {x.sentAt ? (
                      <span className="tag">ส่งแก้แล้ว</span>
                    ) : (
                      <button className="btn-link danger" onClick={() => act(`/api/clips/${id}/comments/${x.id}`, undefined, 'ลบคอมเมนต์แล้ว', 'DELETE')}>
                        ลบ
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted small">ยังไม่มีคอมเมนต์</p>
            )}
          </Card>

          {c.video && !c.sample && <QaCard c={c} busy={busy} onRun={() => act(`/api/clips/${id}/qa`, {}, 'ตรวจคลิปใหม่แล้ว')} />}

          {c.publish && Object.keys(c.publish).length > 0 && (
            <Card title="สถานะการโพสต์อัตโนมัติ">
              <ul className="qa-list">
                {PLATFORMS.filter((p) => c.publish?.[p]).map((p) => {
                  const st = c.publish![p]!;
                  const icon = st.status === 'done' ? '✓' : st.status === 'draft' ? '✎' : st.status === 'failed' ? '✕' : st.status === 'skipped' ? '–' : '…';
                  const cls = st.status === 'done' || st.status === 'draft' ? 'qa-ok' : st.status === 'failed' ? 'qa-fail' : 'qa-warn';
                  const label = {done: 'โพสต์แล้ว', draft: 'ส่งเป็นฉบับร่างแล้ว', failed: 'ไม่สำเร็จ', skipped: 'ข้าม', uploading: 'กำลังอัปโหลด', pending: 'รอ'}[st.status];
                  return (
                    <li key={p}>
                      <b className={cls}>{icon}</b>
                      <span>
                        {PLATFORM_LABEL[p]}: {label} <small>{st.error}</small>
                      </span>
                    </li>
                  );
                })}
              </ul>
              {Object.values(c.publish).some((x) => x?.status === 'failed') && (
                <button className="btn btn-sm" disabled={busy} onClick={() => act(`/api/clips/${id}/publish`, {}, 'ลองโพสต์ใหม่')}>
                  ลองโพสต์ที่ไม่สำเร็จอีกครั้ง
                </button>
              )}
            </Card>
          )}

          {c.hasScript && !c.sample && <CaptionsCard id={id} busy={busy} run={run} />}

          {(c.status === 'approved' || c.status === 'published') && (
            <Card title="โพสต์แล้วที่ไหนบ้าง" sub="ระบบใส่ลิงก์ให้เองเมื่อโพสต์อัตโนมัติ ถ้าโพสต์เองให้ใส่ลิงก์ไว้ เพื่อจับคู่ยอดวิว">
              {c.publications.length > 0 && (
                <ul className="pubs">
                  {c.publications.map((p) => (
                    <li key={p.platform}>
                      <PlatformDot p={p.platform} />
                      <a href={p.url} target="_blank" rel="noreferrer" className="ellipsis">
                        {p.url}
                      </a>
                      <span className="muted small">{dateLabel(p.publishedAt)}</span>
                      {!c.sample && (
                        <button className="btn-link danger" onClick={() => act(`/api/clips/${id}/publications/${p.platform}`, undefined, 'ลบแล้ว', 'DELETE')}>
                          ลบ
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {!c.sample && (
                <div className="pub-form">
                  <select value={pub.platform} onChange={(e) => setPub({...pub, platform: e.target.value as Platform})}>
                    {PLATFORMS.map((p) => (
                      <option key={p} value={p}>
                        {PLATFORM_LABEL[p]}
                      </option>
                    ))}
                  </select>
                  <input placeholder="https://..." value={pub.url} onChange={(e) => setPub({...pub, url: e.target.value})} />
                  <input type="date" value={pub.date} onChange={(e) => setPub({...pub, date: e.target.value})} />
                  <button className="btn btn-sm btn-primary" disabled={busy} onClick={() => act(`/api/clips/${id}/publications`, {platform: pub.platform, url: pub.url, publishedAt: pub.date}, 'บันทึกการโพสต์แล้ว').then((ok) => ok && setPub({...pub, url: ''}))}>
                    บันทึก
                  </button>
                </div>
              )}
            </Card>
          )}

          {totalViews > 0 && (
            <Card title="ผลงานของคลิปนี้">
              <div className="mini-stats">
                <div>
                  <small>ยอดวิวรวม</small>
                  <b>{compact(totalViews)}</b>
                </div>
                <div>
                  <small>รายได้ที่ผูกกับคลิป</small>
                  <b>{income ? baht(income) : '–'}</b>
                </div>
              </div>
              <table className="table num-table compact">
                <tbody>
                  {PLATFORM_ORDER.filter((p) => per[p]).map((p) => (
                    <tr key={p}>
                      <td>
                        <PlatformDot p={p} />
                      </td>
                      <td className="r">{int(per[p])} วิว</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}

          {c.caption !== undefined && c.sample && (
            <Card
              title="แคปชันสำหรับโพสต์"
              action={
                <button className="btn btn-sm" onClick={() => navigator.clipboard.writeText(`${c.caption}\n\n${(c.hashtags ?? []).join(' ')}`).then(() => toast('คัดลอกแล้ว'))}>
                  คัดลอก
                </button>
              }
            >
              <p>{c.caption}</p>
              <p className="muted">{c.hashtags?.join(' ')}</p>
            </Card>
          )}
        </div>
      </div>

      {c.scenes && (
        <div className="grid grid-2">
          <Card title="สคริปต์" sub={`${c.scenes.length} ฉาก`}>
            <ol className="scenes">
              {c.scenes.map((sc, i) => (
                <li key={i}>
                  <span className="scene-type">{sc.type}</span>
                  <div>
                    <p>{sc.narration}</p>
                    {sc.type === 'media' && !sc.src && (
                      <p className={sc.real ? 'warn small' : 'muted small'}>
                        {sc.real ? '📷 ต้องถ่ายเอง: ' : 'ยังไม่มีภาพ: '}
                        {sc.need}
                      </p>
                    )}
                  </div>
                  {sc.duration ? <span className="muted small">{sc.duration.toFixed(1)} วิ</span> : null}
                </li>
              ))}
            </ol>
          </Card>
          <Card title="ตรวจข้อเท็จจริง" sub="ทุกตัวเลขในคลิปและที่มา ตรวจก่อนอนุมัติ">
            {c.factChecks?.length ? (
              <ul className="facts">
                {c.factChecks.map((f, i) => (
                  <li key={i}>
                    <b>{f.claim}</b>
                    <span>{f.source}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">ไม่มีรายการ</p>
            )}
            {c.safetyNote && <p className="callout callout-warn">คลิปนี้แสดงคำเตือน “งานไฟฟ้าควรให้ช่างผู้ชำนาญทำ”</p>}
          </Card>
        </div>
      )}
    </div>
  );
}

function QaCard({c, busy, onRun}: {c: ClipView; busy: boolean; onRun: () => void}) {
  const qa = c.qa;
  const order = {fail: 0, warn: 1, ok: 2} as const;
  return (
    <Card
      title="ตรวจคลิปอัตโนมัติ"
      sub={qa ? `${qa.pass ? 'ผ่าน' : 'ไม่ผ่าน'} · ${dateTime(qa.at)}` : 'ยังไม่ได้ตรวจ'}
      action={
        <button className="btn btn-sm" disabled={busy} onClick={onRun}>
          ตรวจอีกครั้ง
        </button>
      }
    >
      {qa ? (
        <ul className="qa-list">
          {[...qa.items].sort((a, b) => order[a.level] - order[b.level]).map((i, n) => (
            <li key={n}>
              <b className={`qa-${i.level}`}>{i.level === 'ok' ? '✓' : i.level === 'warn' ? '!' : '✕'}</b>
              <span>
                {i.label}
                {i.detail && <small>{i.detail}</small>}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted small">กด “ตรวจอีกครั้ง” เพื่อเช็กขนาดภาพ ความยาว ความดังเสียง ช่วงเงียบ ภาพดำ และแคปชัน</p>
      )}
    </Card>
  );
}

interface CapData {
  captions: Captions | null;
  final: Record<Platform, {title?: string; text: string}>;
}

function CaptionsCard({id, busy, run}: {id: string; busy: boolean; run: ReturnType<typeof useAction>[1]}) {
  const [d, setD] = useState<CapData | null>(null);
  const [edit, setEdit] = useState<Captions | null>(null);
  const [tab, setTab] = useState<Platform>('tiktok');
  const load = () => api<CapData>(`/api/clips/${id}/captions`).then(setD);
  useEffect(() => {
    load();
  }, [id]);
  if (!d) return null;
  const f = d.final[tab];
  return (
    <Card
      title="แคปชันแต่ละแพลตฟอร์ม"
      sub={d.captions ? 'ลิงก์สินค้าและเครดิตภาพระบบใส่ให้เอง' : 'ยังไม่มีแคปชันที่ Claude เขียน ตอนนี้ใช้แคปชันจากสคริปต์'}
      action={
        <div className="row">
          {!edit && d.captions && (
            <button className="btn btn-sm" onClick={() => setEdit(structuredClone(d.captions!))}>
              แก้ไข
            </button>
          )}
          <button className="btn btn-sm" disabled={busy} onClick={() => run(() => api(`/api/clips/${id}/captions/generate`, {}).then(refreshAll), 'ให้ Claude เขียนแคปชันใหม่แล้ว')}>
            เขียนใหม่
          </button>
        </div>
      }
    >
      {edit ? (
        <div className="cap-edit">
          <label>
            ชื่อคลิป YouTube ({edit.youtube.title.length}/100)
            <input value={edit.youtube.title} onChange={(e) => setEdit({...edit, youtube: {...edit.youtube, title: e.target.value}})} />
          </label>
          <label>
            คำอธิบาย YouTube
            <textarea rows={3} value={edit.youtube.description} onChange={(e) => setEdit({...edit, youtube: {...edit.youtube, description: e.target.value}})} />
          </label>
          {(['tiktok', 'facebook', 'instagram'] as const).map((p) => (
            <label key={p}>
              {PLATFORM_LABEL[p]}
              <textarea rows={3} value={edit[p]} onChange={(e) => setEdit({...edit, [p]: e.target.value})} />
            </label>
          ))}
          <label>
            แฮชแท็ก (เว้นวรรคคั่น)
            <input value={(edit.hashtags ?? []).join(' ')} onChange={(e) => setEdit({...edit, hashtags: e.target.value.split(/\s+/).filter(Boolean)})} />
          </label>
          <div className="row">
            <button className="btn btn-sm" onClick={() => setEdit(null)}>
              ยกเลิก
            </button>
            <button className="btn btn-sm btn-primary" disabled={busy} onClick={() => run(() => api<CapData>(`/api/clips/${id}/captions`, edit, 'PUT').then((x) => (setD(x), setEdit(null))), 'บันทึกแคปชันแล้ว')}>
              บันทึก
            </button>
          </div>
        </div>
      ) : (
        <>
          <Segmented value={tab} options={PLATFORMS.map((p) => [p, PLATFORM_LABEL[p]] as [Platform, string])} onChange={setTab} />
          {f.title && <p><b>{f.title}</b></p>}
          <p className="pre">{f.text}</p>
          <button className="btn btn-sm" onClick={() => navigator.clipboard.writeText(f.title ? `${f.title}\n\n${f.text}` : f.text).then(() => toast('คัดลอกแล้ว'))}>
            คัดลอก
          </button>
        </>
      )}
    </Card>
  );
}
