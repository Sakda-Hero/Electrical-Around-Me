#!/usr/bin/env bash
# Re-voice the 10 follower-growth clips with Botnoi "Alan" (speaker 7) and render them, in posting order.
#   bash scripts/revoice-grow-alan.sh [first-name-to-start-from]
# Each clip is copied to clips/<id>-alan (the Azure-voiced original stays as it is), voiced phrase by phrase
# with pronounce.ts readings (SEER -> ซีเออ, 4.13 บาท -> สี่บาท สิบสามสตางค์, ...), repaired by voicecheck --fix
# (no TTS spend), checked by listenback.ts (free transcription), rendered, and copied to OUT with the same file name.
# Costs about 0.2 Botnoi points per letter, ~87-115 points a clip, ~980 for all 10. tts.ts saves every finished
# scene, so when points run out mid-clip, running this again after a top-up continues from the next scene
# without paying for the finished ones again. Scenes flagged by listenback are NOT re-voiced automatically.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=${OUT:-/mnt/project-files/clip-studio/cartoon/post/grow-10-alan}
mkdir -p "$OUT" out
NAMES=(02-fridge 03-power-saver 04-fan-vs-ac 05-phone-charging 06-rice-cooker 07-ac-on-off 08-meter-leak 09-water-heater 10-shock-rescue 11-standby-charger)
start=${1:-}
for n in "${NAMES[@]}"; do
  [[ -n "$start" && "$n" < "$start" ]] && continue
  src=grow-$n id=grow-$n-alan
  if [[ -f "$OUT/$n.mp4" ]]; then echo "== $n already rendered, skip"; continue; fi
  if [[ ! -f clips/$id/clip.json ]]; then
    mkdir -p clips/$id
    python3 - "$src" "$id" <<'EOF'
import json,sys
src,dst=sys.argv[1:]
c=json.load(open(f'clips/{src}/clip.json'))
c['id']=dst
c['voice']='botnoi-alan'
for s in c['scenes']:
    for k in ('audio','cues','duration','tail'): s.pop(k,None)
json.dump(c,open(f'clips/{dst}/clip.json','w'),ensure_ascii=False,indent=2)
EOF
  fi
  echo "== $n: voicing with Alan"
  npx tsx scripts/tts.ts "$id" --engine botnoi --narrator 7 || { echo "!! $n: voicing stopped (out of Botnoi points?). Top up and run again: bash scripts/revoice-grow-alan.sh $n"; exit 2; }
  npx tsx scripts/voicecheck.ts "$id" --fix || true
  npx tsx scripts/listenback.ts "$id" || echo "!! $n: listen to the LISTEN scenes above (out/$id.listenback.json)"
  node scripts/render.mjs "$id"
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "out/$id.mp4")
  echo "== $n: ${d}s"
  awk "BEGIN{exit !($d < 60)}" || { echo "!! $n is ${d}s, over 60 s; not copied"; continue; }
  cp "out/$id.mp4" "$OUT/$n.mp4"
done
