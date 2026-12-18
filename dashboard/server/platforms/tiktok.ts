// TikTok Content Posting API + Display API.
// Setup: developers.tiktok.com -> create an app, add the products "Login Kit" (Desktop) and "Content Posting API"
// (turn on "Direct Post" only if you want direct posting), scopes user.info.basic, video.upload, video.publish,
// video.list; redirect URI http://localhost:8787/oauth/tiktok/callback.
// .env: TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET
//
// Two posting modes:
// - draft (default): the video goes to the TikTok inbox; you get a notification, pin the basket (TikTok Shop
//   product) and press Post in the app. Works without TikTok's app audit and is the only way to pin a basket.
// - direct: posts straight to the profile. Until TikTok audits the app, direct posts can only be private
//   (SELF_ONLY), so we fall back to that and say so.
import fs from 'node:fs';
import crypto from 'node:crypto';
import {readTokens, writeTokens, type TiktokTokens} from '../secrets';
import {call, qs, sleep} from './http';

const API = 'https://open.tiktokapis.com';
const SCOPES = 'user.info.basic,video.upload,video.publish,video.list';
export const tiktokEnv = () => ({key: process.env.TIKTOK_CLIENT_KEY, secret: process.env.TIKTOK_CLIENT_SECRET});

export function tiktokStatus() {
  const t = readTokens().tiktok;
  const env = tiktokEnv();
  return {
    appReady: Boolean(env.key && env.secret),
    connected: Boolean(t && t.refresh_expires_at > Date.now()),
    account: t?.username ? `@${t.username}` : t ? 'TikTok' : undefined,
    missing: [!env.key && 'TIKTOK_CLIENT_KEY', !env.secret && 'TIKTOK_CLIENT_SECRET'].filter(Boolean) as string[],
  };
}

// PKCE (Login Kit for Desktop). TikTok wants the challenge as hex of SHA-256.
export function tiktokPkce() {
  const verifier = crypto.randomBytes(48).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('hex');
  return {verifier, challenge};
}

export function tiktokAuthUrl(state: string, redirect: string, challenge: string) {
  return `https://www.tiktok.com/v2/auth/authorize/?${qs({
    client_key: tiktokEnv().key,
    scope: SCOPES,
    response_type: 'code',
    redirect_uri: redirect,
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  })}`;
}

function save(r: any, prev?: TiktokTokens): TiktokTokens {
  const t: TiktokTokens = {
    access_token: r.access_token,
    refresh_token: r.refresh_token,
    expires_at: Date.now() + r.expires_in * 1000,
    refresh_expires_at: Date.now() + r.refresh_expires_in * 1000,
    open_id: r.open_id ?? prev?.open_id,
    username: prev?.username,
  };
  writeTokens({tiktok: t});
  return t;
}

export async function tiktokCallback(code: string, redirect: string, verifier: string) {
  const env = tiktokEnv();
  const r = await call('TikTok OAuth', `${API}/v2/oauth/token/`, {
    method: 'POST',
    form: {client_key: env.key!, client_secret: env.secret!, code, grant_type: 'authorization_code', redirect_uri: redirect, code_verifier: verifier},
  });
  if (r.error) throw new Error(`TikTok: ${r.error_description ?? r.error}`);
  const t = save(r);
  const me = await call('TikTok', `${API}/v2/user/info/?fields=open_id,username,display_name`, {headers: {Authorization: `Bearer ${t.access_token}`}}).catch(() => null);
  t.username = me?.data?.user?.username ?? me?.data?.user?.display_name;
  writeTokens({tiktok: t});
  return t.username ? `@${t.username}` : 'TikTok';
}

async function accessToken() {
  const t = readTokens().tiktok;
  if (!t) throw new Error('ยังไม่ได้เชื่อมต่อ TikTok');
  if (t.expires_at > Date.now() + 60_000) return t.access_token;
  if (t.refresh_expires_at < Date.now()) throw new Error('การเชื่อมต่อ TikTok หมดอายุ กดเชื่อมต่อใหม่ในหน้า Autopilot');
  const env = tiktokEnv();
  const r = await call('TikTok OAuth', `${API}/v2/oauth/token/`, {method: 'POST', form: {client_key: env.key!, client_secret: env.secret!, grant_type: 'refresh_token', refresh_token: t.refresh_token}});
  return save(r, t).access_token;
}

const auth = async () => ({Authorization: `Bearer ${await accessToken()}`});

