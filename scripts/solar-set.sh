#!/usr/bin/env bash
# Voice and render the solar set EP.11-20 (scripts/build-solar-set.py), same voice standard as EP.1-10:
# Gemini 3.8 Flash TTS (Charon), whole clip in one take, one model per clip, retake of too-fast scenes once,
# voicecheck --fix, 0.5 s lead-in, listen-back check, render, copy to OUT.
#   bash scripts/solar-set.sh [only-id]
set -uo pipefail
cd "$(dirname "$0")/.."
export GEMINI_TTS_MODELS=${GEMINI_TTS_MODELS:-gemini-3.8-flash-tts}
OUT=${OUT:-/mnt/project-files/clip-studio/solar-ep11-20}
mkdir -p "$OUT" out
for f in clips/solar-ep*/clip.json; do
  id=$(basename "$(dirname "$f")")
  [[ -n "${1:-}" && "$id" != "$1" ]] && continue
  if [[ -f "$OUT/$id.mp4" ]]; then echo "== $id already rendered, skip"; continue; fi
  log=out/$id.tts.log
  echo "== $id: voicing"
  FORCE=
  if ! npx tsx scripts/tts.ts "$id" --engine gemini 2>&1 | tee "$log"; then
    redo=$(grep -o -- '--redo [0-9]*' "$log" | awk '{print $2}' | sort -un | paste -sd,)
    if [[ -z "$redo" ]]; then echo "!! $id: voicing stopped (quota?)"; exit 2; fi
    echo "== $id: re-voicing scenes $redo"
    npx tsx scripts/tts.ts "$id" --engine gemini --redo "$redo" 2>&1 | tee -a "$log" || { echo "!! $id: still fast after one retake"; FORCE=--force; }
  fi
  npx tsx scripts/voicecheck.ts "$id" --fix || true
  npx tsx scripts/leadin.ts "$id" 0.5
  npx tsx scripts/listenback.ts "$id" || echo "!! $id: listen to the LISTEN scenes (out/$id.listenback.json)"
  CRF=${CRF:-23} node scripts/render.mjs "$id" ${FORCE:-} || { echo "!! $id: render refused"; continue; }
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "out/$id.mp4")
  echo "== $id: ${d}s"
  cp "out/$id.mp4" "$OUT/$id.mp4"
done
