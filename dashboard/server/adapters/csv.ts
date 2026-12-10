// Small RFC 4180 CSV reader (quotes, commas/semicolons/tabs, BOM, CRLF). Returns rows keyed by header.
export function parseCsv(text: string): {headers: string[]; rows: Record<string, string>[]} {
  text = text.replace(/^﻿/, '');
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  const delim = [',', '\t', ';'].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
  const table: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (cell += '"'), i++;
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delim) row.push(cell), (cell = '');
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell), (cell = '');
      if (row.some((v) => v.trim() !== '')) table.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((v) => v.trim() !== '')) table.push(row);
  const headers = (table.shift() ?? []).map((h) => h.trim());
  return {headers, rows: table.map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? '').trim()])))};
}

const norm = (s: string) => s.toLowerCase().replace(/[\s_\-()./:]+/g, '');

// Find a column by any of its known names (exports change wording, and some are in Thai).
export function pick(row: Record<string, string>, aliases: string[]): string | undefined {
  const keys = Object.keys(row);
  for (const a of aliases) {
    const k = keys.find((k) => norm(k) === norm(a));
    if (k !== undefined && row[k] !== '') return row[k];
  }
  for (const a of aliases) {
    const k = keys.find((k) => norm(k).includes(norm(a)));
    if (k !== undefined && row[k] !== '') return row[k];
  }
  return undefined;
}

export function num(v: string | undefined): number | undefined {
  if (v === undefined) return undefined;
  const s = v.replace(/[,\s฿$]/g, '');
  const m = s.match(/^(-?\d+(?:\.\d+)?)([kKmM])?$/);
  if (!m) return undefined;
  return Number(m[1]) * (m[2] ? (m[2].toLowerCase() === 'k' ? 1e3 : 1e6) : 1);
}

// Accepts 2026-12-01, 01/12/2026 (day first, as Thai exports use), "Dec 1, 2026", Buddhist years (2569).
export function toDate(v: string | undefined): string | undefined {
  if (!v) return undefined;
  let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  let y: number, mo: number, d: number;
  if (m) [y, mo, d] = [+m[1], +m[2], +m[3]];
  else if ((m = v.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})/))) [d, mo, y] = [+m[1], +m[2], +m[3]];
  else {
    const t = Date.parse(v);
    if (Number.isNaN(t)) return undefined;
    return new Date(t).toISOString().slice(0, 10);
  }
  if (y > 2400) y -= 543;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
