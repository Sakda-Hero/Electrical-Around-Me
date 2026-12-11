// Match the pauses a script asks for to the silences actually found in the audio.
//
// The script (via scripts/pacing.ts) gives a sequence of phrases with the pause each one should be followed by.
// From the letters in each phrase we estimate where every pause should fall, then pair expected pauses with
// detected silences in order (dynamic programming), so one early mistake cannot shift every later match.
// Used by tts.ts to cut a whole-clip take into scenes and cues, and by voicecheck.ts to test every break.
import {pronounce} from './pronounce';

// letters that take time to say: Thai consonants and full vowels, Latin letters, digits; not the marks
export const spokenLetters = (t: string) =>
  pronounce(t).replace(/<[^>]+>/g, '').replace(/[\sัิ-ฺ็-๎.,!?'"()-]/g, '').length;

export type Seg = {text: string; pause: number; min: number}; // pause = expected seconds after the phrase (0 = none required)
export type Sil = [number, number];

// expected time (middle of the pause) of every segment boundary, given where speech starts and ends
export function expectedTimes(segs: Seg[], start: number, end: number): number[] {
  const letters = segs.map((s) => spokenLetters(s.text));
  const pauses = segs.slice(0, -1).reduce((a, s) => a + s.pause, 0);
  const L = letters.reduce((a, b) => a + b, 0) || 1;
  const perLetter = Math.max(0.01, end - start - pauses) / L;
  const out: number[] = [];
  let t = start;
  segs.slice(0, -1).forEach((s, i) => {
    t += letters[i] * perLetter;
    out.push(t + s.pause / 2);
    t += s.pause;
  });
  return out;
}

// pair required boundaries (min > 0) with silences, in order. Returns for each boundary the silence index or -1.
export function matchPauses(at: number[], min: number[], sil: Sil[], sigma: number): number[] {
  const req = at.map((_, i) => i).filter((i) => min[i] > 0);
  const n = req.length, m = sil.length;
  const SKIP = 6;
  const cost = (i: number, j: number) => {
    const [s, e] = sil[j];
    const d = ((s + e) / 2 - at[req[i]]) / sigma;
    const len = e - s;
    return d * d + (len < min[req[i]] ? 1.5 + (min[req[i]] - len) * 8 : -Math.min(1, len)); // longer silences are surer
  };
  // dp[i][j]: best cost using the first i boundaries and the first j silences
  const dp = Array.from({length: n + 1}, () => new Array(m + 1).fill(Infinity));
  const from = Array.from({length: n + 1}, () => new Array(m + 1).fill(0));
  for (let j = 0; j <= m; j++) dp[0][j] = 0;
  for (let i = 1; i <= n; i++) {
    dp[i][0] = dp[i - 1][0] + SKIP;
    for (let j = 1; j <= m; j++) {
      const opts = [dp[i][j - 1], dp[i - 1][j] + SKIP, dp[i - 1][j - 1] + cost(i - 1, j - 1)];
      const k = opts.indexOf(Math.min(...opts));
      dp[i][j] = opts[k];
      from[i][j] = k;
    }
  }
  const res = new Array(at.length).fill(-1);
  let i = n, j = m;
  while (i > 0 && j >= 0) {
    if (j === 0) { i--; continue; }
    const k = from[i][j];
    if (k === 0) j--;
    else if (k === 1) i--;
    else { res[req[i - 1]] = j - 1; i--; j--; }
  }
  return res;
}

// two passes: match, then re-estimate positions between the surest anchors (long silences) and match again,
// so a voice that speeds up or slows down during the take does not throw the later matches off
export function align(segs: Seg[], sil: Sil[], start: number, end: number) {
  const min = segs.slice(0, -1).map((s) => s.min);
  let at = expectedTimes(segs, start, end);
  const sigma = Math.max(0.6, (end - start) * 0.04);
  let m = matchPauses(at, min, sil, sigma);
  const anchors: [number, number][] = [[-1, start]];
  m.forEach((j, i) => { if (j >= 0 && sil[j][1] - sil[j][0] >= 0.4) anchors.push([i, (sil[j][0] + sil[j][1]) / 2]); });
  anchors.push([segs.length - 1, end]);
  if (anchors.length > 2) {
    const at2 = at.slice();
    for (let a = 0; a < anchors.length - 1; a++) {
      const [i0, t0] = anchors[a], [i1, t1] = anchors[a + 1];
      if (i1 - i0 < 2) continue;
      const part = segs.slice(i0 + 1, i1 + 1);
      const inner = expectedTimes(part, t0 + (i0 >= 0 ? segs[i0].pause / 2 : 0), t1 - (i1 < segs.length - 1 ? segs[i1].pause / 2 : 0));
      inner.forEach((t, k) => (at2[i0 + 1 + k] = t));
    }
    at = at2;
    m = matchPauses(at, min, sil, sigma * 0.7);
  }
  // boundary time for every segment edge: the matched silence's middle, else the estimate
  const edges = at.map((t, i) => (m[i] >= 0 ? (sil[m[i]][0] + sil[m[i]][1]) / 2 : t));
  return {at, match: m, edges};
}
