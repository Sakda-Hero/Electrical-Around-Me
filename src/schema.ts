import {z} from 'zod/v4';

// One clip = a list of scenes. Claude writes this JSON; the person edits it through comments.
// Every scene has `narration` (Thai voiceover text, also used for subtitles).

const base = {
  narration: z.string(),
  // Cartoon template only: what the scientist host does in this scene (defaults per scene type).
  pose: z.enum(['idle', 'talk', 'present', 'point', 'think', 'idea', 'shock', 'scared', 'happy', 'proud', 'thumbs', 'wave', 'warn', 'confused', 'shrug', 'sad', 'angry', 'laugh', 'worried', 'holdBulb', 'holdPlug', 'chart', 'curious', 'surprised', 'pointUp', 'presentSide', 'holdMeter', 'facepalm', 'screwdriver', 'pliers', 'ladder', 'fixLight', 'cutWire', 'fixLamp', 'panel', 'panelCheck', 'panelFix', 'socket', 'carryLadder', 'toolbox', 'cables']).optional(),
  // Two voices hold attention better than one on simple messages: the "asker" voices hooks and myths,
  // the "narrator" explains. Calculation-heavy scenes should stay with one narrator.
  voice: z.enum(['narrator', 'asker']).default('narrator'),
  // Cartoon template, changfai host: what he does during the scene, in order (owner, 16 Dec 2026: "not a
  // stiff talking head, he should act things out"). Each act starts `at` seconds into the scene (or when
  // the voice reaches phrase `cue`), switches to `pose` with a little hop, and walks him `dx`/`dy` px from his spot.
  acts: z.array(z.object({at: z.number().optional(), cue: z.union([z.number(), z.string()]).optional(), pose: z.string(), dx: z.number().default(0), dy: z.number().default(0)})).optional(),
  // Step sticker on the board's top-right corner for step-by-step explainers, e.g. "ขั้น 2/4 · ดูวัตต์".
  stepTag: z.string().optional(),
  // Lights-out: the whole frame goes dark from `dark` seconds (blackout scenes); the host carries a torch.
  dark: z.union([z.number(), z.string()]).optional(),
  // Seconds. Filled in by the TTS step from the real audio length; estimated if absent.
  duration: z.number().optional(),
  // Path under public/ to this scene's voice file, filled in by the TTS step.
  audio: z.string().optional(),
  // Phrase timings in the scene's audio (seconds), filled in by the TTS step; drive the speech bubble.
  cues: z.array(z.object({text: z.string(), start: z.number(), end: z.number()})).optional(),
  // Cartoon template: a real photo behind the whole scene that matches its situation (bedroom at night, a
  // rooftop with solar panels...), and a real photo of the example or demonstration the narration talks about,
  // shown as a polaroid. Both come from a commercially usable licence (Pixabay Content License) and are
  // fetched by scripts/scene-photos.ts from bgQuery / photoQuery; credits go to CREDITS.md.
  bgQuery: z.string().optional(),
  photoQuery: z.string().optional(),
  photoLabel: z.string().optional(),
  bg: z.object({src: z.string(), credit: z.string()}).optional(),
  photo: z.object({src: z.string(), credit: z.string()}).optional(),
  // Cartoon template: a shoppable product card that slides in over the board (affiliate / TikTok Shop item).
  // `image` is a product photo under public/ the owner is allowed to use (from the shop's own listing);
  // without it a drawn icon is shown. `at` = seconds into the scene.
  product: z
    .object({name: z.string(), note: z.string().optional(), image: z.string().optional(), icon: z.enum(['fan', 'plug', 'bulb', 'meter']).default('fan'), at: z.number().default(1), pos: z.enum(['board', 'top']).optional()})
    .optional(),
  // A reaction face that pops in over the scene to mirror what the viewer should feel
  // (puzzled at a question, shocked at a big number, "aha" at a tip). Photo under public/, cropped square
  // on the face; `at` is seconds into the scene. `credit` keeps the stock source for the post caption.
  reaction: z
    .object({
      src: z.string(),
      mood: z.enum(['puzzled', 'shocked', 'idea', 'ok', 'pointing']),
      at: z.number().default(0.2),
      side: z.enum(['left', 'right']).default('left'),
      credit: z.string().optional(),
    })
    .optional(),
};