async function uploadTo(url: string, file: string) {
  const size = fs.statSync(file).size;
  const res = await fetch(url, {method: 'PUT', headers: {'Content-Type': 'video/mp4', 'Content-Length': String(size), 'Content-Range': `bytes 0-${size - 1}/${size}`}, body: fs.readFileSync(file)});
  if (!res.ok) throw new Error(`TikTok upload ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

// One chunk is fine for our clips (TikTok allows a single chunk up to 64 MB).
const sourceInfo = (file: string) => {
  const size = fs.statSync(file).size;
  if (size > 64 * 1024 * 1024) throw new Error('ไฟล์ใหญ่เกิน 64 MB สำหรับ TikTok');
  return {source: 'FILE_UPLOAD', video_size: size, chunk_size: size, total_chunk_count: 1};
};

async function waitStatus(publishId: string) {
  for (let i = 0; i < 60; i++) {
    const r = await call('TikTok', `${API}/v2/post/publish/status/fetch/`, {method: 'POST', headers: await auth(), json: {publish_id: publishId}});
    const s = r.data?.status;
    if (s === 'PUBLISH_COMPLETE' || s === 'SEND_TO_USER_INBOX') return r.data;
    if (s === 'FAILED') throw new Error(`TikTok: ${r.data?.fail_reason ?? 'อัปโหลดไม่ผ่าน'}`);
    await sleep(5000);
  }
  throw new Error('TikTok ประมวลผลนานเกิน 5 นาที');
}

export async function tiktokPublish(file: string, caption: string, mode: 'draft' | 'direct') {
  if (mode === 'draft') {
    const r = await call('TikTok', `${API}/v2/post/publish/inbox/video/init/`, {method: 'POST', headers: await auth(), json: {source_info: sourceInfo(file)}});
    await uploadTo(r.data.upload_url, file);
    await waitStatus(r.data.publish_id);
    return {postId: r.data.publish_id as string, url: 'https://www.tiktok.com/', draft: true, note: 'ส่งเข้ากล่องจดหมาย TikTok แล้ว เปิดแอป TikTok ปักตะกร้าแล้วกดโพสต์'};
  }
  const info = await call('TikTok', `${API}/v2/post/publish/creator_info/query/`, {method: 'POST', headers: await auth(), json: {}});
  const levels: string[] = info.data?.privacy_level_options ?? ['SELF_ONLY'];
  const privacy = levels.includes('PUBLIC_TO_EVERYONE') ? 'PUBLIC_TO_EVERYONE' : 'SELF_ONLY';
  const r = await call('TikTok', `${API}/v2/post/publish/video/init/`, {
    method: 'POST',
    headers: await auth(),
    json: {
      post_info: {title: caption.slice(0, 2200), privacy_level: privacy, disable_comment: false, disable_duet: false, disable_stitch: false, is_aigc: true},
      source_info: sourceInfo(file),
    },
  });
  await uploadTo(r.data.upload_url, file);
  const done = await waitStatus(r.data.publish_id);
  const vid = done?.publicaly_available_post_id?.[0];
  const user = readTokens().tiktok?.username;
  return {
    postId: vid ? String(vid) : (r.data.publish_id as string),
    url: vid && user ? `https://www.tiktok.com/@${user}/video/${vid}` : 'https://www.tiktok.com/',
    draft: false,
    note: privacy === 'SELF_ONLY' ? 'TikTok ยังไม่อนุญาตให้แอปนี้โพสต์สาธารณะ (ต้องผ่าน audit) คลิปจึงเป็นแบบส่วนตัว เปิดแอปแล้วเปลี่ยนเป็นสาธารณะ' : undefined,
  };
}

// Every video on the profile with lifetime counters (Display API), to match against our clips.
export async function tiktokVideos(maxPages = 10) {
  const out: {id: string; description: string; url: string; createTime: number; views: number; likes: number; comments: number; shares: number}[] = [];
  let cursor: number | undefined;
  for (let page = 0; page < maxPages; page++) {
    const r = await call('TikTok', `${API}/v2/video/list/?fields=id,video_description,share_url,create_time,view_count,like_count,comment_count,share_count`, {
      method: 'POST',
      headers: await auth(),
      json: {max_count: 20, ...(cursor ? {cursor} : {})},
    });
    for (const v of r.data?.videos ?? [])
      out.push({id: v.id, description: v.video_description ?? '', url: v.share_url, createTime: v.create_time, views: v.view_count ?? 0, likes: v.like_count ?? 0, comments: v.comment_count ?? 0, shares: v.share_count ?? 0});
    if (!r.data?.has_more) break;
    cursor = r.data.cursor;
  }
  return out;
}
