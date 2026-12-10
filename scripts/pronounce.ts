// Google's Thai voices have no custom pronunciation support, so technical terms are spelled out
// before synthesis. Subtitles keep the original text. Add words here when a voice reads one wrong.
const RULES: [RegExp, string][] = [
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
  [/\bSEER\b/g, 'ซีร์'],
  [/÷/g, ' หารด้วย '],
  [/×/g, ' คูณ '],
  [/≈/g, ' ประมาณ '],
  [/(\d),(\d{3})/g, '$1$2'], // 12,000 -> 12000 reads as a number
];

// Spoken Thai says วัตต์ with a rising tone (กิโลหวัด), but TTS reads the spelling as "วัด". Applied last so it
// also catches the words the unit rules above produce.
const SPOKEN: [RegExp, string][] = [[/วัตต์/g, 'หวัด']];

export const pronounce = (text: string) =>
  [...RULES, ...SPOKEN].reduce((t, [re, to]) => t.replace(re, to), text).replace(/\s+/g, ' ').trim();
