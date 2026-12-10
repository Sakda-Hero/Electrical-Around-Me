// Thai voiceover for a clip, one audio file per scene.
//   npx tsx scripts/tts.ts <clipId> [--engine gemini|botnoi|edge|azure|chirp] [--narrator NAME] [--asker NAME]
//
// Without --engine: gemini if GEMINI_API_KEY is set, else azure if AZURE_SPEECH_KEY is set, else edge.
// gemini: see below. Free tier in Google AI Studio (no card), Thai supported on gemini-3.8-flash-tts.
// edge: the Azure Thai neural voices through Microsoft Edge's read-aloud service, no key. Unofficial and
//   can stop working without notice; needs the `edge-tts` CLI (pip install edge-tts) and speech.platform.bing.com.
// azure: Azure AI Speech neural voices, Thai female asker (Premwadee) and male narrator (Niwat).
//   Needs AZURE_SPEECH_KEY and AZURE_SPEECH_REGION (e.g. southeastasia). Free tier F0: 0.5M characters/month.
// gemini: Gemini 3.8 Flash TTS with a style direction, so the voice sounds like a person
//   talking rather than reading. Needs GEMINI_API_KEY (Google AI Studio). ~$0.01 per 30 s clip.
// botnoi: Botnoi Voice V4 (api-voice.botnoi.ai), Thai voices made for Thai. Needs BOTNOI_API_KEY.
//   Speaker ids from GET /openapi/v1/get_speaker_data_v4; override with BOTNOI_ASKER / BOTNOI_NARRATOR or
//   --asker / --narrator. Defaults: asker 1 (Fommy, female), narrator 10 (Nick, male).
//   Costs 0.2 points per letter; new accounts get 2,000 free points (a 30 s clip is about 100 points).
//   The audio comes back as a link on botnoi-dictionary.s3.amazonaws.com.
// chirp: Google Cloud Chirp 3 HD, no style control. Needs GOOGLE_TTS_API_KEY. Free up to 1M chars/month.
//
// Writes public/clips/<id>/audio/*.mp3 and fills `audio` + `duration` in clip.json.
// Only scenes without audio are voiced, so a revision re-voices just the changed sentences.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {parseArgs} from 'node:util';
import {pronounce} from './pronounce';
import {phrases, GAP, SLOW} from './pacing';

const root = path.resolve(import.meta.dirname, '..');
const {values: opt, positionals} = parseArgs({
  allowPositionals: true,
  options: {
    engine: {type: 'string'},
    narrator: {type: 'string'},
    asker: {type: 'string'},
  },
});
const id = positionals[0];
if (!id) {
  console.error('usage: npx tsx scripts/tts.ts <clipId> [--engine gemini|botnoi|edge|azure|chirp] [--narrator NAME] [--asker NAME]');
  process.exit(1);
}

// Voice direction for engines that take a prompt (Gemini). Same text as "Prompt 2" in prompts/voice-guide.md.
// Botnoi takes no prompt; for it the same goals are reached by pronounce.ts (word readings) and pacing.ts
// (phrase-by-phrase synthesis, fixed pauses, slower numbers and terms).
const DIRECTION =
  'You are the voice of "FaiLab Engineer", a friendly Thai electrical engineer in his late twenties, explaining ' +
  'electricity to a neighbour. Speak natural, everyday Central Thai, not a news reader and not an advert. ' +
  'Warm and confident, a light smile in the voice, relaxed conversational pace. Read the text exactly as written. ' +
  'Slow down slightly on numbers, units and technical terms and stress the number itself. ' +
  'Questions to the viewer go up at the end and sound genuinely curious. ' +
  'Thai tones exactly as spoken in daily life (วัตต์ is said หวัด). Numbers are already written as Thai words.';
const STYLE = {
  narrator: DIRECTION,
  asker:
    'A curious Thai woman in her late twenties asking a genuine question she has always wondered about. ' +
    'Natural, a little surprised, everyday spoken Thai. Read the text exactly as written.',
};

const VOICES = {
  edge: {narrator: opt.narrator ?? 'th-TH-NiwatNeural', asker: opt.asker ?? 'th-TH-PremwadeeNeural'},
  azure: {narrator: opt.narrator ?? 'th-TH-NiwatNeural', asker: opt.asker ?? 'th-TH-PremwadeeNeural'},
  gemini: {narrator: opt.narrator ?? 'Charon', asker: opt.asker ?? 'Kore'},
  botnoi: {
    narrator: opt.narrator ?? process.env.BOTNOI_NARRATOR ?? '10',
    asker: opt.asker ?? process.env.BOTNOI_ASKER ?? '1',
  },
  chirp: {narrator: opt.narrator ?? 'th-TH-Chirp3-HD-Charon', asker: opt.asker ?? 'th-TH-Chirp3-HD-Kore'},
};

