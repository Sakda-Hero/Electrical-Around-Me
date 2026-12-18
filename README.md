# Clip Studio

Semi-automated pipeline for short vertical clips about everyday electricity and solar (Thai).
Phase 1 prototype: command line. Phase 2 adds the web app (idea list, pick, review with timestamped comments).

## Pipeline
1. `npm run ideas -- 10` – Claude proposes topics with outlines → `ideas/ideas-<date>.json`
2. You pick one
3. `npm run script -- ideas/ideas-<date>.json <n>` – Claude writes `clips/<id>/clip.json`
   (scenes, narration, fact-check list, caption). Put your real footage in `public/clips/<id>/` and set `src`.
   `npm run stock -- <id>` – free stock photos for illustrative scenes (`real: false`): Pixabay first, Pexels
   as optional fallback, saved to `public/clips/<id>/` with the photographer in `credit`. `aiPrompt` is kept for
   when stock has nothing fitting. `--pick 2` takes the 2nd result (clear `src` first).
   `npm run tts -- <id>` – Thai voiceover per scene, two voices (female asker, male narrator).
   Engine: `gemini` (Gemini 3.8 Flash TTS, free tier, GEMINI_API_KEY) when its key is set, else `azure`
   (AZURE_SPEECH_KEY), else `edge` (same Thai neural voices Premwadee/Niwat via Edge read-aloud, no key,
   unofficial; `pip install edge-tts`). Force one with `--engine gemini|edge|azure|chirp`
   `npm run render -- <id>` – `out/<id>.mp4`
4. You watch it and check `factChecks`
5. `npm run revise -- <id> "0:12 ตัวเลขผิด ..."` – Claude edits only what you commented; re-run tts + render
6. Publish: automatic, see [AUTOPILOT.md](AUTOPILOT.md) (ideas → clip → QA → post → stats, runs when Windows starts)

Preview and tweak in the browser: `npm run studio`.

Web dashboard (income, views, production board, trigger the steps above from the browser): see `dashboard/README.md`.

## Setup
- Node 22, ffmpeg
- Keys in the environment (never commit them): `PIXABAY_API_KEY`, `GEMINI_API_KEY` (Google AI Studio),
  `ANTHROPIC_API_KEY`; optional `AZURE_SPEECH_KEY` + `AZURE_SPEECH_REGION`, `PEXELS_API_KEY`, `GOOGLE_TTS_API_KEY`
- Network: pixabay.com, generativelanguage.googleapis.com; speech.platform.bing.com for edge;
  api.pexels.com + images.pexels.com for Pexels; <region>.tts.speech.microsoft.com for Azure
- Credit: Pexels and Pixabay ask apps to credit the source; put "ภาพ: Pexels / Pixabay" in the post caption.
- If Remotion cannot download its browser, set `CHROME_PATH` to a local Chrome/Chromium.

## Files
- `src/schema.ts` – clip spec format (what Claude writes)
- `src/Clip.tsx` – video template: hook, media, calc, counter, myth, list, end scenes + subtitles
- `prompts/channel-brief.md` – channel rules every Claude call follows
- `scripts/pronounce.ts` – pronunciation fixes for Thai TTS (kWh, BTU, °C …)
