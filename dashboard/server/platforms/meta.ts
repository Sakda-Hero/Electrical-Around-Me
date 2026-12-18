// Facebook Page Reels + Instagram Reels (Meta Graph API), and their lifetime plays/likes/comments/shares.
// Setup: a Meta app (developers.facebook.com, type "Business") with Facebook Login; add
// http://localhost:8787/oauth/meta/callback as a valid OAuth redirect URI. While the app stays in Development mode
// it works for people who have a role on the app, which is all a one-owner channel needs.
// The Instagram account must be Professional (Creator/Business) and linked to the Facebook Page.
// .env: META_APP_ID, META_APP_SECRET   (optional META_GRAPH_VERSION, META_PAGE_ID when you manage several pages)
import fs from 'node:fs';
import {readTokens, writeTokens, type MetaTokens} from '../secrets';
import {call, qs, sleep, ApiError} from './http';

const V = () => process.env.META_GRAPH_VERSION ?? 'v23.0';
const G = () => `https://graph.facebook.com/${V()}`;
const SCOPES = [
  'pages_show_list',
  'pages_read_engagement',
  'pages_manage_posts',
  'read_insights',
  'business_management',
  'instagram_basic',
  'instagram_content_publish',
  'instagram_manage_insights',
];

export const metaEnv = () => ({id: process.env.META_APP_ID, secret: process.env.META_APP_SECRET});

export function metaStatus() {
  const t = readTokens().meta;
  const env = metaEnv();
  return {
    appReady: Boolean(env.id && env.secret),
    connected: Boolean(t?.pageToken),
    account: t ? `${t.pageName}${t.igUsername ? ` + IG @${t.igUsername}` : ' (ยังไม่พบบัญชี IG ที่ผูกกับเพจ)'}` : undefined,
    instagram: Boolean(t?.igUserId),
    missing: [!env.id && 'META_APP_ID', !env.secret && 'META_APP_SECRET'].filter(Boolean) as string[],
  };
}

export function metaAuthUrl(state: string, redirect: string) {
  return `https://www.facebook.com/${V()}/dialog/oauth?${qs({client_id: metaEnv().id, redirect_uri: redirect, state, scope: SCOPES.join(','), response_type: 'code'})}`;
}

export async function metaCallback(code: string, redirect: string) {
  const env = metaEnv();
  const short = await call('Facebook', `${G()}/oauth/access_token?${qs({client_id: env.id, client_secret: env.secret, redirect_uri: redirect, code})}`);
  const long = await call('Facebook', `${G()}/oauth/access_token?${qs({grant_type: 'fb_exchange_token', client_id: env.id, client_secret: env.secret, fb_exchange_token: short.access_token})}`);
  const pages = await call('Facebook', `${G()}/me/accounts?${qs({fields: 'id,name,access_token,instagram_business_account{id,username}', access_token: long.access_token, limit: 100})}`);
  const list = pages.data ?? [];
  const page = list.find((p: any) => p.id === process.env.META_PAGE_ID) ?? list[0];
  if (!page) throw new Error('ไม่พบเพจ Facebook ที่บัญชีนี้ดูแล ตอนล็อกอินต้องติ๊กเลือกเพจของช่อง');
  const t: MetaTokens = {
    userToken: long.access_token,
    pageId: page.id,
    pageName: page.name,
    pageToken: page.access_token,
    igUserId: page.instagram_business_account?.id,
    igUsername: page.instagram_business_account?.username,
    savedAt: new Date().toISOString(),
  };
  writeTokens({meta: t});
  return metaStatus().account!;
}

function tokens() {
  const t = readTokens().meta;
  if (!t) throw new Error('ยังไม่ได้เชื่อมต่อ Facebook / Instagram');
  return t;
}

// Binary upload to Meta's rupload host (used by both Page Reels and Instagram resumable uploads).
async function rupload(url: string, token: string, file: string) {
  const size = fs.statSync(file).size;
  const res = await fetch(url, {method: 'POST', headers: {Authorization: `OAuth ${token}`, offset: '0', file_size: String(size), 'Content-Type': 'application/octet-stream'}, body: fs.readFileSync(file)});
  const text = await res.text();
  if (!res.ok) throw new ApiError('Meta upload', res.status, text);
  return text;
}

