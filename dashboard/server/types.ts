// Shared data model for the dashboard (server and web import this file).

export const PLATFORMS = ['tiktok', 'youtube', 'facebook', 'instagram'] as const;
export type Platform = (typeof PLATFORMS)[number];
export const PLATFORM_LABEL: Record<Platform, string> = {
  tiktok: 'TikTok',
  youtube: 'YouTube',
  facebook: 'Facebook',
  instagram: 'Instagram',
};

// Where money comes from. `platform` = revenue share / creator rewards paid by the platform itself.
export const INCOME_SOURCES = ['platform', 'affiliate', 'sponsor', 'other'] as const;
export type IncomeSource = (typeof INCOME_SOURCES)[number];
export const INCOME_SOURCE_LABEL: Record<IncomeSource, string> = {
  platform: 'ส่วนแบ่งรายได้จากแพลตฟอร์ม',
  affiliate: 'ค่าคอมมิชชัน Affiliate',
  sponsor: 'สปอนเซอร์ / รีวิว',
  other: 'อื่นๆ',
};

// Every record says where it came from, so sample data can be told apart and removed,
// and a later API sync can replace what a CSV import put in.
export type Origin = 'manual' | 'sample' | `csv:${string}` | `api:${string}`;

export interface IncomeEntry {
  id: string;
  date: string; // YYYY-MM-DD (the day the money was earned / the end of the period it covers)
  platform: Platform | 'none';
  source: IncomeSource;
  amount: number; // THB
  clipId?: string;
  note?: string;
  program?: AffiliateProgram; // for source "affiliate"
  orders?: number;
  origin: Origin;
}

export const AFFILIATE_PROGRAMS = ['shopee', 'lazada', 'tiktok-shop', 'other'] as const;
export type AffiliateProgram = (typeof AFFILIATE_PROGRAMS)[number];
export const AFFILIATE_LABEL: Record<AffiliateProgram, string> = {
  shopee: 'Shopee Affiliate',
  lazada: 'Lazada Affiliate',
  'tiktok-shop': 'TikTok Shop (ตะกร้า)',
  other: 'อื่นๆ',
};

// Money going out. A subscription counts every month from `start` (yearly ones as 1/12 a month);
// a one-off counts on `date`. When a subscription sells credits (ElevenLabs), `creditQuota` lets the
// dashboard turn each clip's credits into baht.
export interface Expense {
  id: string;
  kind: 'subscription' | 'one-off';
  name: string;
  service?: string; // e.g. "elevenlabs", matches UsageRecord.service
  amount: number; // THB per cycle (subscription) or total (one-off)
  cycle?: 'monthly' | 'yearly';
  start?: string;
  end?: string;
  date?: string;
  creditQuota?: number; // credits included per cycle
  clipId?: string;
  note?: string;
  origin: Origin;
}

// Credits (or other units) a clip used on a service.
export interface UsageRecord {
  id: string;
  date: string;
  service: string;
  clipId?: string;
  clipLabel?: string;
  credits: number;
  origin: Origin;
}

// Views earned in one period (periodStart..date) by one clip on one platform.
// Records are summed; re-importing the same platform + clip + date replaces the old row.
export interface ViewStat {
  id: string;
  date: string;
  periodStart?: string;
  platform: Platform;
  clipId?: string; // our clip id when matched
  clipLabel?: string; // title/link from the import when not matched to a clip
  views: number;
  likes?: number;
  comments?: number;
  shares?: number;
  reach?: number;
  saves?: number;
  watchTimeSec?: number;
  url?: string;
  postedAt?: string; // YYYY-MM-DDTHH:MM when the source gives the post time
  origin: Origin;
}

