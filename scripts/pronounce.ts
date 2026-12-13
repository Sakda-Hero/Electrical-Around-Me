// Google's Thai voices have no custom pronunciation support, so technical terms are spelled out
// before synthesis. Subtitles keep the original text. Add words here when a voice reads one wrong.
const RULES: [RegExp, string][] = [
  // prices with satang are said as baht and satang: 4.13 บาท -> สี่บาท สิบสามสตางค์ (engines said "สี่จุดหนึ่งสาม")
  [/(\d[\d,]*)\.(\d{2})\s*บาท/g, '$1บาท $2สตางค์'],
  // ranges: 26-27 องศา -> 26 ถึง 27 องศา (engines read the dash as "ขีด" or skip it)
  [/(\d)\s*[-–]\s*(\d)/g, '$1 ถึง $2'],
  // "per": บาท/หน่วย -> บาทต่อหน่วย
  [/\s*\/\s*(หน่วย|เดือน|ปี|วัน|ชม\.|ชั่วโมง|คืน|kWh)/g, ' ต่อ$1'],
  [/ไฟแลบ/g, 'ไฟแล่บ'], // channel name: owner says ไฟแล่บ (falling tone); Gemini read it ไฟแล๊ป (13 Dec 2026)
  [/กฟน\./g, 'กอฟอนอ'],
  [/กฟภ\./g, 'กอฟอพอ'],
  [/\bMEA\b/g, 'เอ็มอีเอ'],
  [/\bPEA\b/g, 'พีอีเอ'],
  [/\bAC\b/g, 'เอซี'],
  [/\bDC\b/g, 'ดีซี'],
  [/\bkVA\b/g, 'เควีเอ'],
  [/(\d[\d,.]*)\s*Hz\b/g, '$1 เฮิรตซ์'],
  [/\b[Ii]nverter\b/g, 'อินเวอร์เตอร์'],
  [/\b[Bb]reaker\b/g, 'เบรกเกอร์'],
  [/ฯลฯ/g, 'และอื่นๆ'],
  [/\b1669\b/g, 'หนึ่ง หก หก เก้า'], // hotlines are read digit by digit
  [/(\d[\d,.]*)\s*kWh/gi, '$1 กิโลวัตต์ชั่วโมง'],
  [/(\d[\d,.]*)\s*kWp/gi, '$1 กิโลวัตต์พีค'],
  [/(\d[\d,.]*)\s*kW/gi, '$1 กิโลวัตต์'],
  [/(\d[\d,.]*)\s*W\b/g, '$1 วัตต์'],
  [/(\d[\d,.]*)\s*BTU/gi, '$1 บีทียู'],
  [/(\d[\d,.]*)\s*°C/g, '$1 องศา'],
  [/(\d[\d,.]*)\s*%/g, '$1 เปอร์เซ็นต์'],
  [/\bkWh\b/gi, 'กิโลวัตต์ชั่วโมง'],
  [/\bBTU\b/gi, 'บีทียู'],
  [/\bMPPT\b/g, 'เอ็มพีพีที'],
  [/\bFt\b/g, 'ค่าเอฟที'],
  [/\bTOU\b/g, 'ทีโอยู'],
  [/\bEV\b/g, 'อีวี'],
  [/\bLED\b/g, 'แอลอีดี'],
  [/\berror\b/gi, 'เออเร่อ'],
  [/\bCPR\b/g, 'ซีพีอาร์'],
  [/\bRCBO\b/g, 'อาร์ซีบีโอ'],
  [/\bRCD\b/g, 'อาร์ซีดี'],
  [/(\d[\d,.]*)\s*mA\b/g, '$1 มิลลิแอมป์'],
  [/(\d[\d,.]*)\s*A\b/g, '$1 แอมป์'],
  [/(\d[\d,.]*)\s*V\b/g, '$1 โวลต์'],
  [/มอก\./g, 'มอกอ'],
  [/(^|[^A-Za-z])T(?![A-Za-z])/g, '$1ที'], // the TEST button on an RCD ("ปุ่ม T")
  [/กม\./g, 'กิโลเมตร'],
  [/\bSEER\b/g, 'เซีย'], // owner's reading (13 Dec 2026); earlier ซีเออร์/ซีเออ
  [/ชม\./g, 'ชั่วโมง'],
  [/÷/g, ' หารด้วย '],
  [/×/g, ' คูณ '],
  [/≈/g, ' ประมาณ '],
  [/(\d),(?=\d{3})/g, '$1'], // 12,000 -> 12000 reads as a number
];

// Numbers are written out as Thai words so every engine reads them the same way: 9500 -> เก้าพันห้าร้อย,
// 0.55 -> ศูนย์จุดห้าห้า (decimals digit by digit, as Thai speakers say them; engines often say "จุดห้าสิบห้า").
const DIGIT = ['ศูนย์', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
const PLACE = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน'];
function intWords(n: number): string {
  if (n === 0) return 'ศูนย์';
  if (n >= 1_000_000) return intWords(Math.floor(n / 1_000_000)) + 'ล้าน' + (n % 1_000_000 ? intWords(n % 1_000_000) : '');
  const ds = String(n).split('').map(Number);
  let out = '';
  ds.forEach((d, i) => {
    const place = ds.length - 1 - i;
    if (d === 0) return;
    if (place === 1) out += d === 1 ? 'สิบ' : d === 2 ? 'ยี่สิบ' : DIGIT[d] + 'สิบ';
    else if (place === 0) out += d === 1 && ds.length > 1 ? 'เอ็ด' : DIGIT[d];
    else out += DIGIT[d] + PLACE[place];
  });
  return out;
}
export const thaiNumber = (s: string) => {
  const [i, f] = s.split('.');
  return intWords(Number(i)) + (f ? 'จุด' + f.split('').map((d) => DIGIT[Number(d)]).join('') : '');
};
const NUMBERS: [RegExp, (m: string) => string][] = [[/\d+(\.\d+)?/g, (m) => thaiNumber(m)]];

// Spoken Thai says วัตต์ with a rising tone (กิโลหวัด), but TTS reads the spelling as "วัด". Applied last so it
// also catches the words the unit rules above produce.
const SPOKEN: [RegExp, string][] = [
  [/วัตต์/g, 'หวัด'],
  [/โซล[่]?าร์?|[Ss]olar/g, 'โซลา'], // โซล่าร์/โซลาร์ is read โซ-ลา, never โซ-ล่า
];

export const pronounce = (text: string) => {
  let t = RULES.reduce((acc, [re, to]) => acc.replace(re, to), text);
  t = NUMBERS.reduce((acc, [re, fn]) => acc.replace(re, fn), t);
  t = SPOKEN.reduce((acc, [re, to]) => acc.replace(re, to), t);
  return t.replace(/\s+/g, ' ').trim();
};
