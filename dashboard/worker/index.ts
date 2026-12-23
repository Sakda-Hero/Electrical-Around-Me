// Worker: runs on the owner's computer and does the work the hosted dashboard queues.
//
//   cd dashboard && npm run worker
//
// Needs in <repo>/.env (or the environment):
//   STUDIO_SERVER_URL=https://clip-studio-dashboard.onrender.com
//   STUDIO_WORKER_TOKEN=<same value as on the server>
//   plus the pipeline's keys (PIXABAY_API_KEY, GEMINI_API_KEY / BOTNOI_API_KEY, ...).
// Ideas / scripts / revisions are written by Claude Code on this computer (`claude -p`, your Claude login),
// or by the API script when ANTHROPIC_API_KEY is set. Stock, voice-over and render run the repo's npm scripts.
//
// It also uploads clip specs, idea files and rendered videos so the dashboard can show them,
// and keeps a copy of the dashboard's data in dashboard/data/remote-backup.json. When the server comes back
// empty (Render's free plan wipes the disk when it sleeps), the worker puts that copy back.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn, spawnSync, type ChildProcess} from 'node:child_process';
import {stepCommand, pickWriter, lastError, type Step} from '../server/pipeline';

const DASH = path.resolve(import.meta.dirname, '..');
const REPO = path.resolve(process.env.STUDIO_REPO ?? path.join(DASH, '..'));
for (const f of [path.join(REPO, '.env'), path.join(DASH, '.env')]) if (fs.existsSync(f)) process.loadEnvFile(f);

const SERVER = (process.env.STUDIO_SERVER_URL ?? '').replace(/\/$/, '');
const TOKEN = process.env.STUDIO_WORKER_TOKEN ?? '';
if (!SERVER || !TOKEN) {
  console.error('ตั้ง STUDIO_SERVER_URL และ STUDIO_WORKER_TOKEN ในไฟล์ .env ที่ root ของ repo ก่อน');
  process.exit(1);
}
const BACKUP = path.join(DASH, 'data', 'remote-backup.json');
const KEY_NAMES = ['ANTHROPIC_API_KEY', 'PIXABAY_API_KEY', 'GEMINI_API_KEY', 'BOTNOI_API_KEY', 'AZURE_SPEECH_KEY', 'PEXELS_API_KEY', 'CHROME_PATH'];
const writer = pickWriter();

const log = (...a: unknown[]) => console.log(new Date().toLocaleTimeString('th-TH'), ...a);

async function call<T = any>(method: string, p: string, body?: unknown, raw?: {buf: Buffer; mtime: number}): Promise<T> {
  const res = await fetch(`${SERVER}/api/worker${p}`, {
    method,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'x-worker-host': os.hostname(),
      'x-worker-writer': writer ?? '',
      'x-worker-keys': KEY_NAMES.filter((k) => process.env[k]).join(','),
      ...(raw ? {'Content-Type': 'application/octet-stream', 'x-mtime': String(raw.mtime)} : body !== undefined ? {'Content-Type': 'application/json'} : {}),
    },
    body: raw ? new Uint8Array(raw.buf) : body !== undefined ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(raw ? 600_000 : 90_000), // a sleeping free instance takes ~50 s to wake
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `${method} ${p}: HTTP ${res.status}`);
  return data;
}

const sha = (s: string | Buffer) => crypto.createHash('sha1').update(s).digest('hex');
const clipIds = () => {
  const dir = path.join(REPO, 'clips');
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, 'clip.json'))) : [];
};

