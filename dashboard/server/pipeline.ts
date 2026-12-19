// What each pipeline step runs. Shared by the in-process runner (jobs.ts) and the remote worker (worker/index.ts),
// so a job queued on the hosted dashboard runs exactly like one started locally.
//
// The writing steps (ideas / script / revise) run either through the repo's API script (ANTHROPIC_API_KEY)
// or through Claude Code on the machine (`claude -p`, uses the person's Claude login).
import {spawnSync} from 'node:child_process';
import {readClipFile} from './repo';
import {activeProducts} from './products';

export type Op = 'ideas' | 'research' | 'script' | 'stock' | 'photos' | 'tts' | 'voicefix' | 'leadin' | 'render' | 'revise' | 'captions';
export interface Step {
  label: string;
  op: Op | (string & {});
  args: Record<string, string | number>;
}
export type Writer = 'api' | 'claude-code';

export function pickWriter(): Writer | null {
  const forced = process.env.STUDIO_WRITER as Writer | undefined;
  if (forced === 'api' || forced === 'claude-code') return forced;
  if (process.env.ANTHROPIC_API_KEY) return 'api';
  return hasClaudeCli() ? 'claude-code' : null;
}

let cli: boolean | null = null;
export function hasClaudeCli() {
  if (cli === null) cli = spawnSync(process.env.CLAUDE_BIN ?? 'claude', ['--version'], {stdio: 'ignore', shell: process.platform === 'win32'}).status === 0;
  return cli;
}

const npm = (script: string, ...args: string[]) => ['npm', 'run', '--silent', script, '--', ...args];
const tsx = (script: string, ...args: string[]) => ['npx', 'tsx', script, ...args];

// Claude Code may only read and write files, and run the schema check. No network, no other commands.
const claude = (prompt: string, tools = 'Read,Write,Edit,Glob,Grep,Bash(npx tsx scripts/check-clip.ts:*)') => [
  process.env.CLAUDE_BIN ?? 'claude',
  '-p',
  prompt,
  '--permission-mode',
  'acceptEdits',
  '--allowedTools',
  tools,
];

const BRIEF = 'Follow prompts/channel-brief.md exactly (it is the channel rulebook).';

