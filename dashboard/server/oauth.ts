// "Connect" buttons of the Autopilot page: OAuth on this computer (http://localhost:<port>/oauth/<provider>/...).
// Tokens are written to <repo>/.secrets/tokens.json and never leave the computer.
import crypto from 'node:crypto';
import express from 'express';
import {youtubeAuthUrl, youtubeCallback, youtubeStatus} from './platforms/youtube';
import {metaAuthUrl, metaCallback, metaStatus} from './platforms/meta';
import {tiktokAuthUrl, tiktokCallback, tiktokPkce, tiktokStatus} from './platforms/tiktok';
import {writeTokens} from './secrets';
import {logAutopilot} from './autopilot-log';

export const router = express.Router();
const pending = new Map<string, {provider: string; verifier?: string; at: number}>();
const PROVIDERS = {google: youtubeStatus, meta: metaStatus, tiktok: tiktokStatus} as const;
type Provider = keyof typeof PROVIDERS;

// Platforms only accept the redirect URI registered in their console: always localhost, whatever host the page used.
const redirect = (req: express.Request, p: string) => `http://localhost:${req.socket.localPort}/oauth/${p}/callback`;

const page = (title: string, body: string) =>
  `<!doctype html><meta charset="utf-8"><title>${title}</title><body style="font-family:system-ui,sans-serif;max-width:560px;margin:60px auto;line-height:1.6">
<h2>${title}</h2><p>${body}</p><p><a href="/#/autopilot">กลับไปหน้า Autopilot</a></p></body>`;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]!);

router.get('/:provider/start', (req, res) => {
  const p = req.params.provider as Provider;
  if (!(p in PROVIDERS)) return res.status(404).send('unknown provider');
  const st = PROVIDERS[p]();
  if (!st.appReady) return res.status(400).send(page('ยังตั้งค่าแอปไม่ครบ', `ใส่ ${st.missing.join(', ')} ในไฟล์ .env ที่โฟลเดอร์ repo แล้วปิดเปิดโปรแกรมใหม่ (ดูวิธีใน AUTOPILOT.md)`));
  const state = crypto.randomBytes(16).toString('hex');
  for (const [k, v] of pending) if (Date.now() - v.at > 15 * 60_000) pending.delete(k);
  if (p === 'tiktok') {
    const {verifier, challenge} = tiktokPkce();
    pending.set(state, {provider: p, verifier, at: Date.now()});
    return res.redirect(tiktokAuthUrl(state, redirect(req, p), challenge));
  }
  pending.set(state, {provider: p, at: Date.now()});
  res.redirect(p === 'google' ? youtubeAuthUrl(state, redirect(req, p)) : metaAuthUrl(state, redirect(req, p)));
});

router.get('/:provider/callback', async (req, res) => {
  const p = req.params.provider as Provider;
  const state = String(req.query.state ?? '');
  const ctx = pending.get(state);
  if (!ctx || ctx.provider !== p) return res.status(400).send(page('ลิงก์หมดอายุ', 'กดปุ่มเชื่อมต่อในหน้า Autopilot ใหม่อีกครั้ง'));
  pending.delete(state);
  if (req.query.error) return res.status(400).send(page('ยกเลิกการเชื่อมต่อ', esc(String(req.query.error_description ?? req.query.error))));
  const code = String(req.query.code ?? '');
  try {
    const who =
      p === 'google' ? await youtubeCallback(code, redirect(req, p)) : p === 'meta' ? await metaCallback(code, redirect(req, p)) : await tiktokCallback(code, redirect(req, p), ctx.verifier!);
    logAutopilot('info', `เชื่อมต่อ ${p === 'google' ? 'YouTube' : p === 'meta' ? 'Facebook/Instagram' : 'TikTok'} แล้ว: ${who}`);
    res.send(page('เชื่อมต่อสำเร็จ', `บัญชี: <b>${esc(who)}</b>`));
  } catch (e) {
    res.status(500).send(page('เชื่อมต่อไม่สำเร็จ', esc((e as Error).message)));
  }
});

router.post('/:provider/disconnect', (req, res) => {
  const p = req.params.provider as Provider;
  if (!(p in PROVIDERS)) return res.status(404).json({error: 'unknown provider'});
  writeTokens({[p]: undefined});
  res.json({ok: true});
});

export const connectionStatus = () => ({youtube: youtubeStatus(), meta: metaStatus(), tiktok: tiktokStatus()});
