# Voice guide: human-sounding Thai voiceover

Shared with the owner as the doc "Prompt พากษ์เสียง AI ให้เหมือนคน (ไฟแลบ)". The pipeline applies it:
- writing: the "Writing for the voice" rules below are part of every script prompt (see channel-brief.md)
- word readings: scripts/pronounce.ts (units, symbols, every number written out as Thai words, วัตต์ -> หวัด)
- pacing: scripts/pacing.ts (phrase-by-phrase synthesis, fixed pauses, slower numbers and terms) + scripts/tts.ts
- engines that take a prompt (Gemini): the DIRECTION text in scripts/tts.ts (= "Voice direction" below)
- Botnoi takes no prompt; only pronounce.ts + pacing.ts apply there

## Writing for the voice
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
| between scenes | 0.35 |
