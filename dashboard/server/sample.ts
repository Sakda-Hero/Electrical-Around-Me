// Sample data so the dashboard has something to show before the channels exist.
// Everything here is marked (origin "sample" / sample: true), shown with a "ตัวอย่าง" label in the UI,
// and removed in one click. Numbers are made up but sized like a young Thai faceless channel.
import {getDb, save, nowIso} from './store';
import type {ClipMeta, Idea, IncomeEntry, Platform, ViewStat} from './types';

const TODAY = new Date().toISOString().slice(0, 10);

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const addDays = (d: string, n: number) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);

const PUBLISHED: [string, string, string][] = [
  ['s-fridge-door', 'เปิดตู้เย็นบ่อย ค่าไฟขึ้นจริงไหม', '-150'],
  ['s-standby', 'ปลั๊กเสียบทิ้งไว้ กินไฟเดือนละกี่บาท', '-140'],
  ['s-solar-rain', 'ฝนตก โซลาร์เซลล์ยังผลิตไฟได้ไหม', '-126'],
  ['s-ac-26', 'ตั้งแอร์ 26 องศา ประหยัดกว่า 24 จริงไหม', '-112'],
  ['s-led-vs', 'เปลี่ยนหลอด LED ทั้งบ้าน คืนทุนกี่เดือน', '-98'],
  ['s-inverter-ac', 'แอร์อินเวอร์เตอร์ เปิดทิ้งไว้ถูกกว่าปิดๆ เปิดๆ?', '-84'],
  ['s-water-heater', 'เครื่องทำน้ำอุ่น ค่าไฟต่อเดือนเท่าไหร่', '-70'],
  ['s-solar-payback', 'โซลาร์ 5 kW คืนทุนกี่ปี คิดให้ดู', '-56'],
  ['s-ft-rate', 'ค่า Ft คืออะไร ทำไมบิลขึ้นทุกงวด', '-42'],
  ['s-fan-vs-ac', 'พัดลม vs แอร์ ต่างกันเดือนละกี่บาท', '-28'],
  ['s-panel-clean', 'ล้างแผงโซลาร์ ไฟเพิ่มขึ้นกี่เปอร์เซ็นต์', '-17'],
  ['s-ev-charge', 'ชาร์จรถไฟฟ้าที่บ้าน ค่าไฟเพิ่มเท่าไหร่', '-8'],
];
// Platform reach relative to TikTok for a new channel, plus how fast views die off (days).
const REACH: Record<Platform, [number, number]> = {tiktok: [1, 6], facebook: [0.55, 9], youtube: [0.32, 30], instagram: [0.18, 5]};

