// The channel's product catalog (<repo>/products/products.json): what selling clips are about and which
// affiliate / shop links go into each platform's caption. Research (research/products-*.json) adds candidates
// switched off; the owner switches one on and pastes their affiliate links.
import fs from 'node:fs';
import path from 'node:path';
import {REPO_ROOT} from './store';

export interface Product {
  id: string;
  name: string;
  problem?: string;
  features?: string[];
  links: {tiktokShop?: string; shopee?: string; lazada?: string};
  active?: boolean;
  candidate?: boolean; // found by research, not chosen yet
  why?: string; // why it sells (research)
  priceRange?: string;
  commission?: string;
  sources?: string[];
  foundAt?: string;
}

export const PRODUCTS_FILE = path.join(REPO_ROOT, 'products', 'products.json');
export const RESEARCH_DIR = path.join(REPO_ROOT, 'research');

function readFile(): {_readme?: string; products: Product[]} {
  try {
    return JSON.parse(fs.readFileSync(PRODUCTS_FILE, 'utf8'));
  } catch {
    return {products: []};
  }
}

export function listProducts(): Product[] {
  return (readFile().products ?? []).filter((p) => p.id && p.name).map((p) => ({...p, links: p.links ?? {}}));
}

export function saveProducts(products: Product[]) {
  const f = readFile();
  fs.mkdirSync(path.dirname(PRODUCTS_FILE), {recursive: true});
  fs.writeFileSync(PRODUCTS_FILE, JSON.stringify({...f, products}, null, 2));
}

export const activeProducts = () => listProducts().filter((p) => p.active !== false && !p.candidate);
export const productById = (id?: string) => (id ? listProducts().find((p) => p.id === id) : undefined);

export const linkFor = (url: string | undefined, clipId: string) => (url ? url.replaceAll('{clip}', encodeURIComponent(clipId)) : undefined);

export const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);

// Product from a brief: reuse an existing one with the same name, else add it (active).
export function upsertProduct(input: {name: string; links?: Product['links']; features?: string[]; problem?: string}): Product {
  const all = listProducts();
  const norm = (s: string) => s.replace(/\s+/g, '').toLowerCase();
  let p = all.find((x) => norm(x.name) === norm(input.name));
  if (p) {
    p.links = {...p.links, ...Object.fromEntries(Object.entries(input.links ?? {}).filter(([, v]) => v))};
    p.active = true;
    p.candidate = false;
  } else {
    const base = slug(input.name) || 'product';
    let id = base;
    for (let i = 2; all.some((x) => x.id === id); i++) id = `${base}-${i}`;
    p = {id: id === 'product' ? `product-${Date.now().toString(36)}` : id, name: input.name, links: input.links ?? {}, features: input.features, problem: input.problem, active: true};
    all.push(p);
  }
  saveProducts(all);
  return p;
}

export function latestResearch(): {file?: string; products: any[]; tips?: string; at?: string} {
  if (!fs.existsSync(RESEARCH_DIR)) return {products: []};
  const files = fs.readdirSync(RESEARCH_DIR).filter((f) => /^products-.*\.json$/.test(f)).sort();
  const tipsFile = path.join(RESEARCH_DIR, 'selling-tips.md');
  const tips = fs.existsSync(tipsFile) ? fs.readFileSync(tipsFile, 'utf8') : undefined;
  const last = files.at(-1);
  if (!last) return {products: [], tips};
  try {
    const j = JSON.parse(fs.readFileSync(path.join(RESEARCH_DIR, last), 'utf8'));
    return {file: last, products: j.products ?? [], tips, at: fs.statSync(path.join(RESEARCH_DIR, last)).mtime.toISOString()};
  } catch {
    return {file: last, products: [], tips};
  }
}

// New research candidates go into the catalog switched off. Returns how many were added.
export function mergeResearch(): number {
  const r = latestResearch();
  const all = listProducts();
  let added = 0;
  for (const c of r.products) {
    if (!c?.name) continue;
    const id = c.id ? slug(String(c.id)) : slug(String(c.name));
    if (!id || all.some((x) => x.id === id || x.name === c.name)) continue;
    all.push({
      id,
      name: String(c.name),
      problem: c.problem,
      features: Array.isArray(c.features) ? c.features.map(String) : undefined,
      links: {},
      active: false,
      candidate: true,
      why: c.why,
      priceRange: c.priceRange,
      commission: c.commission,
      sources: Array.isArray(c.sources) ? c.sources.map(String).slice(0, 5) : undefined,
      foundAt: r.at,
    });
    added++;
  }
  if (added) saveProducts(all);
  return added;
}
