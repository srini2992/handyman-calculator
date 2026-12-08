import type { CatalogItem } from '../engine';

const HEAD = ['key', 'section', 'name', 'unit', 'price', 'buffer', 'returnable', 'query', 'priceBasis', 'priceDate', 'note', 'hdUrl', 'lowesUrl'] as const;
const q = (v: unknown) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

export const catalogToCsv = (items: CatalogItem[]) =>
  [HEAD.join(','), ...items.map((i) => HEAD.map((h) => q((i as unknown as Record<string, unknown>)[h])).join(','))].join('\n');

export function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = []; let cur = ''; let inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else inQ = false; } else cur += ch; }
    else if (ch === '"') inQ = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some((c) => c !== '')) rows.push(row); row = []; }
    else cur += ch;
  }
  row.push(cur); if (row.some((c) => c !== '')) rows.push(row);
  return rows;
}

/** Merge CSV rows into the catalog by key (new keys are appended). */
export function applyCsv(text: string, current: CatalogItem[]): { items: CatalogItem[]; updated: number; added: number } {
  const [head, ...rows] = parseCsv(text);
  if (!head) throw new Error('Empty CSV');
  const idx = (h: string) => head.indexOf(h);
  if (idx('key') < 0 || idx('name') < 0 || idx('price') < 0) throw new Error('CSV needs at least key, name and price columns');
  const map = new Map(current.map((c) => [c.key, c]));
  let updated = 0, added = 0;
  for (const r of rows) {
    const g = (h: string) => (idx(h) >= 0 ? r[idx(h)] : undefined);
    const key = g('key')!.trim(); if (!key) continue;
    const prev = map.get(key);
    const buffer = Number(g('buffer') ?? prev?.buffer ?? 0);
    const item: CatalogItem = {
      key, section: Number(g('section') ?? prev?.section ?? 1), name: g('name') ?? prev?.name ?? key, unit: g('unit') ?? prev?.unit ?? 'each',
      price: Number(g('price') ?? prev?.price ?? 0), buffer: Number.isFinite(buffer) ? buffer : 0,
      returnable: (g('returnable') ?? String(prev?.returnable ?? buffer > 0)).toLowerCase() === 'true',
      query: g('query') ?? prev?.query ?? g('name') ?? key, priceBasis: g('priceBasis') ?? prev?.priceBasis ?? 'Estimate',
      priceDate: g('priceDate') ?? prev?.priceDate ?? new Date().toISOString().slice(0, 10), note: g('note') ?? prev?.note ?? '',
      hdUrl: g('hdUrl') || prev?.hdUrl, lowesUrl: g('lowesUrl') || prev?.lowesUrl,
    };
    if (prev) updated++; else added++;
    map.set(key, item);
  }
  return { items: [...map.values()], updated, added };
}