export const CLIP_STATUSES = ['idea', 'picked', 'producing', 'review', 'approved', 'published'] as const;
export type ClipStatus = (typeof CLIP_STATUSES)[number];
export const CLIP_STATUS_LABEL: Record<ClipStatus, string> = {
  idea: 'ไอเดีย',
  picked: 'เลือกแล้ว / สคริปต์พร้อม',
  producing: 'กำลังผลิต',
  review: 'รอตรวจ',
  approved: 'อนุมัติแล้ว',
  published: 'เผยแพร่แล้ว',
};

export interface ReviewComment {
  id: string;
  t: number | null; // seconds into the video
  text: string;
  createdAt: string;
  sentAt?: string; // when it went to Claude as a revision
}

export interface Publication {
  platform: Platform;
  url: string;
  publishedAt: string; // YYYY-MM-DD or YYYY-MM-DDTHH:MM (Bangkok)
  state?: 'published' | 'scheduled' | 'failed';
}

// Dashboard-side state of a clip. The script itself stays in <repo>/clips/<id>/clip.json.
export interface ClipMeta {
  id: string;
  title: string;
  status: Exclude<ClipStatus, 'idea' | 'producing'>;
  sample?: boolean;
  createdAt: string;
  updatedAt: string;
  approvedAt?: string;
  comments: ReviewComment[];
  publications: Publication[];
  ideaKey?: string;
  product?: ProductInfo; // for selling clips: the item and its affiliate links
  note?: string; // free text from the posting log, e.g. "waiting for the file"
}

export interface ProductInfo {
  name: string;
  spec?: string; // what to look for when picking the item
  needed: boolean; // a selling clip that can't go out without a link
  shopee?: string; // a URL, or text such as "มีแล้ว"
  lazada?: string;
  tiktokBasket?: boolean; // product picked in TikTok for the basket pin
}

export interface Idea {
  key: string; // "<ideas file>#<n>"
  file: string;
  n: number;
  id: string;
  title: string;
  style: string;
  pillar: string;
  hook: string;
  outline: string[];
  realFootage: string;
  whyNow: string;
  pickedClipId?: string;
  sample?: boolean;
}

export type JobKind = 'ideas' | 'script' | 'produce' | 'revise' | 'render';
export const JOB_KIND_LABEL: Record<JobKind, string> = {
  ideas: 'ขอไอเดียใหม่',
  script: 'เขียนสคริปต์',
  produce: 'ผลิตคลิป (ภาพ + เสียง + เรนเดอร์)',
  revise: 'แก้ตามคอมเมนต์',
  render: 'เรนเดอร์ใหม่',
};
export type JobStatus = 'queued' | 'running' | 'done' | 'failed' | 'cancelled';

export interface Job {
  id: string;
  kind: JobKind;
  clipId?: string;
  title: string;
  steps: {label: string; op: string; args: Record<string, string | number>}[];
  currentStep: number;
  status: JobStatus;
  log: string;
  createdAt: string;
  startedAt?: string;
  endedAt?: string;
  error?: string;
  payload?: Record<string, unknown>;
}

export interface Settings {
  ttsEngine: '' | 'gemini' | 'botnoi' | 'edge' | 'azure' | 'chirp';
  usdToThb: number;
}

// What the owner's computer last reported (hosted dashboard + worker): clip specs, idea files, rendered videos.
export interface RemoteRepo {
  clips: Record<string, {json: any; hash: string; video?: {mtime: number; size: number; uploaded?: boolean}}>;
  ideas: Record<string, {content: any; hash: string}>;
}

export interface WorkerInfo {
  lastSeen: string;
  host: string;
  writer: string | null;
  keys: string[];
}

export interface Db {
  rev: number; // bumped by every change a person makes; lets the worker tell a wiped server from a fresh one
  remote: RemoteRepo;
  worker?: WorkerInfo;
  clips: Record<string, ClipMeta>;
  income: IncomeEntry[];
  views: ViewStat[];
  expenses: Expense[];
  usage: UsageRecord[];
  jobs: Job[];
  sampleIdeas: Idea[];
  settings: Settings;
}
