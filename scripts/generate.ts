// Steps 1, 3 and 5 of the pipeline, driven by Claude.
//   npx tsx scripts/generate.ts ideas [count]          -> ideas/ideas-<date>.json (step 1)
//   npx tsx scripts/generate.ts script <ideas.json> <n> -> clips/<id>/clip.json  (step 3)
//   npx tsx scripts/generate.ts revise <clipId> "<comments>" -> rewrites clips/<id>/clip.json (step 5)
// Needs ANTHROPIC_API_KEY in the environment.
import Anthropic from '@anthropic-ai/sdk';
import {zodOutputFormat} from '@anthropic-ai/sdk/helpers/zod';
import {z} from 'zod/v4';
import fs from 'node:fs';
import path from 'node:path';
import {clipSchema} from '../src/schema';

const MODEL = 'claude-opus-5-5';
const client = new Anthropic();
const root = path.resolve(import.meta.dirname, '..');

const CHANNEL_BRIEF = fs.readFileSync(path.join(root, 'prompts/channel-brief.md'), 'utf8');

const ideaSchema = z.object({
  ideas: z.array(
    z.object({
      id: z.string().describe('short kebab-case slug in English'),
      title: z.string().describe('Thai clip title'),
      style: z.string().describe('one of the 6 channel styles, e.g. "1. คำนวณให้ดู"'),
      pillar: z.enum(['ไฟฟ้าในบ้าน', 'โซลาร์เซลล์']),
      kind: z.enum(['edu', 'sell']).describe('edu = pure knowledge clip, sell = lesson that leads to one catalog product'),
      productId: z.string().optional().describe('for sell ideas: the id of the product in products/products.json'),
      hook: z.string().describe('what is on screen and said in the first 3 seconds'),
      outline: z.array(z.string()).describe('4-6 beats of the clip in Thai'),
      realFootage: z.string().describe('the one real shot the person must provide'),
      whyNow: z.string().describe('one line on why viewers care'),
    }),
  ),
});

const pastTitles = () =>
  fs.existsSync(path.join(root, 'clips'))
    ? fs
        .readdirSync(path.join(root, 'clips'))
        .map((d) => path.join(root, 'clips', d, 'clip.json'))
        .filter((p) => fs.existsSync(p))
        .map((p) => JSON.parse(fs.readFileSync(p, 'utf8')).title as string)
    : [];

async function ask<T extends z.ZodType>(schema: T, prompt: string): Promise<z.infer<T>> {
  const res = await client.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    output_config: {effort: 'high', format: zodOutputFormat(schema)},
    system: CHANNEL_BRIEF,
    messages: [{role: 'user', content: prompt}],
  });
  if (res.stop_reason === 'refusal') throw new Error('Claude declined this request');
  if (!res.parsed_output) throw new Error(`No parsable output (stop_reason=${res.stop_reason})`);
  console.error(`tokens in=${res.usage.input_tokens} out=${res.usage.output_tokens}`);
  return res.parsed_output;
}

const products = () => {
  try {
    return (JSON.parse(fs.readFileSync(path.join(root, 'products/products.json'), 'utf8')).products ?? []).filter((p: any) => p.active !== false && !p.candidate);
  } catch {
    return [];
  }
};

async function ideas(count: number, sellRatio = 0) {
  const sell = Math.round(count * sellRatio);
  const catalog = products();
  const sellRule = sell && catalog.length
    ? `Exactly ${sell} of them are selling clips (kind "sell"): a useful electrical lesson that naturally leads to ONE of these products
(set productId; teach first, sell second; never invent specs, prices or certifications):\n${JSON.stringify(catalog, null, 1)}\nThe rest are kind "edu".`
    : 'All of them are kind "edu".';
  const out = await ask(
    ideaSchema,
    `Propose ${count} new clip ideas. Rotate through all 6 styles and mix both pillars.\n${sellRule}
Do not repeat or closely resemble these existing clips:\n${pastTitles().map((t) => `- ${t}`).join('\n') || '(none yet)'}`,
  );
  fs.mkdirSync(path.join(root, 'ideas'), {recursive: true});
  const file = path.join(root, 'ideas', `ideas-${new Date().toISOString().slice(0, 10)}.json`);
  fs.writeFileSync(file, JSON.stringify(out, null, 2));
  out.ideas.forEach((i, n) => console.log(`${n + 1}. [${i.style}] ${i.title}\n   hook: ${i.hook}\n   ต้องถ่าย: ${i.realFootage}`));
  console.log(`\nsaved ${file}`);
}

