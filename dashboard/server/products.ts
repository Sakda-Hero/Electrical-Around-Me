// The channel's product catalog (<repo>/products/products.json): what selling clips are about and which
// affiliate / shop links go into each platform's caption.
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
}

export const PRODUCTS_FILE = path.join(REPO_ROOT, 'products', 'products.json');

export function listProducts(): Product[] {
  try {
    return (JSON.parse(fs.readFileSync(PRODUCTS_FILE, 'utf8')).products ?? []).filter((p: Product) => p.id && p.name);
  } catch {
    return [];
  }
}

export const activeProducts = () => listProducts().filter((p) => p.active !== false);
export const productById = (id?: string) => (id ? listProducts().find((p) => p.id === id) : undefined);

export const linkFor = (url: string | undefined, clipId: string) => (url ? url.replaceAll('{clip}', encodeURIComponent(clipId)) : undefined);
