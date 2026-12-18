// YouTube: upload Shorts (YouTube Data API v3, resumable upload), lifetime views per video (Data API),
// and daily estimated revenue once the channel is in the YouTube Partner Program (YouTube Analytics API).
// Setup: a Google Cloud project with "YouTube Data API v3" + "YouTube Analytics API" enabled and an OAuth client
// of type "Web application" whose redirect URI is http://localhost:8787/oauth/google/callback.
// .env: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
import fs from 'node:fs';
import {readTokens, writeTokens, type GoogleTokens} from '../secrets';
import {call, qs, ApiError} from './http';

const SCOPES = [
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.readonly',
  'https://www.googleapis.com/auth/yt-analytics.readonly',
  'https://www.googleapis.com/auth/yt-analytics-monetary.readonly',
];

export const youtubeEnv = () => ({id: process.env.GOOGLE_CLIENT_ID, secret: process.env.GOOGLE_CLIENT_SECRET});

export function youtubeStatus() {
  const t = readTokens().google;
  const env = youtubeEnv();
  return {
    appReady: Boolean(env.id && env.secret),
    connected: Boolean(t?.refresh_token),
    account: t?.channelTitle,
    missing: [!env.id && 'GOOGLE_CLIENT_ID', !env.secret && 'GOOGLE_CLIENT_SECRET'].filter(Boolean) as string[],
  };
}

export function youtubeAuthUrl(state: string, redirect: string) {
  return `https://accounts.google.com/o/oauth2/v2/auth?${qs({
    client_id: youtubeEnv().id,
    redirect_uri: redirect,
    response_type: 'code',
    scope: SCOPES.join(' '),
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state,
  })}`;
}

export async function youtubeCallback(code: string, redirect: string) {
  const env = youtubeEnv();
  const t = await call('Google OAuth', 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    form: {code, client_id: env.id!, client_secret: env.secret!, redirect_uri: redirect, grant_type: 'authorization_code'},
  });
  if (!t.refresh_token) throw new Error('Google ไม่ส่ง refresh token กลับมา ลองกดเชื่อมต่อใหม่อีกครั้ง');
  const tokens: GoogleTokens = {access_token: t.access_token, refresh_token: t.refresh_token, expires_at: Date.now() + t.expires_in * 1000};
  const ch = await call('YouTube', `https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true`, {headers: {Authorization: `Bearer ${tokens.access_token}`}});
  tokens.channelId = ch.items?.[0]?.id;
  tokens.channelTitle = ch.items?.[0]?.snippet?.title;
  writeTokens({google: tokens});
  return tokens.channelTitle ?? 'YouTube';
}

async function accessToken(): Promise<string> {
  const t = readTokens().google;
  if (!t) throw new Error('ยังไม่ได้เชื่อมต่อ YouTube');
  if (t.expires_at > Date.now() + 60_000) return t.access_token;
  const env = youtubeEnv();
  const r = await call('Google OAuth', 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    form: {client_id: env.id!, client_secret: env.secret!, refresh_token: t.refresh_token, grant_type: 'refresh_token'},
  });
  writeTokens({google: {...t, access_token: r.access_token, expires_at: Date.now() + r.expires_in * 1000}});
  return r.access_token;
}

export async function youtubeUpload(file: string, meta: {title: string; description: string; tags: string[]; privacy: string}) {
  const token = await accessToken();
  const size = fs.statSync(file).size;
  // A title over 100 characters or with < > is rejected by the API.
  const title = meta.title.replace(/[<>]/g, '').slice(0, 100);
  const init = await fetch(`https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': 'video/mp4',
      'X-Upload-Content-Length': String(size),
    },
    body: JSON.stringify({
      snippet: {title, description: meta.description.replace(/[<>]/g, '').slice(0, 5000), tags: meta.tags.map((t) => t.replace(/^#/, '')).slice(0, 15), categoryId: '27', defaultLanguage: 'th', defaultAudioLanguage: 'th'},
      status: {privacyStatus: meta.privacy, selfDeclaredMadeForKids: false},
    }),
  });
  if (!init.ok) throw new ApiError('YouTube upload', init.status, await init.text());
  const location = init.headers.get('location');
  if (!location) throw new Error('YouTube ไม่ส่งที่อยู่อัปโหลดกลับมา');
  const up = await fetch(location, {method: 'PUT', headers: {'Content-Type': 'video/mp4', 'Content-Length': String(size)}, body: fs.readFileSync(file)});
  const text = await up.text();
  if (!up.ok) throw new ApiError('YouTube upload', up.status, text);
  const v = JSON.parse(text);
  return {postId: v.id as string, url: `https://youtube.com/shorts/${v.id}`, privacy: v.status?.privacyStatus as string};
}

// Lifetime counters for our uploaded videos.
export async function youtubeStats(ids: string[]) {
  const token = await accessToken();
  const out: Record<string, {views: number; likes: number; comments: number}> = {};
  for (let i = 0; i < ids.length; i += 50) {
    const r = await call('YouTube', `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${ids.slice(i, i + 50).join(',')}`, {headers: {Authorization: `Bearer ${token}`}});
    for (const v of r.items ?? []) out[v.id] = {views: +v.statistics.viewCount || 0, likes: +v.statistics.likeCount || 0, comments: +v.statistics.commentCount || 0};
  }
  return out;
}

// Estimated revenue (THB) per video for one day. Empty until the channel is monetized; null when YouTube refuses
// (not in the Partner Program yet, or the monetary scope was not granted).
export async function youtubeRevenueDay(day: string): Promise<{videoId: string; thb: number}[] | null> {
  const token = await accessToken();
  try {
    const r = await call('YouTube Analytics', `https://youtubeanalytics.googleapis.com/v2/reports?${qs({
      ids: 'channel==MINE',
      startDate: day,
      endDate: day,
      metrics: 'estimatedRevenue',
      dimensions: 'video',
      currency: 'THB',
      sort: '-estimatedRevenue',
      maxResults: 200,
    })}`, {headers: {Authorization: `Bearer ${token}`}});
    return (r.rows ?? []).map((row: [string, number]) => ({videoId: row[0], thb: row[1]})).filter((x: {thb: number}) => x.thb > 0);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 403 || e.status === 400)) return null;
    throw e;
  }
}