// ---- sync files + backup ------------------------------------------------------------------------------
async function sync() {
  const st = await call('GET', '/status');
  // Restore first: an empty server (no person's changes since it started) and a backup with data.
  if (!st.realData && st.rev === 0 && fs.existsSync(BACKUP)) {
    const b = JSON.parse(fs.readFileSync(BACKUP, 'utf8'));
    if (b.db?.rev > 0 && b.instanceId !== st.instanceId) {
      await call('POST', '/restore', {db: b.db});
      log(`กู้ข้อมูลกลับขึ้นเว็บแล้ว (rev ${b.db.rev})`);
      st.rev = b.db.rev;
    }
  }
  const clips: Record<string, unknown> = {};
  const ids = clipIds();
  for (const id of ids) {
    const text = fs.readFileSync(path.join(REPO, 'clips', id, 'clip.json'), 'utf8');
    const hash = sha(text);
    if (st.clips[id] !== hash)
      try {
        clips[id] = {json: JSON.parse(text), hash};
      } catch {
        /* being written */
      }
  }
  const ideasDir = path.join(REPO, 'ideas');
  const ideaFiles = fs.existsSync(ideasDir) ? fs.readdirSync(ideasDir).filter((f) => f.endsWith('.json')) : [];
  const ideas: Record<string, unknown> = {};
  for (const f of ideaFiles) {
    const text = fs.readFileSync(path.join(ideasDir, f), 'utf8');
    const hash = sha(text);
    if (st.ideas[f] !== hash)
      try {
        ideas[f] = {content: JSON.parse(text), hash};
      } catch {
        /* being written */
      }
  }
  if (Object.keys(clips).length || Object.keys(ideas).length || Object.keys(st.clips).some((id) => !ids.includes(id)) || Object.keys(st.ideas).some((f) => !ideaFiles.includes(f))) {
    await call('POST', '/sync', {clips, ideas, clipIds: ids, ideaFiles});
    log(`ส่งข้อมูลคลิป ${Object.keys(clips).length} ไฟล์, ไอเดีย ${Object.keys(ideas).length} ไฟล์`);
  }
  for (const id of ids) {
    const mp4 = path.join(REPO, 'out', `${id}.mp4`);
    if (!fs.existsSync(mp4)) continue;
    const mtime = Math.floor(fs.statSync(mp4).mtimeMs);
    if (st.videos[id] === mtime) continue;
    await call('PUT', `/video/${id}`, undefined, {buf: fs.readFileSync(mp4), mtime});
    log(`อัปโหลดวิดีโอ ${id}.mp4`);
  }
  // Back up whenever the server's data changed.
  let local: {instanceId?: string; db?: {rev: number}} = {};
  try {
    local = JSON.parse(fs.readFileSync(BACKUP, 'utf8'));
  } catch {}
  if (st.rev > 0 && (local.db?.rev !== st.rev || local.instanceId !== st.instanceId)) {
    const b = await call('GET', '/backup');
    fs.mkdirSync(path.dirname(BACKUP), {recursive: true});
    fs.writeFileSync(BACKUP + '.tmp', JSON.stringify(b));
    fs.renameSync(BACKUP + '.tmp', BACKUP);
  }
}

// ---- inbox: CSV files dropped in dashboard/data/inbox/ are imported, then moved to inbox/done/ -------------
// The file name says what it is: metricool*.csv, posted-log*.csv, credits*.csv, commission*.csv
// (or youtube / tiktok / facebook / instagram / template). Lets Claude Code or a script on this computer
// feed numbers in without opening the website.
const INBOX = path.join(DASH, 'data', 'inbox');
const ADAPTER_BY_NAME = ['metricool', 'posted-log', 'credits', 'commission', 'youtube', 'tiktok', 'facebook', 'instagram', 'template'];
async function importInbox() {
  if (!fs.existsSync(INBOX)) return;
  // The posting log first, so the other files find their clips.
  const files = fs.readdirSync(INBOX).filter((f) => !f.startsWith('.') && /\.(csv|tsv|txt)$/i.test(f));
  files.sort((a, b) => Number(!/^posted/i.test(a)) - Number(!/^posted/i.test(b)) || a.localeCompare(b));
  for (const f of files) {
    const adapter = ADAPTER_BY_NAME.find((a) => f.toLowerCase().replace(/_/g, '-').startsWith(a));
    if (!adapter) {
      log(`ข้ามไฟล์ ${f}: ตั้งชื่อให้ขึ้นต้นด้วย ${ADAPTER_BY_NAME.join(' / ')}`);
      continue;
    }
    const file = path.join(INBOX, f);
    const r = await call('POST', '/import', {adapter, text: fs.readFileSync(file, 'utf8'), periodEnd: new Date().toISOString().slice(0, 10)});
    fs.mkdirSync(path.join(INBOX, 'done'), {recursive: true});
    fs.renameSync(file, path.join(INBOX, 'done', `${Date.now()}-${f}`));
    log(`นำเข้า ${f} (${adapter}): ${JSON.stringify(r)}`);
  }
}

