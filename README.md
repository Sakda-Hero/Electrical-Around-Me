# Clip Studio

Semi-automated pipeline for short vertical clips about everyday electricity and solar (Thai).
Phase 1 prototype: command line. Phase 2 adds the web app (idea list, pick, review with timestamped comments).

## Pipeline
1. `npm run ideas -- 10` – Claude proposes topics with outlines → `ideas/ideas-<date>.json`
2. You pick one
3. `npm run script -- ideas/ideas-<date>.json <n>` – Claude writes `clips/<id>/clip.json`
   (scenes, narration, fact-check list, caption). Put your real footage in `public/clips/<id>/` and set `src`.
   Illustrative scenes (`real: false`) carry `stockQuery` / `aiPrompt`: Claude finds the image on Magnific
   (stock first, generated only as fallback) and saves it to `public/clips/<id>/`.
   `npm run tts -- <id>` – Thai voiceover per scene: Gemini 3.8 Flash TTS with a conversational style
   direction and two voices (asker + narrator); `--engine chirp` for Google Chirp 3 HD
   `npm run render -- <id>` – `out/<id>.mp4`
4. You watch it and check `factChecks`
5. `npm run revise -- <id> "0:12 ตัวเลขผิด ..."` – Claude edits only what you commented; re-run tts + render
6. Publish (phase 3)

Preview and tweak in the browser: `npm run studio`.

## Setup
- Node 22, ffmpeg
- `ANTHROPIC_API_KEY`, `GEMINI_API_KEY` (Google AI Studio) in the environment, optional `GOOGLE_TTS_API_KEY` for Chirp (never commit them)
- If Remotion cannot download its browser, set `CHROME_PATH` to a local Chrome/Chromium.

## Files
- `src/schema.ts` – clip spec format (what Claude writes)
- `src/Clip.tsx` – video template: hook, media, calc, counter, myth, list, end scenes + subtitles
- `prompts/channel-brief.md` – channel rules every Claude call follows
- `scripts/pronounce.ts` – pronunciation fixes for Thai TTS (kWh, BTU, °C …)
