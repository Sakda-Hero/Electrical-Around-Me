import {useEffect, useRef, useState} from 'react';
import {api, refreshAll, type State} from '../api';
import {Card, Empty, useAction} from '../ui';
import {dateTime, ago} from '../format';
import type {Job} from '../../../server/types';

const STATUS: Record<string, string> = {queued: 'รอคิว', running: 'กำลังทำ', done: 'สำเร็จ', failed: 'ล้มเหลว', cancelled: 'ยกเลิก'};

export function Jobs({s, open}: {s: State; open?: string}) {
  const sel = open ?? s.jobs[0]?.id;
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>งานที่สั่ง</h1>
          <p>ทุกคำสั่งที่ส่งไปที่ pipeline ทำทีละงานตามคิว</p>
        </div>
      </header>
      {s.jobs.length ? (
        <div className="grid grid-jobs">
          <Card>
            <ul className="joblist">
              {s.jobs.map((j) => (
                <li key={j.id}>
                  <a href={`#/jobs/${j.id}`} className={j.id === sel ? 'on' : ''}>
                    <span className={`dot dot-${j.status}`} />
                    <span className="joblist-main">
                      <b className="ellipsis">{j.title}</b>
                      <small>
                        {STATUS[j.status]} · {ago(j.createdAt)}
                      </small>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </Card>
          {sel && <JobLog id={sel} live={s.jobs.find((j) => j.id === sel)?.status} />}
        </div>
      ) : (
        <Empty>ยังไม่มีงาน สั่งงานได้จากหน้า <a href="#/studio">ผลิตคลิป</a></Empty>
      )}
    </div>
  );
}

function JobLog({id, live}: {id: string; live?: string}) {
  const [job, setJob] = useState<Job | null>(null);
  const [busy, run] = useAction();
  const pre = useRef<HTMLPreElement>(null);
  useEffect(() => {
    let stop = false;
    const load = () => api<Job>(`/api/jobs/${id}`).then((j) => !stop && setJob(j)).catch(() => {});
    load();
    const t = setInterval(load, live === 'running' || live === 'queued' ? 1500 : 30000);
    return () => ((stop = true), clearInterval(t));
  }, [id, live]);
  useEffect(() => {
    if (pre.current) pre.current.scrollTop = pre.current.scrollHeight;
  }, [job?.log]);
  if (!job) return <Card>กำลังโหลด…</Card>;
  const active = job.status === 'running' || job.status === 'queued';
  return (
    <Card
      title={job.title}
      sub={`สั่งเมื่อ ${dateTime(job.createdAt)}${job.endedAt ? ` · จบ ${dateTime(job.endedAt)}` : ''}`}
      action={
        active && (
          <button className="btn btn-sm danger" disabled={busy} onClick={() => run(() => api(`/api/jobs/${id}/cancel`, {}).then(refreshAll), 'ยกเลิกงานแล้ว')}>
            ยกเลิกงาน
          </button>
        )
      }
    >
      <ol className="job-steps">
        {job.steps.map((st, i) => {
          const state =
            job.status === 'done' || i < job.currentStep ? 'done' : i === job.currentStep ? (job.status === 'running' ? 'running' : job.status === 'queued' ? '' : job.status) : '';
          return (
            <li key={i} className={state}>
              <span className="dot-wrap">{state === 'running' ? <span className="spinner" /> : state === 'done' ? '✓' : state === 'failed' ? '✕' : i + 1}</span>
              {st.label}
            </li>
          );
        })}
      </ol>
      {job.error && <div className="callout callout-err">{job.error}</div>}
      <pre ref={pre} className="log">
        {job.log || 'ยังไม่มี log'}
      </pre>
      {job.clipId && (
        <a href={`#/clip/${job.clipId}`} className="btn btn-sm">
          เปิดหน้าคลิป
        </a>
      )}
    </Card>
  );
}
