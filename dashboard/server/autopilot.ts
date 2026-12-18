// Autopilot: runs inside the dashboard on the owner's computer and moves clips along by itself.
//
//   ideas (knowledge + selling mix) -> pick the day's topic -> script -> pictures + voice + render + captions
//   -> automatic QA -> [owner approves in the dashboard] -> post at the next time slot -> pull views and money
//
// The owner's approval stays in the loop unless autoPublish is switched on. Every 2 minutes it looks at what is
// due; anything missed while the computer was off is caught up the next time it starts (same day for posts).
import {getDb, save, nowIso, PIPELINE} from './store';
import {listIdeas} from './repo';
import {createJob, onJobDone, activeJobFor} from './jobs';
import {pickWriter} from './pipeline';
import {runQa} from './qa';
import {publishClip, publishing} from './publish';
import {syncStats, localDate} from './sync';
import {activeProducts} from './products';
import {logAutopilot} from './autopilot-log';
import type {Job} from './types';

const TICK_MS = 2 * 60_000;
let timer: NodeJS.Timeout | null = null;
let ticking = false;
let syncing = false;

const busyJobs = () => getDb().jobs.filter((j) => j.status === 'queued' || j.status === 'running');

export function startAutopilot() {
  if (PIPELINE !== 'local' || process.env.STUDIO_AUTOPILOT === '0') return;
  onJobDone(afterJob);
  logAutopilot('info', `เปิดระบบ autopilot${getDb().autopilot.enabled ? '' : ' (ปิดอยู่ เปิดได้ในหน้า Autopilot)'}`);
  setTimeout(() => void tick(), 15_000);
  timer = setInterval(() => void tick(), TICK_MS);
}

export const stopAutopilot = () => timer && clearInterval(timer);

// Next posting slot after now, for the UI.
export function nextSlot(now = new Date()) {
  const times = [...getDb().autopilot.postTimes].sort();
  for (let d = 0; d < 2; d++)
    for (const t of times) {
      const [h, m] = t.split(':').map(Number);
      const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, h, m);
      if (at > now) return at.toISOString();
    }
  return undefined;
}

// Slots of today that have passed and were not used yet (oldest first).
function dueSlots(now = new Date()) {
  const st = getDb().autopilotState;
  const today = localDate(now);
  return [...getDb().autopilot.postTimes]
    .sort()
    .filter((t) => {
      const [h, m] = t.split(':').map(Number);
      return new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m) <= now && !st.doneSlots.includes(`${today} ${t}`);
    })
    .map((t) => `${today} ${t}`);
}

export async function tick(force = false) {
  if (ticking) return;
  ticking = true;
  const db = getDb();
  const cfg = db.autopilot;
  const st = db.autopilotState;
  try {
    st.lastTickAt = nowIso();
    if (!cfg.enabled && !force) {
      await postDue(true); // "post now" presses still go out
      return;
    }

    // 1. views and money
    const syncDue = !st.lastSyncAt || Date.now() - Date.parse(st.lastSyncAt) > cfg.syncEveryHours * 3600_000;
    if ((syncDue || force) && !syncing) {
      syncing = true;
      syncStats()
        .catch((e) => logAutopilot('error', `ดึงยอดไม่สำเร็จ: ${(e as Error).message}`))
        .finally(() => (syncing = false));
    }

    // 2. publish what is approved and due
    await postDue(false);

    // 3. keep the idea list stocked, 4. start today's clips
    if (!pickWriter()) {
      warnOnce('writer', 'ไม่พบ Claude Code (คำสั่ง claude) หรือ ANTHROPIC_API_KEY บนเครื่องนี้ ระบบจึงคิดไอเดีย/เขียนสคริปต์ไม่ได้');
      return;
    }
    if (busyJobs().length) return; // one pipeline job at a time; come back next tick
    const fresh = listIdeas().filter((i) => !i.pickedClipId && !i.sample);
    if (fresh.length < cfg.minIdeas) {
      const last = st.lastIdeasAt ? Date.parse(st.lastIdeasAt) : 0;
      if (Date.now() - last > 6 * 3600_000) {
        st.lastIdeasAt = nowIso();
        createJob('ideas', {count: 10, sellRatio: activeProducts().length ? cfg.sellRatio : 0, auto: true});
        logAutopilot('info', `ไอเดียที่ยังไม่ได้ใช้เหลือ ${fresh.length} ขอไอเดียใหม่ 10 เรื่อง`);
        return;
      }
    }
    const today = localDate();
    const pickedToday = st.picks.filter((p) => p.date === today).length;
    if (pickedToday < cfg.clipsPerDay && fresh.length) {
      // keep the selling share near sellRatio over the last 10 clips
      const recent = st.picks.slice(-10);
      const sellShare = recent.length ? recent.filter((p) => p.kind === 'sell').length / recent.length : 0;
      // the first clips of a run teach; selling starts once there are a couple of knowledge clips before it
      const want: 'sell' | 'edu' = activeProducts().length && cfg.sellRatio > 0 && recent.length >= 2 && sellShare < cfg.sellRatio ? 'sell' : 'edu';
      const idea = fresh.find((i) => (i.kind ?? 'edu') === want) ?? fresh[0];
      const kind = idea.kind ?? 'edu';
      st.picks.push({date: today, ideaKey: idea.key, kind});
      st.picks = st.picks.slice(-200);
      createJob('script', {file: idea.file, n: idea.n, ideaKey: idea.key, auto: true});
      logAutopilot('info', `เลือกหัวข้อวันนี้ (${kind === 'sell' ? 'ขายของ' : 'ความรู้'}): ${idea.title}`);
      return;
    }

    // 5. clips that have a script but were never produced (e.g. the computer was off mid-way)
    if (cfg.autoProduce) {
      const waiting = Object.values(db.clips).find((c) => c.status === 'picked' && !c.sample && c.ideaKey && st.picks.some((p) => p.ideaKey === c.ideaKey) && !activeJobFor(c.id));
      if (waiting) {
        createJob('produce', {clipId: waiting.id, auto: true});
        logAutopilot('info', `ผลิตคลิปต่อ: ${waiting.title}`);
      }
    }
  } catch (e) {
    logAutopilot('error', (e as Error).message);
  } finally {
    save();
    ticking = false;
  }
}

