#!/usr/bin/env python3
"""Move a misplaced scene cut in a whole-clip take, without re-voicing.
usage: movecut.py <clipId> <scene k (1-based)> <seconds>
  seconds > 0: the first <seconds> of scene k+1 belong to the end of scene k (cut was too early)
  seconds < 0: the last |seconds| of scene k belong to the start of scene k+1 (cut was too late)
Cues are re-timed to the words' new places; durations follow the audio."""
import json, subprocess, sys
id_, k, sec = sys.argv[1], int(sys.argv[2]) - 1, float(sys.argv[3])
p = f'clips/{id_}/clip.json'; c = json.load(open(p)); A, B = c['scenes'][k], c['scenes'][k + 1]
pub = lambda a: 'public/' + a
dur = lambda f: float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]))
def ff(*a): subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', *a], check=True)
na, nb = A['audio'].replace('.mp3', '.mv.mp3'), B['audio'].replace('.mp3', '.mv.mp3')
da = dur(pub(A['audio']))
if sec > 0:
    ff('-i', pub(A['audio']), '-i', pub(B['audio']), '-filter_complex', f'[1]atrim=0:{sec}[h];[0][h]concat=n=2:v=0:a=1', pub(na))
    ff('-ss', str(sec), '-i', pub(B['audio']), '-af', 'afade=t=in:d=0.03', pub(nb))
else:
    s = -sec
    ff('-i', pub(A['audio']), '-t', str(da - s), '-af', f'afade=t=out:st={da - s - 0.03}:d=0.03', pub(na))
    ff('-i', pub(A['audio']), '-i', pub(B['audio']), '-filter_complex', f'[0]atrim={da - s}[t];[t][1]concat=n=2:v=0:a=1', pub(nb))
pad = lambda s: s['duration'] - dur(pub(s['audio']))  # silence the scene holds after its audio
pa, pb = pad(A), pad(B)
A['audio'], B['audio'] = na, nb
nda, ndb = dur(pub(na)), dur(pub(nb))
A['duration'] = round(nda + max(pa, 0.15), 2); B['duration'] = round(ndb + max(pb, 0.15), 2)
# re-time cues: stretch each scene's cues over its own new speech length
for s, old in ((A, None), (B, None)):
    q = s['cues']; end0 = q[-1]['end'] or 1; new = dur(pub(s['audio']))
    f = new / max(end0, 0.1)
    for x in q: x['start'] = round(x['start'] * f, 2); x['end'] = round(x['end'] * f, 2)
json.dump(c, open(p, 'w'), ensure_ascii=False, indent=2)
print(f'{id_}: scene {k+1} {nda:.2f}s, scene {k+2} {ndb:.2f}s')
