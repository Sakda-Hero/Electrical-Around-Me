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
// botnoi: Botnoi Voice (Thai company, many natural Thai voices). Needs BOTNOI_API_KEY (voice.botnoi.ai ->
//   Developer -> API) and the speaker IDs of the two voices you picked in its voice marketplace:
//   --narrator <id> --asker <id>, or BOTNOI_NARRATOR / BOTNOI_ASKER. New accounts get 2,000 free points;
//   API use costs about 0.1-0.2 point per letter. Needs api-voice.botnoi.ai and the host of the returned audio_url.
// chirp: Google Cloud Chirp 3 HD, no style control. Needs GOOGLE_TTS_API_KEY. Free up to 1M chars/month.
//
// Writes public/clips/<id>/audio/*.mp3 and fills `audio` + `duration` in clip.json.
// Only scenes without audio are voiced, so a revision re-voices just the changed sentences.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {parseArgs} from 'node:util';
import {pronounce} from './pronounce';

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

// Voice direction. Kept short: Gemini reads `text` verbatim and takes delivery from `style`.
const STYLE = {
  narrator:
    'A warm Thai man in his thirties who works with solar systems, explaining to a neighbour over the fence. ' +
    'Conversational and relaxed, not a news announcer or an advert. Brisk but clear pace, a light smile in the voice, ' +
    'slight emphasis on the key numbers.',
  asker:
    'A curious Thai woman in her late twenties asking a genuine question she has always wondered about. ' +
    'Natural, a little surprised, everyday spoken Thai.',
};

const VOICES = {
  edge: {narrator: opt.narrator ?? 'th-TH-NiwatNeural', asker: opt.asker ?? 'th-TH-PremwadeeNeural'},
  azure: {narrator: opt.narrator ?? 'th-TH-NiwatNeural', asker: opt.asker ?? 'th-TH-PremwadeeNeural'},
  gemini: {narrator: opt.narrator ?? 'Charon', asker: opt.asker ?? 'Kore'},
  botnoi: {narrator: opt.narrator ?? process.env.BOTNOI_NARRATOR, asker: opt.asker ?? process.env.BOTNOI_ASKER},
  chirp: {narrator: opt.narrator ?? 'th-TH-Chirp3-HD-Charon', asker: opt.asker ?? 'th-TH-Chirp3-HD-Kore'},
};

async function gemini(text: string, role: 'narrator' | 'asker', out: string, attempt = 0): Promise<void> {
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
  // Free tier allows 3 requests a minute: wait as long as the error asks, then retry.
  if (res.status === 429 && attempt < 5) {
    const msg = await res.text();
    // The daily quota (10 requests on the free tier) resets in hours: give up and let the caller pick --engine edge.
    if (/per day/.test(msg)) throw new Error(`Gemini TTS daily quota used up, try --engine edge: ${msg}`);
    const secs = Number(/retry in (\d+(?:\.\d+)?)s/.exec(msg)?.[1] ?? 30) + 2;
    console.log(`  rate limited, waiting ${secs}s`);
    await new Promise((r) => setTimeout(r, secs * 1000));
    return gemini(text, role, out, attempt + 1);
  }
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

async function botnoi(text: string, role: 'narrator' | 'asker', out: string) {
  const key = process.env.BOTNOI_API_KEY;
  if (!key) throw new Error('BOTNOI_API_KEY is not set');
  const speaker = VOICES.botnoi[role];
  if (!speaker) throw new Error(`Pick a Botnoi voice: --${role} <speaker id> or BOTNOI_${role.toUpperCase()}`);
  const res = await fetch('https://api-voice.botnoi.ai/openapi/v1/generate_audio_v2', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', 'Botnoi-Token': key},
    body: JSON.stringify({
      // Botnoi has no pause tags; a space reads as a short pause.
      text: text.replace(/<[^>]+>/g, ' '),
      speaker: String(speaker),
      volume: 1,
      speed: role === 'narrator' ? 1.05 : 1,
      type_media: 'mp3',
      save_file: true,
      language: 'th',
    }),
  });
  if (!res.ok) throw new Error(`Botnoi ${res.status}: ${await res.text()}`);
  const type = res.headers.get('content-type') ?? '';
  if (type.startsWith('audio')) {
    fs.writeFileSync(out, Buffer.from(await res.arrayBuffer()));
    return;
  }
  const body = (await res.json()) as {audio_url?: string; point?: number};
  if (!body.audio_url) throw new Error(`No audio_url from Botnoi: ${JSON.stringify(body).slice(0, 500)}`);
  const audio = await fetch(body.audio_url);
  if (!audio.ok) throw new Error(`Botnoi audio download ${audio.status}: ${body.audio_url}`);
  fs.writeFileSync(out, Buffer.from(await audio.arrayBuffer()));
  if (body.point !== undefined) console.log(`  botnoi points left: ${body.point}`);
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

let chars = 0;
for (const [i, scene] of clip.scenes.entries()) {
  if (scene.audio) continue;
  const role = scene.voice === 'asker' ? 'asker' : 'narrator';
  const text = pronounce(scene.narration);
  chars += text.length;
  const rel = `clips/${id}/audio/s${i + 1}-${Date.now()}.mp3`;
  const abs = path.join(root, 'public', rel);
  await engine(text, role, abs);
  const secs = Number(
    execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', abs]).toString().trim(),
  );
  scene.audio = rel;
  scene.duration = Math.round((secs + 0.25) * 100) / 100; // short breath between scenes
  console.log(`scene ${i + 1} (${role}): ${scene.duration}s`);
  fs.writeFileSync(file, JSON.stringify(clip, null, 2) + '\n'); // keep progress if a later scene fails
}

fs.writeFileSync(file, JSON.stringify(clip, null, 2) + '\n');
const total = clip.scenes.reduce((a: number, s: {duration?: number}) => a + (s.duration ?? 0), 0);
console.log(`voiced ${chars} characters with ${opt.engine}; clip length ${total.toFixed(1)}s`);