function claudePrompt(step: Step): string {
  const a = step.args;
  const date = new Date().toISOString().slice(0, 10);
  switch (step.op) {
    case 'ideas': {
      const sell = Math.round(Number(a.count) * Number(a.sellRatio ?? 0));
      const products = activeProducts();
      const sellRule = sell && products.length
        ? `Exactly ${sell} of them are selling clips ("kind":"sell"): a useful electrical lesson that naturally leads to ONE product from
products/products.json that has "active" not false and no "candidate": true (set "productId" to its id; style "รีวิวสินค้า"). Teach first, sell second: the product solves the problem
the lesson shows; never invent specs, prices or certifications that are not in products.json. The rest are pure knowledge clips ("kind":"edu").`
        : 'All of them are knowledge clips ("kind":"edu").';
      return `${BRIEF}
Propose ${a.count} new clip ideas for this channel. Rotate through all 6 styles and mix both pillars.
${sellRule}
Do not repeat or closely resemble the titles in clips/*/clip.json or in earlier ideas/*.json files.
If insights/top-clips.json exists, lean towards the topics and styles that got the most views there.
If research/selling-tips.md exists, apply its techniques to the selling ideas.
Write them to ideas/ideas-${date}.json (if that file exists, use ideas-${date}-2.json, -3 ...) as JSON:
{"ideas":[{"id":"short-kebab-case-english","title":"Thai title","style":"e.g. 1. คำนวณให้ดู","pillar":"ไฟฟ้าในบ้าน or โซลาร์เซลล์",
"kind":"edu or sell","productId":"only for sell",
"hook":"what is on screen and said in the first 3 seconds","outline":["4-6 beats in Thai"],"realFootage":"the one real shot the owner must provide, or \"none\"","whyNow":"one line"}]}
Finish by printing the line: saved ideas/<file name>`;
    }
    case 'script':
      return `${BRIEF}
Write the full clip spec for idea number ${a.n} in ${a.file}.
The format is clipSchema in src/schema.ts. Match the newest approved clips in tone, length and structure:
the cartoon template like clips/grow-02-fridge-gemini/clip.json (template "cartoon", bgQuery/photoQuery on every scene
so the photos can be found automatically, no scene that needs the owner's own footage).
If the idea has "brief": true, the channel owner asked for exactly this topic: keep their topic and every point in "notes".
If the idea has "kind":"sell", follow clips/product-power-strip/clip.json instead: set "shop": true and "productId" to the idea's
productId, and use only the facts listed for that product in products/products.json.
Save it as clips/<idea id>/clip.json, then run: npx tsx scripts/check-clip.ts <idea id>  and fix the file until it prints OK.
Do not add audio, duration or src fields. Finish by printing the line: saved clips/<idea id>/clip.json`;
    case 'revise':
      return `${BRIEF}
The channel owner reviewed the rendered clip clips/${a.clipId}/clip.json and left these comments (timestamps refer to the video):
${a.comments}
First copy the current file to clips/${a.clipId}/clip.${Date.now()}.bak.json. Then edit clips/${a.clipId}/clip.json:
change only what the comments ask for, plus anything that must change with it (narration, subtitles, factChecks).
Keep every other scene exactly as it is, including audio and duration fields of scenes whose narration did not change;
remove audio and duration from scenes whose narration changed. Then run: npx tsx scripts/check-clip.ts ${a.clipId}
and fix the file until it prints OK. Finish by printing the line: saved clips/${a.clipId}/clip.json`;
    case 'research': {
      const d = new Date().toISOString().slice(0, 10);
      return `${BRIEF}
Research, with web search, which products sell best for a Thai short-video channel about household electricity and solar:
TikTok Shop Thailand (ตะกร้าแดง/ตะกร้าเหลือง) best sellers, Shopee and Lazada best sellers and affiliate commission rates, in
categories that fit the channel (plugs and power strips with มอก., breakers/RCBO, LED, solar lights, fans, energy meters,
smart plugs, chargers, tools...). Prefer items that are cheap (impulse buy, roughly 100-600 baht), solve a problem a lesson
can show, have high sales counts and good reviews, and are safe and certified. Also research selling techniques that work for
Thai affiliate short videos (hooks, demo formats, pinning the basket, comment replies, posting times, live), with sources.
Read products/products.json first and do not repeat products already there.
Write research/products-${d}.json:
{"products":[{"id":"short-kebab-case-english","name":"Thai product name as listed","why":"why it sells, with numbers if found",
"priceRange":"e.g. 199-329 บาท","commission":"e.g. Shopee 7-10%","problem":"the problem a clip can show","features":["..."],
"fitTopic":"which clip topic leads to it","sources":["urls"]}]}  (8-12 products, best first)
and research/selling-tips.md (Thai, short bullet points, each with its source link).
Never invent sales numbers: write "ไม่พบตัวเลข" when a source does not give one.
Finish by printing the line: saved research/products-${d}.json`;
    }
    case 'captions':
      return `${BRIEF}
Write the post texts for the clip clips/${a.clipId}/clip.json and save them as clips/${a.clipId}/captions.json:
{"youtube":{"title":"max 90 characters, Thai, curiosity + keyword, ends with #shorts","description":"2-4 short lines"},
"tiktok":"1-2 lines, a question that makes people comment","facebook":"2-4 lines, conversational",
"instagram":"2-4 lines + call to save the clip","hashtags":["#ไฟแลบ", "5-8 relevant Thai/English tags"]}
Thai language, same voice as the clip. No links, no prices, no claims that are not in the clip (links are added automatically).
Finish by printing the line: saved clips/${a.clipId}/captions.json`;
    default:
      throw new Error(`no prompt for ${step.op}`);
  }
}

