// What each pipeline step runs. Shared by the in-process runner (jobs.ts) and the remote worker (worker/index.ts),
// so a job queued on the hosted dashboard runs exactly like one started locally.
//
// The writing steps (ideas / script / revise) run either through the repo's API script (ANTHROPIC_API_KEY)
// or through Claude Code on the machine (`claude -p`, uses the person's Claude login).
import {spawnSync} from 'node:child_process';
import {withStdin, type Cmd} from './spawn';

export type Op = 'ideas' | 'script' | 'stock' | 'tts' | 'render' | 'revise';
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

// Claude Code may only read and write files, and run the schema check. No network, no other commands.
// The prompt goes over stdin (see spawn.ts).
const claude = (prompt: string) =>
  withStdin([
  process.env.CLAUDE_BIN ?? 'claude',
  '-p',
  '--permission-mode',
  'acceptEdits',
  '--allowedTools',
  'Read,Write,Edit,Glob,Grep,Bash(npx tsx scripts/check-clip.ts:*)',
  ], prompt);

const BRIEF = 'Follow prompts/channel-brief.md exactly (it is the channel rulebook).';

function claudePrompt(step: Step): string {
  const a = step.args;
  const date = new Date().toISOString().slice(0, 10);
  switch (step.op) {
    case 'ideas':
      return `${BRIEF}
Propose ${a.count} new clip ideas for this channel. Rotate through all 6 styles and mix both pillars.
Do not repeat or closely resemble the titles in clips/*/clip.json or in earlier ideas/*.json files.
Write them to ideas/ideas-${date}.json (if that file exists, use ideas-${date}-2.json, -3 ...) as JSON:
{"ideas":[{"id":"short-kebab-case-english","title":"Thai title","style":"e.g. 1. คำนวณให้ดู","pillar":"ไฟฟ้าในบ้าน or โซลาร์เซลล์",
"hook":"what is on screen and said in the first 3 seconds","outline":["4-6 beats in Thai"],"realFootage":"the one real shot the owner must provide","whyNow":"one line"}]}
Finish by printing the line: saved ideas/<file name>`;
    case 'script':
      return `${BRIEF}
Write the full clip spec for idea number ${a.n} in ${a.file}.
The format is clipSchema in src/schema.ts. Match clips/ac-cost/clip.json (an approved clip) in tone, length and structure.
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
    default:
      throw new Error(`no prompt for ${step.op}`);
  }
}

export function stepCommand(step: Step, opt: {ttsEngine: string; writer: Writer | null}): Cmd {
  const a = step.args;
  const id = String(a.clipId ?? '');
  if (step.op === 'stock') return npm('stock', id);
  if (step.op === 'render') return npm('render', id);
  if (step.op === 'tts') return npm('tts', id, ...(opt.ttsEngine ? ['--engine', opt.ttsEngine] : []));
  if (!opt.writer) throw new Error('ไม่มีทั้ง ANTHROPIC_API_KEY และ Claude Code (คำสั่ง claude) บนเครื่องนี้');
  if (opt.writer === 'claude-code') return claude(claudePrompt(step));
  if (step.op === 'ideas') return npm('ideas', String(a.count));
  if (step.op === 'script') return npm('script', String(a.file), String(a.n));
  return withStdin(npm('revise', id, '-'), String(a.comments));
}

export function planSteps(kind: string, p: Record<string, any>): Step[] {
  const clipId = p.clipId as string;
  switch (kind) {
    case 'ideas':
      return [{label: 'Claude เสนอไอเดีย', op: 'ideas', args: {count: p.count ?? 10}}];
    case 'script':
      return [{label: 'Claude เขียนสคริปต์', op: 'script', args: {file: p.file, n: p.n}}];
    case 'produce':
      return [
        {label: 'หาภาพ stock', op: 'stock', args: {clipId}},
        {label: 'ทำเสียงพากย์', op: 'tts', args: {clipId}},
        {label: 'เรนเดอร์วิดีโอ', op: 'render', args: {clipId}},
      ];
    case 'revise':
      return [
        {label: 'Claude แก้สคริปต์ตามคอมเมนต์', op: 'revise', args: {clipId, comments: p.comments}},
        {label: 'หาภาพ stock (ฉากใหม่)', op: 'stock', args: {clipId}},
        {label: 'ทำเสียงพากย์ (ประโยคที่แก้)', op: 'tts', args: {clipId}},
        {label: 'เรนเดอร์วิดีโอ', op: 'render', args: {clipId}},
      ];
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