export const sceneSchema = z.discriminatedUnion('type', [
  // Big number or question on the first frame (the 3-second hook).
  z.object({type: z.literal('hook'), big: z.string(), sub: z.string().optional(), ...base}),
  // Real footage / screenshot / stock / AI image. If src is missing, a placeholder tells the person what to shoot.
  z.object({
    type: z.literal('media'),
    src: z.string().optional(),
    need: z.string(), // what the image should show, e.g. "screenshot of the inverter production graph"
    real: z.boolean().default(false), // true = must be the person's own footage (channel originality)
    // For real=false: English keywords to find a licensed stock photo on Magnific/Freepik,
    // and a fallback prompt to generate an illustration on Magnific if stock has nothing fitting.
    stockQuery: z.string().optional(),
    aiPrompt: z.string().optional(),
    // Stock photographer and page ("Name / Pexels https://..."), filled in by scripts/stock.ts.
    credit: z.string().optional(),
    caption: z.string().optional(),
    // Cartoon template: a drawn illustration from src/cartoon/Art.tsx instead of a photo.
    art: z.enum(['ac-bedroom', 'energy-label', 'solar-roof', 'fridge', 'breaker', 'meter', 'bill', 'power-strip', 'water-heater', 'fan']).optional(),
    artText: z.string().optional(), // text written on the illustration, e.g. the AC size
    // Cartoon template, real photo: width/height of the photo, and marks in the photo's 0..1 coordinates.
    // blur = hide a brand name or logo; box = circle what to read, with an arrow and label from `at` seconds.
    aspect: z.number().optional(),
    zoom: z.number().optional(), // how far the camera eases in on the first box (1 = no zoom)
    marks: z
      .array(
        z.object({
          type: z.enum(['blur', 'box']),
          x: z.number(),
          y: z.number(),
          w: z.number(),
          h: z.number(),
          at: z.number().default(0),
          label: z.string().optional(),
          labelSide: z.enum(['top', 'bottom']).optional(),
        }),
      )
      .optional(),
    ...base,
  }),
  // A number that counts up, for calculation reveals.
  z.object({
    type: z.literal('counter'),
    to: z.number(),
    decimals: z.number().default(0),
    prefix: z.string().default(''),
    suffix: z.string().default(''),
    label: z.string(),
    ...base,
  }),
  // Calculation steps that appear one by one.
  z.object({type: z.literal('calc'), lines: z.array(z.string()).min(1).max(5), ...base}),
  // Myth vs fact card.
  z.object({type: z.literal('myth'), myth: z.string(), fact: z.string(), ...base}),
  // Numbered list, items appear one by one.
  z.object({type: z.literal('list'), title: z.string(), items: z.array(z.string()).min(1).max(5), ...base}),
  // Data chart on the board: bars to compare items, or lines over time (src/cartoon/Chart.tsx).
  z.object({
    type: z.literal('chart'),
    kind: z.enum(['bar', 'line']),
    title: z.string(),
    unit: z.string(),
    data: z.array(z.object({label: z.string(), value: z.number(), highlight: z.boolean().optional(), note: z.string().optional()})).optional(),
    x: z.array(z.string()).optional(),
    series: z.array(z.object({name: z.string(), values: z.array(z.number()), dashed: z.boolean().optional()})).optional(),
    decimals: z.number().optional(),
    source: z.string().optional(),
    peak: z.boolean().optional(),
    ...base,
  }),
  // Animated explainer drawn on the board (src/cartoon/Demo.tsx). Step k starts at phrase steps[k] (default k).
  z.object({
    type: z.literal('demo'),
    demo: z.enum(['pv-cell', 'pv-chain', 'day-curve', 'blackout', 'clouds', 'dust', 'shade', 'compass', 'day-vs-use', 'meter-sell', 'payback']),
    title: z.string().optional(),
    params: z.record(z.string(), z.unknown()).optional(),
    steps: z.array(z.union([z.number(), z.string()])).optional(),
    ...base,
  }),
  // Closing question that invites comments.
  z.object({type: z.literal('end'), question: z.string(), ...base}),
]);

export const clipSchema = z.object({
  id: z.string(),
  title: z.string(),
  style: z.string(), // one of the 6 channel styles
  // classic: photos + text cards (first prototype). cartoon: the FaiLab scientist host in his lab.
  template: z.enum(['classic', 'cartoon']).default('classic'),
  // Cartoon template: which host design presents the clip (see src/cartoon/Scientist.tsx LOOKS).
  host: z.enum(['lab', 'prof', 'girl', 'auntie', 'kid', 'engineer', 'curly', 'smart', 'stache', 'bald', 'undercut', 'headlamp', 'chang', 'chibi', 'young', 'failab', 'changfai', 'bot', 'bulb', 'flask']).default('lab'),
  safetyNote: z.boolean().default(false), // show "งานไฟฟ้าควรให้ช่างผู้ชำนาญทำ"
  // Cartoon template retention devices: an open loop promised in the first seconds ("ท้ายคลิป: ...") and the
  // next episode teased on the end screen ("ตอนหน้า: ...").
  teaser: z.string().optional(),
  next: z.string().optional(),
  // Thumbnail shown on the profile grid: the first frames of the video (during the quiet lead-in) and a PNG to
  // upload as the TikTok cover. tag = small label, lines = 1-2 huge headline lines, photos = 1 (or 2 for a VS).
  cover: z.object({tag: z.string(), lines: z.array(z.string()).min(1).max(2), photos: z.array(z.string()).min(1).max(2), labels: z.array(z.string()).optional(), contain: z.boolean().optional()}).optional(),
  // Host acts out the scenes (acts, hops, breathing) instead of standing still; channel banner along the bottom.
  acting: z.boolean().default(false),
  banner: z.boolean().default(false),
  // Product review / basket clip (owner, 18 Dec 2026): draw the shoppable product cards of this clip.
  shop: z.boolean().default(false),
  // Karaoke speech bubble (owner's reference reel, 19 Dec 2026): the whole phrase group is shown, the phrase being
  // spoken sits in a yellow selection box, upcoming phrases are blurred until the voice reaches them.
  karaoke: z.boolean().default(false),
  // Product photos shown whole in the polaroid and basket card (fit, never cropped).
  wholePhotos: z.boolean().default(false),
  // Chapter tabs in place of the plain progress bar ("01 ฮุค · 02 คำนวณ · 03 สรุป"): `scene` = first scene index.
  chapters: z.array(z.object({label: z.string(), scene: z.number()})).optional(),
  scenes: z.array(sceneSchema).min(2),
  // Every number in the clip with where it came from, for the review step.
  factChecks: z.array(z.object({claim: z.string(), source: z.string()})).default([]),
  caption: z.string().default(''),
  hashtags: z.array(z.string()).default([]),
});

export type Scene = z.infer<typeof sceneSchema>;
export type ClipSpec = z.infer<typeof clipSchema>;

export const FPS = 30;

// Thai TTS speaks roughly 13 characters a second; used only until real audio exists.
export const estimateSeconds = (s: Scene) =>
  s.duration ?? Math.max(2, s.narration.replace(/<[^>]+>/g, '').replace(/\s/g, '').length / 13 + 0.4);