async function postDue(onlyPostNow: boolean) {
  if (publishing()) return;
  const db = getDb();
  const clips = Object.values(db.clips).filter((c) => !c.sample);
  const now = clips.find((c) => c.postNow);
  if (now) {
    await publishClip(now.id).catch((e) => logAutopilot('error', `โพสต์ไม่สำเร็จ: ${(e as Error).message}`));
    return;
  }
  if (onlyPostNow) return;
  const slots = dueSlots();
  if (!slots.length) return;
  const ready = clips
    .filter((c) => c.status === 'approved') // the owner's approval wins over a failed automatic check
    .sort((a, b) => (a.approvedAt ?? a.updatedAt).localeCompare(b.approvedAt ?? b.updatedAt))[0];
  if (!ready) return;
  // one clip per slot; if several slots passed while the computer was off, use them all up but post only one now
  db.autopilotState.doneSlots = [...db.autopilotState.doneSlots, ...slots].slice(-60);
  save();
  await publishClip(ready.id).catch((e) => logAutopilot('error', `โพสต์ไม่สำเร็จ: ${(e as Error).message}`));
}

const warned = new Set<string>();
function warnOnce(key: string, text: string) {
  if (warned.has(key)) return;
  warned.add(key);
  logAutopilot('warn', text);
}

// Chain the steps: script -> produce, produce/render/revise -> QA (-> approve when autoPublish).
function afterJob(job: Job) {
  const db = getDb();
  const cfg = db.autopilot;
  if (job.status !== 'done') {
    if (job.payload?.auto) logAutopilot('error', `${job.title} ไม่สำเร็จ${job.error ? `: ${job.error}` : ''}`);
    return;
  }
  if (job.kind === 'script' && job.clipId) {
    const meta = db.clips[job.clipId];
    const idea = listIdeas().find((i) => i.key === job.payload?.ideaKey);
    if (meta && idea) {
      meta.kind = idea.kind ?? 'edu';
      meta.productId = idea.productId;
    }
    const pick = db.autopilotState.picks.find((p) => p.ideaKey === job.payload?.ideaKey);
    if (pick) pick.clipId = job.clipId;
    save();
    if (cfg.enabled && cfg.autoProduce && job.payload?.auto) createJob('produce', {clipId: job.clipId, auto: true});
    return;
  }
  if ((job.kind === 'produce' || job.kind === 'render' || job.kind === 'revise' || job.kind === 'captions') && job.clipId) {
    const id = job.clipId;
    const meta = db.clips[id];
    if (!meta) return;
    runQa(id, meta.productId)
      .then((qa) => {
        meta.qa = qa;
        const fails = qa.items.filter((i) => i.level === 'fail');
        if (qa.pass && cfg.enabled && cfg.autoPublish && meta.status === 'review') {
          meta.status = 'approved';
          meta.approvedAt = nowIso();
          logAutopilot('info', `"${meta.title}" ผ่านการตรวจอัตโนมัติ อนุมัติเองตามที่ตั้งไว้ รอโพสต์รอบถัดไป`);
        } else
          logAutopilot(
            qa.pass ? 'info' : 'warn',
            qa.pass ? `"${meta.title}" ผ่านการตรวจอัตโนมัติ รอคุณดูและกดอนุมัติ` : `"${meta.title}" ไม่ผ่านการตรวจ ${fails.length} ข้อ: ${fails.map((f) => f.label).join(', ')}`,
          );
        save();
      })
      .catch((e) => logAutopilot('error', `ตรวจคลิป ${id} ไม่สำเร็จ: ${(e as Error).message}`));
  }
}