export async function facebookPublishReel(file: string, description: string) {
  const t = tokens();
  const start = await call('Facebook', `${G()}/${t.pageId}/video_reels`, {method: 'POST', form: {upload_phase: 'start', access_token: t.pageToken}});
  await rupload(start.upload_url ?? `https://rupload.facebook.com/video-upload/${V()}/${start.video_id}`, t.pageToken, file);
  await call('Facebook', `${G()}/${t.pageId}/video_reels`, {
    method: 'POST',
    form: {upload_phase: 'finish', video_id: start.video_id, video_state: 'PUBLISHED', description: description.slice(0, 2200), access_token: t.pageToken},
  });
  return {postId: start.video_id as string, url: `https://www.facebook.com/reel/${start.video_id}`};
}

export async function instagramPublishReel(file: string, caption: string) {
  const t = tokens();
  if (!t.igUserId) throw new Error('เพจนี้ยังไม่ได้ผูกบัญชี Instagram แบบมืออาชีพ');
  const c = await call('Instagram', `${G()}/${t.igUserId}/media`, {
    method: 'POST',
    form: {media_type: 'REELS', upload_type: 'resumable', caption: caption.slice(0, 2200), share_to_feed: 'true', access_token: t.pageToken},
  });
  await rupload(c.uri ?? `https://rupload.facebook.com/ig-api-upload/${V()}/${c.id}`, t.pageToken, file);
  // Instagram processes the video before it can be published (usually under a minute).
  for (let i = 0; i < 60; i++) {
    const s = await call('Instagram', `${G()}/${c.id}?${qs({fields: 'status_code,status', access_token: t.pageToken})}`);
    if (s.status_code === 'FINISHED') break;
    if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') throw new Error(`Instagram ประมวลผลวิดีโอไม่ผ่าน: ${s.status ?? s.status_code}`);
    if (i === 59) throw new Error('Instagram ประมวลผลวิดีโอนานเกิน 10 นาที');
    await sleep(10_000);
  }
  const pub = await call('Instagram', `${G()}/${t.igUserId}/media_publish`, {method: 'POST', form: {creation_id: c.id, access_token: t.pageToken}});
  const info = await call('Instagram', `${G()}/${pub.id}?${qs({fields: 'permalink', access_token: t.pageToken})}`).catch(() => ({}));
  return {postId: pub.id as string, url: (info.permalink as string) ?? `https://www.instagram.com/${t.igUsername ?? ''}`};
}

export interface Counts {
  views: number;
  likes?: number;
  comments?: number;
  shares?: number;
}

export async function facebookStats(videoIds: string[]) {
  const t = tokens();
  const out: Record<string, Counts> = {};
  for (const id of videoIds) {
    try {
      const ins = await call('Facebook', `${G()}/${id}/video_insights?${qs({metric: 'blue_reels_play_count,post_video_social_actions', access_token: t.pageToken})}`);
      const metric = (name: string) => ins.data?.find((m: any) => m.name === name)?.values?.[0]?.value;
      const social = metric('post_video_social_actions') ?? {};
      const v = await call('Facebook', `${G()}/${id}?${qs({fields: 'likes.summary(true).limit(0),comments.summary(true).limit(0)', access_token: t.pageToken})}`).catch(() => ({}));
      out[id] = {
        views: Number(metric('blue_reels_play_count') ?? 0),
        likes: v.likes?.summary?.total_count ?? social.REACTION,
        comments: v.comments?.summary?.total_count ?? social.COMMENT,
        shares: social.SHARE,
      };
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 400)) throw e; // a deleted video: skip it
    }
  }
  return out;
}

export async function instagramStats(mediaIds: string[]) {
  const t = tokens();
  const out: Record<string, Counts> = {};
  for (const id of mediaIds) {
    try {
      const ins = await call('Instagram', `${G()}/${id}/insights?${qs({metric: 'views,likes,comments,shares', access_token: t.pageToken})}`);
      const m = (name: string) => Number(ins.data?.find((x: any) => x.name === name)?.values?.[0]?.value ?? 0);
      out[id] = {views: m('views'), likes: m('likes'), comments: m('comments'), shares: m('shares')};
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 400)) throw e;
    }
  }
  return out;
}