// ---- optional: refresh Metricool posts, queue and numbers with Claude Code on this computer -----------
// Set WORKER_METRICOOL_MINUTES=30 in .env (WORKER_METRICOOL_HOURS still works). Claude Code must be signed in
// with the claude.ai account that has the Metricool connector. Claude writes CSVs into the inbox, which
// importInbox() sends to the site. Runs in the background, so clip jobs are not held up.
const METRICOOL_MIN = Number(process.env.WORKER_METRICOOL_MINUTES ?? 0) || Number(process.env.WORKER_METRICOOL_HOURS ?? 0) * 60;
const METRICOOL_STAMP = path.join(DASH, 'data', 'metricool-last-run');
let metricoolBusy = false;

// The connector's tool prefix as Claude Code names it, e.g. "claude.ai Metricool" -> mcp__claude_ai_Metricool.
function metricoolTools(): string | null {
  if (process.env.WORKER_METRICOOL_MCP) return process.env.WORKER_METRICOOL_MCP;
  const r = spawnSync(process.env.CLAUDE_BIN ?? 'claude', ['mcp', 'list'], {encoding: 'utf8', timeout: 60_000, shell: process.platform === 'win32'});
  const line = `${r.stdout ?? ''}`.split('\n').find((l) => /metricool/i.test(l));
  const name = line?.split(':')[0]?.trim();
  return name ? `mcp__${name.replace(/[^A-Za-z0-9_-]/g, '_')}` : null;
}

function metricoolRefresh() {
  if (!METRICOOL_MIN || writer !== 'claude-code' || metricoolBusy) return;
  const last = fs.existsSync(METRICOOL_STAMP) ? fs.statSync(METRICOOL_STAMP).mtimeMs : 0;
  if (Date.now() - last < METRICOOL_MIN * 60_000) return;
  fs.mkdirSync(INBOX, {recursive: true});
  fs.writeFileSync(METRICOOL_STAMP, new Date().toISOString());
  const tools = metricoolTools();
  if (!tools) {
    log('ไม่พบ Metricool ใน Claude Code (ดูด้วยคำสั่ง claude mcp list) ข้ามรอบนี้');
    return;
  }
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  const views = path.join(INBOX, `.tmp-metricool-${stamp}.csv`);
  const status = path.join(INBOX, `.tmp-posted-log-${stamp}.csv`);
  const brand = process.env.METRICOOL_BRAND_ID ?? '9092233';
  const prompt =
    `Use the Metricool connector (brand id ${brand}, timezone Asia/Bangkok). ` +
    `1) List every published post of the last 60 days on Facebook, Instagram, TikTok and YouTube with its latest metrics, and write ${views} ` +
    `as UTF-8 CSV with exactly this header: date,time,platform,title,url,views,likes,comments,shares,reach,saves,watch_time_sec,metricool_id ` +
    `(date YYYY-MM-DD, platform lower-case, an empty cell when Metricool has no number; never write 0 for a missing number). ` +
    `2) Write ${status} with header date,clip_id,title,facebook,instagram,youtube,tiktok,note: one row per clip (clip_id like EP12, or the ` +
    `review id, read from the post title or caption), each platform cell "yes" when posted, "failed" when Metricool reports a failed post, ` +
    `the scheduled time as YYYY-MM-DDTHH:MM when it is queued, else empty. Cover both published and scheduled posts. Write nothing else.`;
  metricoolBusy = true;
  log('ดึงสถานะและยอดวิวจาก Metricool ด้วย Claude Code…');
  const c = spawn(process.env.CLAUDE_BIN ?? 'claude', ['-p', prompt, '--allowedTools', `${tools} Write`], {
    stdio: ['ignore', 'pipe', 'pipe'],
    cwd: REPO,
    shell: process.platform === 'win32',
  });
  const timer = setTimeout(() => c.kill('SIGTERM'), 15 * 60_000);
  c.on('error', () => {});
  c.on('close', (code) => {
    clearTimeout(timer);
    metricoolBusy = false;
    // Hand the files to the inbox only once both are complete (the inbox skips dot-files).
    let n = 0;
    for (const [tmp, final] of [
      [views, `metricool-${stamp}.csv`],
      [status, `posted-log-${stamp}.csv`],
    ])
      if (fs.existsSync(tmp)) fs.renameSync(tmp, path.join(INBOX, final)), n++;
    log(code === 0 && n ? `ได้ไฟล์จาก Metricool ${n} ไฟล์` : 'ดึง Metricool ไม่สำเร็จรอบนี้ จะลองใหม่รอบถัดไป');
  });
}

