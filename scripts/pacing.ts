// Speech pacing rules for every clip's voiceover.
//
// A single TTS call for a whole sentence lets the voice run numbers, units and technical terms together
// ("ได้กำลังไฟเฉลี่ยราว 0.55 กิโลวัตต์" came out as one blur). So narration is cut into short phrases,
// each phrase is voiced on its own, its edge silence is trimmed, and the phrases are joined with silences
// of a known length. Phrases that carry a number or a technical term are voiced a little slower.
//
// Writers control it in the script with plain spaces (Thai phrase breaks) and tags:
//   <short pause>  0.40 s     <long pause>  0.70 s     <pause>  0.40 s
// and everything else is automatic:
//   - a number always stays with the unit after it ("9,500 บีทียู", "0.55 kW")
//   - a TERM is split off from the words glued around it and gets a beat before and after it
//   - phrases are merged up to MAX_CHARS so ordinary speech stays fluent

// Terms viewers must catch. Add to this list whenever a clip introduces a new one.
// Only jargon the viewer is learning, not everyday words like ค่าไฟ (a beat there sounds choppy).
export const TERMS = [
  'กำลังไฟเฉลี่ย', 'หน่วยต่อคืน', 'กิโลวัตต์ชั่วโมง', 'ค่า SEER', 'SEER', 'ฉลากเบอร์ 5', 'ค่าเอฟที', 'อินเวอร์เตอร์',
  'หน่วยต่อปี', 'เครื่องตัดไฟรั่ว', 'มิเตอร์ TOU', 'ขั้นบันได', 'เกินพิกัด', 'ลัดวงจร', 'ปลั๊กวัดไฟ', 'กระแสสูงสุด',
];

export const GAP = {word: 0.12, term: 0.28, short: 0.4, long: 0.7, scene: 0.35};
export const MAX_CHARS = 22;
export const SLOW = 0.88; // speed for phrases with numbers or terms (1 = engine default)

export type Phrase = {text: string; slow: boolean; gapAfter: number};

const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const TERM_RE = new RegExp(`(${[...TERMS].sort((a, b) => b.length - a.length).map(esc).join('|')})`, 'g');
// unit words that belong to the number before them
const UNITS = ['บีทียู', 'กิโลวัตต์', 'วัตต์', 'ชั่วโมง', 'ชม.', 'หน่วย', 'บาท', 'คืน', 'องศา', 'เปอร์เซ็นต์', 'ตัว', 'ปี', 'เดือน', 'วัน', 'kW', 'BTU', 'W',
  'แอมป์', 'โวลต์', 'มิลลิแอมป์', 'กิโลเมตร', 'กิโล', 'ลิตร', 'ครั้ง', 'นาที', 'วินาที', 'สตางค์', 'เท่า', 'นิ้ว', 'A', 'V', 'mA', 'ข้อ', 'อย่าง', 'ขั้น', 'ดวง', 'เฟส'];
const NBSP = '\u00a0';
const isNum = (w: string) => /^[\d,.]+$/.test(w) || /^\d/.test(w);
const hasTerm = (w: string) => TERMS.some((t) => w.includes(t));

export function phrases(narration: string): Phrase[] {
  // 1. split at explicit pause tags
  const parts = narration.split(/(<[^>]+>)/).filter((p) => p.trim());
  const out: Phrase[] = [];
  for (const part of parts) {
    const tag = part.match(/^<\s*(\w+)?\s*(pause)?\s*>$/i);
    if (tag) {
      if (out.length) out[out.length - 1].gapAfter = Math.max(out[out.length - 1].gapAfter, /long/i.test(part) ? GAP.long : GAP.short);
      continue;
    }
    // 2. pull glued terms apart: "ได้กำลังไฟเฉลี่ยราว" -> "ได้ กำลังไฟเฉลี่ย ราว" (longest term wins)
    //    (a multi-word term like "ค่า SEER" is glued with a no-break space so it stays one token)
    const text = part.replace(TERM_RE, (m) => ` ${m.replace(/ /g, NBSP)} `);
    // 3. tokens at spaces; a number keeps the unit word after it, and a range "26 ถึง 27 องศา" stays whole
    const raw = text.split(/ +/).filter(Boolean);
    const tokens: string[] = [];
    for (let i = 0; i < raw.length; i++) {
      let tok = raw[i];
      if (isNum(tok) && raw[i + 1] === 'ถึง' && raw[i + 2] && isNum(raw[i + 2])) {
        tok = `${tok} ${raw[i + 1]} ${raw[i + 2]}`;
        i += 2;
      }
      if (isNum(raw[i]) && raw[i + 1] && UNITS.some((u) => raw[i + 1].startsWith(u))) tok = `${tok} ${raw[++i]}`;
      tokens.push(tok);
    }
    // 4. merge into phrases; a number/term token stands alone so it gets its own beat
    let cur: string[] = [];
    const flush = (gap: number) => {
      if (!cur.length) return;
      const t = cur.join(' ').replace(/\u00a0/g, ' ');
      out.push({text: t, slow: /\d/.test(t) || hasTerm(t), gapAfter: gap});
      cur = [];
    };
    for (const tok of tokens) {
      const key = /\d/.test(tok) || TERMS.some((t) => tok.replace(/\u00a0/g, ' ').startsWith(t));
      if (key) {
        flush(GAP.word);
        cur = [tok];
        flush(GAP.term);
        continue;
      }
      if (cur.length && (cur.join(' ') + ' ' + tok).length > MAX_CHARS) flush(GAP.word);
      cur.push(tok);
    }
    flush(GAP.word);
    if (out.length) out[out.length - 1].gapAfter = Math.max(out[out.length - 1].gapAfter, GAP.short);
  }
  if (out.length) out[out.length - 1].gapAfter = 0;
  // a lone short connector ("ได้", "เป็น") reads better attached to the number phrase after it
  for (let i = 0; i < out.length - 1; i++) {
    if (out[i].text.length <= 7 && !out[i].slow && out[i + 1].slow && out[i].gapAfter <= GAP.word) {
      out[i + 1] = {...out[i + 1], text: `${out[i].text} ${out[i + 1].text}`};
      out.splice(i, 1);
    }
  }
  return out;
}

// CLI check: npx tsx scripts/pacing.ts "ข้อความ"
if (process.argv[1]?.endsWith('pacing.ts') && process.argv[2]) console.log(phrases(process.argv[2]));