export function stepCommand(step: Step, opt: {ttsEngine: string; writer: Writer | null}): string[] {
  const a = step.args;
  const id = String(a.clipId ?? '');
  if (step.op === 'stock') return npm('stock', id);
  if (step.op === 'photos') return tsx('scripts/scene-photos.ts', id);
  if (step.op === 'voicefix') return tsx('scripts/voicecheck.ts', id, '--fix');
  if (step.op === 'leadin') return tsx('scripts/leadin.ts', id, '1.0');
  if (step.op === 'render') return npm('render', id);
  if (step.op === 'tts') return npm('tts', id, ...(opt.ttsEngine ? ['--engine', opt.ttsEngine] : []));
  if (step.op === 'research' && !hasClaudeCli()) throw new Error('รีเสิร์ชต้องใช้ Claude Code (คำสั่ง claude) บนเครื่องนี้');
  if (!opt.writer) throw new Error('ไม่มีทั้ง ANTHROPIC_API_KEY และ Claude Code (คำสั่ง claude) บนเครื่องนี้');
  // Research needs the web: only Claude Code (web search on the owner's Claude login) does that step.
  if (step.op === 'research') return claude(claudePrompt(step), 'Read,Write,Glob,Grep,WebSearch,WebFetch');
  if (opt.writer === 'claude-code') return claude(claudePrompt(step));
  if (step.op === 'ideas') return npm('ideas', String(a.count), String(a.sellRatio ?? 0));
  if (step.op === 'script') return npm('script', String(a.file), String(a.n));
  if (step.op === 'captions') return npm('captions', id);
  return npm('revise', id, String(a.comments));
}

// Pictures + voice + render for one clip. The cartoon template (all clips since 11 Dec) finds its photos with
// scene-photos.ts and runs the voice standard (pacing fix + 1 s lead-in) before rendering; classic clips use stock.ts.
function productionSteps(clipId: string, revised = false): Step[] {
  const cartoon = (readClipFile(clipId) as any)?.template === 'cartoon';
  return [
    cartoon ? {label: revised ? 'หาภาพประกอบ (ฉากใหม่)' : 'หาภาพประกอบ', op: 'photos', args: {clipId}} : {label: 'หาภาพ stock', op: 'stock', args: {clipId}},
    {label: revised ? 'ทำเสียงพากย์ (ประโยคที่แก้)' : 'ทำเสียงพากย์', op: 'tts', args: {clipId}},
    ...(cartoon
      ? ([
          {label: 'ปรับจังหวะเสียงตามมาตรฐาน', op: 'voicefix', args: {clipId}},
          {label: 'เว้นช่วงเงียบต้นคลิป 1 วินาที', op: 'leadin', args: {clipId}},
        ] as Step[])
      : []),
    {label: 'เรนเดอร์วิดีโอ', op: 'render', args: {clipId}},
    {label: 'เขียนแคปชันทุกแพลตฟอร์ม', op: 'captions', args: {clipId}},
  ];
}

export function planSteps(kind: string, p: Record<string, any>): Step[] {
  const clipId = p.clipId as string;
  switch (kind) {
    case 'ideas':
      return [{label: 'Claude เสนอไอเดีย', op: 'ideas', args: {count: p.count ?? 10, sellRatio: p.sellRatio ?? 0}}];
    case 'script':
      return [{label: 'Claude เขียนสคริปต์', op: 'script', args: {file: p.file, n: p.n}}];
    case 'produce':
      return productionSteps(clipId);
    case 'captions':
      return [{label: 'เขียนแคปชันทุกแพลตฟอร์ม', op: 'captions', args: {clipId}}];
    case 'research':
      return [{label: 'Claude ค้นสินค้าขายดี + เทคนิคขาย', op: 'research', args: {}}];
    case 'revise':
      return [{label: 'Claude แก้สคริปต์ตามคอมเมนต์', op: 'revise', args: {clipId, comments: p.comments}}, ...productionSteps(clipId, true)];
    default:
      return [{label: 'เรนเดอร์วิดีโอ', op: 'render', args: {clipId}}];
  }
}

// The most useful line of a failed step, e.g. "Gemini TTS 429: ... limit: 10 requests per day".
export function lastError(log: string) {
  const lines = log.trim().split('\n').reverse();
  const line = lines.find((l) => /error/i.test(l) && !/^\s+at /.test(l)) ?? lines.find((l) => l.trim() && !/^\s+at |^Node\.js /.test(l));
  return line ? `: ${line.replace(/^\s*(Error:\s*)?/, '').slice(0, 300)}` : '';
}