async function script(ideasFile: string, n: number) {
  const idea = JSON.parse(fs.readFileSync(ideasFile, 'utf8')).ideas[n - 1];
  const example = fs.readFileSync(path.join(root, 'clips/ac-cost/clip.json'), 'utf8');
  const clip = await ask(
    clipSchema,
    `Write the full clip spec for this idea:\n${JSON.stringify(idea, null, 2)}\n
Here is an approved clip spec to match in tone, length and structure:\n${example}`,
  );
  save(clip);
}

const captionsSchema = z.object({
  youtube: z.object({title: z.string().describe('max 90 characters, Thai, curiosity + keyword, ends with #shorts'), description: z.string().describe('2-4 short lines')}),
  tiktok: z.string().describe('1-2 lines, a question that makes people comment'),
  facebook: z.string().describe('2-4 lines, conversational'),
  instagram: z.string().describe('2-4 lines + call to save the clip'),
  hashtags: z.array(z.string()).describe('#ไฟแลบ + 5-8 relevant tags'),
});

async function captions(id: string) {
  const clip = fs.readFileSync(path.join(root, 'clips', id, 'clip.json'), 'utf8');
  const out = await ask(
    captionsSchema,
    `Write the post texts for this clip, Thai, same voice as the clip. No links, no prices, no claims that are not in the clip
(links are added automatically):\n${clip}`,
  );
  fs.writeFileSync(path.join(root, 'clips', id, 'captions.json'), JSON.stringify(out, null, 2));
  console.log(`saved clips/${id}/captions.json`);
}

async function revise(id: string, comments: string) {
  const file = path.join(root, 'clips', id, 'clip.json');
  const current = fs.readFileSync(file, 'utf8');
  const clip = await ask(
    clipSchema,
    `Here is the current clip spec:\n${current}\n
The channel owner reviewed the rendered clip and left these comments (timestamps refer to the video):\n${comments}\n
Return the full revised spec. Change only what the comments ask for, plus anything that must change with it
(narration, subtitles, factChecks). Keep every other scene exactly as it is, including audio and duration fields
of scenes whose narration did not change; drop audio and duration from scenes whose narration changed.`,
  );
  fs.copyFileSync(file, file.replace(/\.json$/, `.${Date.now()}.bak.json`));
  save(clip);
}

function save(clip: z.infer<typeof clipSchema>) {
  const dir = path.join(root, 'clips', clip.id);
  fs.mkdirSync(dir, {recursive: true});
  fs.writeFileSync(path.join(dir, 'clip.json'), JSON.stringify(clip, null, 2));
  console.log(`saved clips/${clip.id}/clip.json`);
  console.log('ตรวจตัวเลขเหล่านี้ก่อนอนุมัติ:');
  clip.factChecks.forEach((f) => console.log(`- ${f.claim}  (${f.source})`));
}

const [cmd, a, b] = process.argv.slice(2);
if (cmd === 'ideas') await ideas(Number(a ?? 10), Number(b ?? 0));
else if (cmd === 'captions') await captions(a);
else if (cmd === 'script') await script(a, Number(b));
else if (cmd === 'revise') await revise(a, b);
else console.log('usage: ideas [count] [sellRatio] | captions <clipId> | script <ideas.json> <n> | revise <clipId> "<comments>"');