// ---- jobs ---------------------------------------------------------------------------------------------
let child: ChildProcess | null = null;

async function runJob(job: {id: string; kind: string; steps: Step[]}, ttsEngine: string) {
  log(`เริ่มงาน ${job.kind} (${job.id})`);
  const before = new Set(clipIds());
  let buf = '';
  let full = '';
  let cancelled = false;
  const flush = async (step: number) => {
    const text = buf;
    buf = '';
    const r = await call('POST', `/jobs/${job.id}/progress`, {step, log: text}).catch(() => ({cancelled: false}));
    if (r.cancelled && !cancelled) {
      cancelled = true;
      child?.kill('SIGTERM');
      log('งานถูกยกเลิกจากหน้าเว็บ');
    }
  };
  for (let i = 0; i < job.steps.length && !cancelled; i++) {
    const step = job.steps[i];
    let cmd: string[];
    try {
      cmd = stepCommand(step, {ttsEngine, writer});
    } catch (e) {
      return finish(job.id, false, `${step.label}: ${(e as Error).message}`, buf);
    }
    buf += `\n▶ ${step.label}  [${os.hostname()}]\n$ ${cmd.map((a) => (/\s/.test(a) ? JSON.stringify(a.length > 80 ? a.slice(0, 77) + '…' : a) : a)).join(' ')}\n`;
    await flush(i);
    const code = await new Promise<number | null>((resolve) => {
      const [bin, ...args] = cmd;
      child = spawn(bin, args, {stdio: ['ignore', 'pipe', 'pipe'], cwd: REPO, env: {...process.env, FORCE_COLOR: '0'}, shell: process.platform === 'win32'});
      const on = (d: Buffer) => {
        const s = d.toString();
        buf += s;
        full = (full + s).slice(-20000);
        process.stdout.write(s);
      };
      child.stdout?.on('data', on);
      child.stderr?.on('data', on);
      const timer = setInterval(() => void flush(i), 2000);
      child.on('error', (e) => (on(Buffer.from(`${e.message}\n`)), clearInterval(timer), resolve(1)));
      child.on('close', (c) => (clearInterval(timer), resolve(c)));
    });
    child = null;
    if (cancelled) return;
    if (code !== 0) {
      await sync().catch(() => {});
      return finish(job.id, false, `${step.label} ล้มเหลว${lastError(full)}`, buf);
    }
  }
  if (cancelled) return;
  await sync(); // upload the new clip spec / video before the server moves the card
  const clipId = clipIds().find((c) => !before.has(c));
  await finish(job.id, true, undefined, buf, clipId);
}

async function finish(id: string, ok: boolean, error?: string, logText?: string, clipId?: string) {
  await call('POST', `/jobs/${id}/finish`, {ok, error, log: logText, clipId});
  log(ok ? 'งานเสร็จ' : `งานล้มเหลว: ${error}`);
}

// ---- main loop ----------------------------------------------------------------------------------------
let lastSync = 0;
async function tick() {
  if (Date.now() - lastSync > 30_000) {
    await sync();
    metricoolRefresh();
    await importInbox();
    lastSync = Date.now();
  }
  const r = await call('POST', '/claim');
  if (r.job) await runJob(r.job, r.ttsEngine ?? '');
}

log(`worker เชื่อมกับ ${SERVER} · repo ${REPO} · เขียนสคริปต์ด้วย ${writer ?? 'ไม่มี (ติดตั้ง Claude Code หรือใส่ ANTHROPIC_API_KEY)'}`);
let failures = 0;
for (;;) {
  try {
    await tick();
    if (failures) log('เชื่อมต่อได้อีกครั้ง');
    failures = 0;
  } catch (e) {
    if (failures++ % 10 === 0) log(`ติดต่อเซิร์ฟเวอร์ไม่ได้: ${(e as Error).message}`);
  }
  await new Promise((r) => setTimeout(r, failures ? Math.min(60_000, 5000 * failures) : 5000));
}
