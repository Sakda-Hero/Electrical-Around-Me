// Platform tokens, kept on this computer only: <repo>/.secrets/tokens.json (git-ignored, never uploaded).
// App credentials (client id / secret) come from the repo's .env; the tokens they produce live here.
import fs from 'node:fs';
import path from 'node:path';
import {REPO_ROOT} from './store';

export const SECRETS_DIR = path.join(REPO_ROOT, '.secrets');
const FILE = path.join(SECRETS_DIR, 'tokens.json');

export interface GoogleTokens {
  access_token: string;
  refresh_token: string;
  expires_at: number; // ms
  channelId?: string;
  channelTitle?: string;
}
export interface MetaTokens {
  userToken: string; // long-lived user token (~60 days), used only to list pages again
  pageId: string;
  pageName: string;
  pageToken: string; // page token from a long-lived user token: does not expire
  igUserId?: string;
  igUsername?: string;
  savedAt: string;
}
export interface TiktokTokens {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  refresh_expires_at: number;
  open_id: string;
  username?: string;
}
export interface Tokens {
  google?: GoogleTokens;
  meta?: MetaTokens;
  tiktok?: TiktokTokens;
}

export function readTokens(): Tokens {
  try {
    return JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch {
    return {};
  }
}

export function writeTokens(patch: Partial<Tokens>) {
  const next = {...readTokens(), ...patch};
  for (const k of Object.keys(patch) as (keyof Tokens)[]) if (patch[k] === undefined) delete next[k];
  fs.mkdirSync(SECRETS_DIR, {recursive: true});
  fs.writeFileSync(FILE, JSON.stringify(next, null, 1), {mode: 0o600});
  return next;
}
