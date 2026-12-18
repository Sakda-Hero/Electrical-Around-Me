#!/usr/bin/env bash
# Re-voice a whole clip in ONE Gemini take (one tone from first to last line), no per-scene retakes.
# usage: bash scripts/revoice-onetake.sh <clip-id> [lead-seconds]
set -euo pipefail
id=$1; lead=${2:-1.0}
export NODE_USE_ENV_PROXY=1 GEMINI_TTS_MODELS=${GEMINI_TTS_MODELS:-gemini-3.8-flash-tts}
mkdir -p out/onetake-bak && bak=out/onetake-bak/$id.$(date +%s).json && cp clips/$id/clip.json $bak
python3 - "$id" <<'PY'
import json,sys
p=f'clips/{sys.argv[1]}/clip.json'; c=json.load(open(p))
for s in c['scenes']:
    for k in ('audio','cues','duration','tail','leadIn'): s.pop(k,None)
json.dump(c,open(p,'w'),ensure_ascii=False,indent=2)
PY
npx tsx scripts/tts.ts "$id" --engine gemini 2>&1 | grep -vE "UNDICI|trace-warnings" | tee out/$id.onetake.log || true
if ! python3 -c "import json,sys;c=json.load(open('clips/$id/clip.json'));sys.exit(0 if all(s.get('audio') for s in c['scenes']) else 1)"; then cp $bak clips/$id/clip.json; echo "!! $id: take failed, restored old audio"; exit 2; fi
npx tsx scripts/voicecheck.ts "$id" --fix 2>&1 | grep -E "PASS|FAIL|scene" || true
npx tsx scripts/leadin.ts "$id" "$lead" 2>&1 | tail -1