export function loadSample() {
  clearSample(false);
  const db = getDb();
  const r = rng(42);
  const now = nowIso();
  const views: ViewStat[] = [];
  PUBLISHED.forEach(([id, title, offset], idx) => {
    const pub = addDays(TODAY, Number(offset));
    const clip: ClipMeta = {
      id,
      title,
      status: 'published',
      sample: true,
      createdAt: addDays(pub, -6) + 'T03:00:00Z',
      updatedAt: pub + 'T03:00:00Z',
      approvedAt: addDays(pub, -1) + 'T03:00:00Z',
      comments: [],
      publications: (['tiktok', 'facebook', 'youtube', 'instagram'] as Platform[]).map((p) => ({
        platform: p,
        url: `https://example.com/${p}/${id}`,
        publishedAt: pub,
      })),
    };
    db.clips[id] = clip;
    // Later clips do better as the channel grows; a few break out.
    const virality = (0.6 + idx * 0.12) * (r() < 0.2 ? 3.2 : 0.7 + r() * 0.8);
    for (const [p, [reach, halfLife]] of Object.entries(REACH) as [Platform, [number, number]][]) {
      const total = 26000 * virality * reach * (0.7 + r() * 0.6);
      // Weekly records: views in the 7 days ending on `date`.
      for (let w = 0; ; w++) {
        const start = addDays(pub, w * 7);
        if (start > TODAY) break;
        const end = addDays(start, 6) > TODAY ? TODAY : addDays(start, 6);
        const share = Math.pow(0.5, (w * 7) / halfLife) - Math.pow(0.5, ((w + 1) * 7) / halfLife);
        const v = Math.round(total * share * (0.85 + r() * 0.3));
        if (v < 5) break;
        views.push({
          id: `smp-${id}-${p}-${w}`,
          date: end,
          periodStart: start,
          platform: p,
          clipId: id,
          views: v,
          likes: Math.round(v * (0.03 + r() * 0.03)),
          comments: Math.round(v * (0.002 + r() * 0.004)),
          shares: Math.round(v * (0.004 + r() * 0.006)),
          origin: 'sample',
        });
      }
    }
  });
  db.views.push(...views);

  // Income per month from those views. TikTok's Creator Rewards is not open to Thai accounts,
  // so TikTok money comes from TikTok Shop affiliate links; YouTube pays from the month it joined YPP.
  const months = [...new Set(views.map((v) => v.date.slice(0, 7)))].sort();
  const income: IncomeEntry[] = [];
  const mViews = (m: string, p: Platform) => views.filter((v) => v.platform === p && v.date.startsWith(m)).reduce((a, v) => a + v.views, 0);
  const lastDay = (m: string) => {
    const d = addDays(`${m}-01`, 32).slice(0, 7) + '-01';
    const e = addDays(d, -1);
    return e > TODAY ? TODAY : e;
  };
  let n = 0;
  const add = (e: Omit<IncomeEntry, 'id' | 'origin'>) => e.amount > 0 && income.push({...e, amount: Math.round(e.amount), id: `smp-inc-${n++}`, origin: 'sample'});
  months.forEach((m, i) => {
    const date = lastDay(m);
    if (i >= 2) add({date, platform: 'facebook', source: 'platform', amount: (mViews(m, 'facebook') / 1000) * 9, note: 'Facebook Reels (โฆษณาในวิดีโอ)'});
    if (i >= 3) add({date, platform: 'youtube', source: 'platform', amount: (mViews(m, 'youtube') / 1000) * 4.5, note: 'YouTube Shorts (YPP)'});
    // TikTok Shop links sit on individual clips, so this income is tied to the clip that earned it.
    if (i >= 1)
      for (const [id, title] of PUBLISHED) {
        const v = views.filter((x) => x.platform === 'tiktok' && x.clipId === id && x.date.startsWith(m)).reduce((a, x) => a + x.views, 0);
        if (v > 2000) add({date, platform: 'tiktok', source: 'affiliate', amount: v * 0.012 * (0.6 + r() * 0.8), clipId: id, note: `TikTok Shop · ${title}`});
      }
    add({date, platform: 'facebook', source: 'affiliate', amount: mViews(m, 'facebook') * 0.006 * (0.8 + r() * 0.4), note: 'Shopee Affiliate (ลิงก์ในคอมเมนต์)'});
    if (i >= 3) add({date, platform: 'instagram', source: 'affiliate', amount: mViews(m, 'instagram') * 0.005, note: 'Shopee Affiliate (ลิงก์ใน bio)'});
  });
  add({date: addDays(TODAY, -38), platform: 'facebook', source: 'sponsor', amount: 3500, note: 'รีวิวปลั๊กพ่วงกันไฟกระชาก'});
  add({date: addDays(TODAY, -5), platform: 'tiktok', source: 'sponsor', amount: 5000, note: 'แบรนด์อินเวอร์เตอร์ (คลิปเดี่ยว)'});
  db.income.push(...income);

  const extra: [string, string, ClipMeta['status']][] = [
    ['s-meter-read', 'อ่านมิเตอร์ไฟเองเป็นไหม 3 ขั้นตอน', 'approved'],
    ['s-breaker-trip', 'เบรกเกอร์ตัดบ่อย ต้นเหตุ 3 อย่าง', 'picked'],
  ];
  for (const [id, title, status] of extra)
    db.clips[id] = {id, title, status, sample: true, createdAt: now, updatedAt: now, comments: [], publications: []};

  const ideas: [string, string, string, string][] = [
    ['s-idea-1', 'ชาร์จมือถือข้ามคืน ค่าไฟปีละกี่บาท', '1. คำนวณให้ดู', 'ไฟฟ้าในบ้าน'],
    ['s-idea-2', 'แผงโซลาร์ร้อนจัด ผลิตไฟลดลงจริงไหม', '2. ความเชื่อผิด vs ความจริง', 'โซลาร์เซลล์'],
    ['s-idea-3', 'วัดจริง หม้อหุงข้าวโหมดอุ่น กินไฟแค่ไหน', '3. ทดลองวัดจริง / ก่อน-หลัง', 'ไฟฟ้าในบ้าน'],
    ['s-idea-4', '3 สัญญาณ อินเวอร์เตอร์ต้องเช็ก', '4. ลิสต์ 3 ข้อ', 'โซลาร์เซลล์'],
  ];
  db.sampleIdeas = ideas.map(([id, title, style, pillar], i) => ({
    key: `sample#${i + 1}`,
    file: 'sample',
    n: i + 1,
    id,
    title,
    style,
    pillar,
    hook: '(ตัวอย่าง)',
    outline: [],
    realFootage: '(ตัวอย่าง)',
    whyNow: '',
    sample: true,
  })) as Idea[];
  save(true);
}

export function clearSample(persist = true) {
  const db = getDb();
  db.income = db.income.filter((i) => i.origin !== 'sample');
  db.views = db.views.filter((v) => v.origin !== 'sample');
  for (const [id, c] of Object.entries(db.clips)) if (c.sample) delete db.clips[id];
  db.sampleIdeas = [];
  if (persist) save(true);
}
