# Voice guide: human-sounding Thai voiceover

Shared with the owner as the doc "Prompt พากษ์เสียง AI ให้เหมือนคน (ไฟแลบ)". The pipeline applies it:
- writing: the "Writing for the voice" rules below are part of every script prompt (see channel-brief.md)
- word readings: scripts/pronounce.ts (units, symbols, every number written out as Thai words, วัตต์ -> หวัด)
- pacing: scripts/pacing.ts (phrase-by-phrase synthesis, fixed pauses, slower numbers and terms) + scripts/tts.ts
- engines that take a prompt (Gemini): the DIRECTION text in scripts/tts.ts (= "Voice direction" below)
- Botnoi takes no prompt; only pronounce.ts + pacing.ts apply there

## Writing for the voice
- Owner's full script-writing prompt: prompts/script-writer.md (the rules below summarise it).
- Spoken Thai, short clauses; ครับ/นะ on some sentences, not all; vary sentence length; ask the viewer back once or twice.
- Separate phrases with spaces, each under ~22 characters. A number always sits next to its unit ("0.55 กิโลวัตต์").
- Never glue a technical term to the words around it: "จะได้ กำลังไฟเฉลี่ย ประมาณ", not "ได้กำลังไฟเฉลี่ยราว".
  New jargon goes into TERMS in scripts/pacing.ts.
- `<short pause>` before a reveal and between calculation steps; `<long pause>` before the closing line.
- One calculation step per phrase group; never chain several steps in one breath.
- Symbols are fine (kW, BTU, °C, %, ÷, ×): pronounce.ts converts them.

## Voice direction (for engines that take a prompt)
You are the voice of "FaiLab Engineer", a friendly Thai electrical engineer in his late twenties, explaining
electricity to a neighbour. Natural everyday Central Thai, not a news reader, not an advert. Warm and confident,
a light smile in the voice, relaxed conversational pace. Read the text exactly as written. Every space is a phrase
break. Slow down slightly on numbers, units and technical terms and stress the number. <short pause> = half a
second, <long pause> = one second. Questions to the viewer rise at the end. Thai tones as spoken daily
(วัตต์ = หวัด). Numbers are already written as Thai words.

## Pause lengths (scripts/pacing.ts)
| where | seconds |
| --- | --- |
| between ordinary phrases | 0.12 |
| after a number or term phrase | 0.28 |
| `<short pause>` | 0.40 |
| `<long pause>` | 0.70 |
| between scenes | 0.20 |

## Character: วิศวกรไฟแลบ (how he talks)
Every script is written in his voice, whatever the engine. The engine direction is in prompts/voice-direction.txt.
- Who: วิศวกรไฟฟ้าอายุปลาย 20 ทำงานโซลาร์จริง ชอบอธิบาย ใจดี ไม่อวดรู้ ไม่ขายของ เหมือนน้องข้างบ้านที่เป็นวิศวะ
- Talks to ONE person: "คุณ", "บ้านคุณ"; calls himself "ผม". Never "ทุกคน/ท่านผู้ชม".
- Tone: อยากรู้ไปด้วยกัน -> ตื่นเต้นเบาๆ ตอนเฉลย -> แนะนำแบบคนเคยทำเอง. Never scare, never sell.
- Signature lines (use at most ONE per clip, rotate, never all):
  - opener: "มาลองคิดไปพร้อมกับผมนะครับ" / "เคยสงสัยไหมครับ ว่า..."
  - reveal: "โห <short pause> ..." / "ผลออกมาแล้วครับ"
  - safety: "อันนี้ให้ช่างไฟทำนะครับ อย่าลองเอง"
  - outro (fixed, the brand sign-off): "ไฟแลบ <short pause> แล้วเจอกันคลิปหน้าครับ" (only on clips over 30 s)
- Sentence shapes: short clauses, one idea per breath; ask back once ("ลองเดาก่อนไหม?") before a reveal;
  end with a question the viewer can answer in one line.
- Particles: ครับ on about one sentence in three, นะ for softening; no ค่ะ/คะ (wrong gender), no มากๆๆ hype.
- Avoid: ภาษาเขียน (ดังนั้น, อย่างไรก็ตาม, ซึ่ง), long lists in one breath, English jargon without the Thai word next to it.

## Engine notes (Dec 2026, tested on ac-cost-cartoon)
- Gemini 3.8 Flash TTS reads the whole clip in one take (scripts/tts.ts whole-clip mode): one request per
  clip, steady voice, pauses honoured (each <long pause> came out as a 0.7-1.0 s silence), every word read
  correctly (checked with gemini-3.5-transcribe). Free tier: 10 requests/day, shared by everything using the key.
- Botnoi phrase-by-phrase: very clear numbers but the voice resets every few words, which is what sounds "read".
- SEER is spoken ซีเออร์ (ซีร์ came out as "ซี").

## Standard voice (owner's choice, 11 Dec 2026)
Botnoi "Alan" (`--engine botnoi --narrator 7`), phrase by phrase with the pacing gaps, then `voicecheck`. The owner
listened to Azure Niwat and Gemini comparisons and found them less natural; keep those only as fallbacks.

## Azure Speech (th-TH-NiwatNeural, fallback), set up 11 Dec 2026
- Key: network secret on the cloud environment (header Ocp-Apim-Subscription-Key for southeastasia.tts.speech.microsoft.com),
  so run `NODE_USE_ENV_PROXY=1 npx tsx scripts/tts.ts <id> --engine azure` (Node's fetch only uses the proxy with that flag).
- One request per scene. Measured on Niwat: `<break>` and inner `<prosody>` add ~1 s pauses of their own, so pauses are
  written as punctuation instead: short pause = comma (~0.55 s with Comma-exact 100 ms), long pause = full stop (~0.9 s),
  other phrase edges = a space. Whole scene at `AZURE_RATE` (default -12%).
- Failing scene: `AZURE_RATE=-22% npx tsx scripts/tts.ts <id> --engine azure --redo N` for "too fast"; for "speaks too long
  without a pause" add a `<short pause>` at a natural break in the narration, then redo that scene.

## Tight delivery and word readings (Dec 13)
- voicecheck --fix (run by tts) now also shortens dead air: silences longer than their break allows are cut
  (long 0.6 s, short 0.4 s, after a number/term 0.3 s, anywhere else 0.25 s, scene edges 0.04 s). One-word
  set-ups keep a 0.5 s dramatic beat: แต่, เฉลยครับ, ผลออกมาแล้วครับ, ข่าวดีคือ, รู้ไหมครับ (STANDARD.BEATS).
- Gemini whole-clip takes: two <long pause> between scenes, and every cut is checked by transcribing the pieces
  (scripts/verifycuts.ts); a cut that split a scene's words moves to the neighbouring silence.
- `--redo N` tells Gemini the line was too fast. If 3.8 still rushes it, `GEMINI_TTS_MODELS=gemini-3.1-flash-tts-preview`.
- Readings found by listening back to the AC clip and fixed in pronounce.ts:
  SEER -> ซีเออ (ซีเออร์ came out ซีเอ้อ, falling tone); 4.13 บาท -> สี่บาท สิบสามสตางค์ (was สี่จุดหนึ่งสาม);
  26-27 -> 26 ถึง 27; บาท/หน่วย -> บาทต่อหน่วย; กฟน./กฟภ. -> กอฟอนอ/กอฟอพอ; MEA, PEA, AC, DC, kVA, Hz, inverter,
  breaker, ฯลฯ spelled for Thai reading.