async function gemini(text: string, role: 'narrator' | 'asker', out: string) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set');
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', 'x-goog-api-key': key},
    body: JSON.stringify({
      model: 'gemini-3.8-flash-tts',
      input: [
        {
          type: 'user_input',
          content: [{type: 'text', text, annotations: [{type: 'speech_metadata', style: STYLE[role]}]}],
        },
      ],
      response_format: {type: 'audio'},
      generation_config: {speech_config: [{voice: VOICES.gemini[role]}]},
    }),
  });
  if (!res.ok) throw new Error(`Gemini TTS ${res.status}: ${await res.text()}`);
  // The audio arrives as base64 WAV somewhere in the output items; find the first audio payload.
  const body = await res.json();
  const b64 = findAudio(body);
  if (!b64) throw new Error(`No audio in Gemini response: ${JSON.stringify(body).slice(0, 500)}`);
  const wav = out.replace(/\.mp3$/, '.wav');
  fs.writeFileSync(wav, Buffer.from(b64, 'base64'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-ar', '48000', '-b:a', '160k', out]);
  fs.unlinkSync(wav);
}

function findAudio(node: unknown): string | undefined {
  if (!node || typeof node !== 'object') return undefined;
  const o = node as Record<string, unknown>;
  const mime = (o.mime_type ?? o.mimeType) as string | undefined;
  if (typeof o.data === 'string' && (!mime || mime.startsWith('audio'))) return o.data;
  for (const v of Object.values(o)) {
    const hit = findAudio(v);
    if (hit) return hit;
  }
  return undefined;
}

// Azure has no free-text style prompt for Thai voices; pace and pitch are set with SSML prosody instead.
const PROSODY = {narrator: {rate: '+8%', pitch: '+0%'}, asker: {rate: '+4%', pitch: '+2%'}};
const xml = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

async function azure(text: string, role: 'narrator' | 'asker', out: string) {
  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;
  if (!key || !region) throw new Error('AZURE_SPEECH_KEY and AZURE_SPEECH_REGION must be set');
  // Script pause tags (<short pause>, <long pause>) become SSML breaks; everything else is escaped.
  const body = text
    .split(/(<[^>]+>)/)
    .map((part) =>
      part.startsWith('<') ? `<break time="${/long/.test(part) ? 600 : 300}ms"/>` : xml(part),
    )
    .join('');
  const {rate, pitch} = PROSODY[role];
  const ssml =
    `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="th-TH">` +
    `<voice name="${VOICES.azure[role]}"><prosody rate="${rate}" pitch="${pitch}">${body}</prosody></voice></speak>`;
  const res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': key,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'audio-48khz-192kbitrate-mono-mp3',
      'User-Agent': 'clip-studio',
    },
    body: ssml,
  });
  if (!res.ok) throw new Error(`Azure TTS ${res.status}: ${await res.text()}`);
  fs.writeFileSync(out, Buffer.from(await res.arrayBuffer()));
}

// Edge read-aloud takes plain text only (no SSML), so pause tags become a comma.
async function edge(text: string, role: 'narrator' | 'asker', out: string) {
  // edge-tts takes pitch in Hz, not percent.
  const pitch = role === 'asker' ? '+5Hz' : '+0Hz';
  execFileSync('edge-tts', [
    '--voice', VOICES.edge[role],
    `--rate=${PROSODY[role].rate}`,
    `--pitch=${pitch}`,
    '--text', text.replace(/<[^>]+>/g, ', '),
    '--write-media', out,
  ]);
}

async function botnoi(text: string, role: 'narrator' | 'asker', out: string, speed = 1) {
  const key = process.env.BOTNOI_API_KEY;
  if (!key) throw new Error('BOTNOI_API_KEY is not set');
  // V4 has its own sound tags in [brackets]; our <pause> tags become a comma.
  const body = JSON.stringify({
    text: text.replace(/\s*<[^>]+>\s*/g, ', '),
    speaker: VOICES.botnoi[role],
    volume: 100,
    speed,
    type_media: 'mp3',
    save_file: 'true',
    language: 'th',
  });
  for (let attempt = 1; ; attempt++) {
    const res = await fetch('https://api-voice.botnoi.ai/openapi/v1/generate_audio_v4', {
      method: 'POST',
      headers: {'Content-Type': 'application/json', 'Botnoi-Token': key},
      body,
    });
    // 429/503: one call at a time per key, or the engine is busy (no points taken). Wait and retry.
    if ((res.status === 429 || res.status === 503) && attempt < 5) {
      await new Promise((r) => setTimeout(r, Number(res.headers.get('retry-after') ?? 5) * 1000));
      continue;
    }
    if (!res.ok) throw new Error(`Botnoi TTS ${res.status}: ${await res.text()}`);
    const {audio_url, point} = (await res.json()) as {audio_url: string; point: number};
    const audio = await fetch(audio_url);
    if (!audio.ok) throw new Error(`Botnoi audio download ${audio.status} from ${new URL(audio_url).host}`);
    fs.writeFileSync(out, Buffer.from(await audio.arrayBuffer()));
    console.log(`  botnoi points left: ${point}`);
    return;
  }
}

