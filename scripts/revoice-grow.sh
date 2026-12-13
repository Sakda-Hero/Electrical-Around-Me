#!/usr/bin/env bash
# Re-voice the 10 follower-growth clips and render them, in posting order.
#   bash scripts/revoice-grow.sh [first-name-to-start-from]
# VOICE=gemini (default): the owner's chosen voice (13 Dec 2026), the same as ac-cost-cartoon v4: Gemini TTS Charon,
#   whole clip in one take (free tier, 1 request a clip), cuts checked by listening back.
# VOICE=alan: Botnoi "Alan" (speaker 7), phrase by phrase.
# Each clip is copied to clips/<id>-<VOICE> (the Azure-voiced original stays as it is), voiced
# with pronounce.ts readings (SEER -> เซีย, 4.13 บาท -> สี่บาท สิบสามสตางค์, ...), repaired by voicecheck --fix
# (no TTS spend), checked by listenback.ts (free transcription), rendered, and copied to OUT with the same file name.
# Alan costs about 0.2 Botnoi points per letter, ~87-115 points a clip, ~980 for all 10. tts.ts saves every
# finished scene, so a rerun after a quota/points stop continues where it stopped. Scenes flagged by listenback are NOT re-voiced automatically.
set -uo pipefail
cd "$(dirname "$0")/.."
VOICE=${VOICE:-gemini}
# one model per clip: no fallback to another model mid-clip (it changes the voice)
export GEMINI_TTS_MODELS=${GEMINI_TTS_MODELS:-gemini-3.8-flash-tts}
OUT=${OUT:-/mnt/project-files/clip-studio/cartoon/post/grow-10-$VOICE}
mkdir -p "$OUT" out
NAMES=(02-fridge 03-power-saver 04-fan-vs-ac 05-phone-charging 06-rice-cooker 07-ac-on-off 08-meter-leak 09-water-heater 10-shock-rescue 11-standby-charger)
start=${1:-}
for n in "${NAMES[@]}"; do
  [[ -n "$start" && "$n" < "$start" ]] && continue
  [[ -n "${ONLY:-}" && "$n" != "$ONLY" ]] && continue
  src=grow-$n id=grow-$n-$VOICE
  if [[ -f "$OUT/$n.mp4" ]]; then echo "== $n already rendered, skip"; continue; fi
  if [[ ! -f clips/$id/clip.json ]]; then
    mkdir -p clips/$id
    python3 - "$src" "$id" "$VOICE" <<'EOF'
import json,sys
src,dst=sys.argv[1:3]
c=json.load(open(f'clips/{src}/clip.json'))
c['id']=dst
c['voiceEngine']=sys.argv[3]
for s in c['scenes']:
    for k in ('audio','cues','duration','tail'): s.pop(k,None)
json.dump(c,open(f'clips/{dst}/clip.json','w'),ensure_ascii=False,indent=2)
EOF
  fi
  echo "== $n: voicing ($VOICE)"
  if [[ $VOICE == alan ]]; then args=(--engine botnoi --narrator 7); else args=(--engine gemini); fi
  FORCE=
  log=out/$id.tts.log
  if ! npx tsx scripts/tts.ts "$id" "${args[@]}" 2>&1 | tee "$log"; then
    redo=$(grep -o -- '--redo [0-9]*' "$log" | awk '{print $2}' | sort -un | paste -sd,)
    if [[ -z "$redo" ]]; then echo "!! $n: voicing stopped (quota or points). Run again later: bash scripts/revoice-grow.sh $n"; exit 2; fi
    # scenes that came out too fast: one more take of just those scenes with the SAME model, so the clip stays one
    # voice (a 3.1 retake inside a 3.8 clip sounded like a second speaker to the owner, 13 Dec 2026)
    echo "== $n: re-voicing scenes $redo"
    GEMINI_TTS_MODELS=${REDO_MODELS:-$GEMINI_TTS_MODELS} npx tsx scripts/tts.ts "$id" "${args[@]}" --redo "$redo" 2>&1 | tee "$log" \
      || { echo "!! $n: still a little fast after one retake; rendered anyway, same voice (see $log)"; FORCE=--force; }
  fi
  npx tsx scripts/voicecheck.ts "$id" --fix || true
  npx tsx scripts/leadin.ts "$id" 0.5
  npx tsx scripts/listenback.ts "$id" || echo "!! $n: listen to the LISTEN scenes above (out/$id.listenback.json)"
  node scripts/render.mjs "$id" ${FORCE:-} || { echo "!! $n: render refused"; continue; }
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "out/$id.mp4")
  echo "== $n: ${d}s"
  awk "BEGIN{exit !($d < 60)}" || { echo "!! $n is ${d}s, over 60 s; not copied"; continue; }
  cp "out/$id.mp4" "$OUT/$n.mp4"
done