async function chirp(text: string, role: 'narrator' | 'asker', out: string) {
  const key = process.env.GOOGLE_TTS_API_KEY;
  if (!key) throw new Error('GOOGLE_TTS_API_KEY is not set');
  const res = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${key}`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      // Chirp has no pause tags; drop them.
      input: {text: text.replace(/<[^>]+>/g, ' ')},
      voice: {languageCode: 'th-TH', name: VOICES.chirp[role]},
      audioConfig: {audioEncoding: 'MP3', sampleRateHertz: 48000},
    }),
  });
  if (!res.ok) throw new Error(`Chirp TTS ${res.status}: ${await res.text()}`);
  const {audioContent} = (await res.json()) as {audioContent: string};
  fs.writeFileSync(out, Buffer.from(audioContent, 'base64'));
}

const file = path.join(root, 'clips', id, 'clip.json');
const clip = JSON.parse(fs.readFileSync(file, 'utf8'));
fs.mkdirSync(path.join(root, 'public', 'clips', id, 'audio'), {recursive: true});
opt.engine ??= process.env.GEMINI_API_KEY ? 'gemini' : process.env.AZURE_SPEECH_KEY ? 'azure' : 'edge';
const engine = {gemini, botnoi, edge, azure, chirp}[opt.engine as 'gemini' | 'botnoi' | 'edge' | 'azure' | 'chirp'];
if (!engine) throw new Error(`unknown engine ${opt.engine}`);
console.log(`engine: ${opt.engine}`);

// Each scene is voiced phrase by phrase (see scripts/pacing.ts): every phrase's edge silence is trimmed and
// the phrases are joined with fixed pauses, so numbers and terms never run together. The phrase timings are
// saved as `cues`, so the speech bubble shows exactly the phrase being spoken.
const tmp = fs.mkdtempSync(path.join(root, '.tts-'));
const ff = (args: string[]) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args]);
const dur = (f: string) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim());
const TRIM = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.06,areverse';

let chars = 0;
for (const [i, scene] of clip.scenes.entries()) {
  if (scene.audio) continue;
  const role = scene.voice === 'asker' ? 'asker' : 'narrator';
  const list = phrases(scene.narration);
  const pieces: string[] = [];
  const cues: {text: string; start: number; end: number}[] = [];
  let t = 0;
  for (const [j, ph] of list.entries()) {
    const text = pronounce(ph.text);
    chars += text.length;
    const rawF = path.join(tmp, `s${i}-${j}.mp3`);
    await engine(text, role, rawF, ph.slow ? SLOW : 1);
    const wav = path.join(tmp, `s${i}-${j}.wav`);
    ff(['-i', rawF, '-af', TRIM, '-ar', '48000', '-ac', '1', wav]);
    const d = dur(wav);
    cues.push({text: ph.text, start: Math.round(t * 100) / 100, end: Math.round((t + d) * 100) / 100});
    pieces.push(wav);
    t += d;
    if (ph.gapAfter > 0) {
      const sil = path.join(tmp, `s${i}-${j}-gap.wav`);
      ff(['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono', '-t', String(ph.gapAfter), sil]);
      pieces.push(sil);
      t += ph.gapAfter;
    }
  }
  const listF = path.join(tmp, `s${i}.txt`);
  fs.writeFileSync(listF, pieces.map((p) => `file '${p}'`).join('\n'));
  const rel = `clips/${id}/audio/s${i + 1}-${Date.now()}.mp3`;
  const abs = path.join(root, 'public', rel);
  ff(['-f', 'concat', '-safe', '0', '-i', listF, '-ar', '48000', '-b:a', '160k', abs]);
  scene.audio = rel;
  scene.cues = cues;
  scene.duration = Math.round((dur(abs) + GAP.scene) * 100) / 100; // breath between scenes
  console.log(`scene ${i + 1} (${role}): ${scene.duration}s, ${list.length} phrases: ${list.map((p) => p.text).join(' | ')}`);
}
fs.rmSync(tmp, {recursive: true, force: true});

fs.writeFileSync(file, JSON.stringify(clip, null, 2));
const total = clip.scenes.reduce((a: number, s: {duration?: number}) => a + (s.duration ?? 0), 0);
console.log(`voiced ${chars} characters with ${opt.engine}; clip length ${total.toFixed(1)}s`);
