import { BUFFER_MAX, BUFFER_MIN_QTY, NON_TAXABLE_SECTIONS, sectionLabel } from './config';
import { derive, cl, type Ctx } from './derive';
import { hdSearchUrl, lowesSearchUrl, storeLink } from './links';
import { RULES } from './rules';
import { jobDef, jobMaterials } from './jobs';
import type { CatalogItem, CustomLine, Inputs, LineOverride } from './types';

export interface MaterialLine {
  id: string; // catalog key or custom id
  custom: boolean;
  section: number; sectionLabel: string; name: string;
  qtyNeeded: number; buffer: number; qtyToBuy: number; unit: string; price: number;
  costToBuy: number; costIfReturned: number; reason: string;
  priceBasis: string; priceDate: string; hdUrl: string; lowesUrl: string; hdIsSearch: boolean; lowesIsSearch: boolean;
  include: boolean; returnable: boolean; taxable: boolean; pack?: number;
  store?: string; storeUrl?: string;
  hdPrice?: number; lowesPrice?: number; bought: boolean; qtyOverridden: boolean; autoQty: number;
}

/** Qty to Buy = ROUNDUP(Qty Needed x (1 + Buffer %)) (rounded up to whole packs/cartons when a pack size applies). */
export function qtyToBuy(needed: number, buffer: number, pack?: number): number {
  const raw = needed * (1 + buffer);
  if (pack && pack > 0) return cl(raw / pack) * pack;
  return cl(raw);
}

export interface RemovedLine { id: string; name: string; section: number; sectionLabel: string }
export interface MaterialsResult { lines: MaterialLine[]; removed: RemovedLine[]; ctx: Ctx }

export function generateMaterials(
  inputs: Inputs, catalog: CatalogItem[], overrides: Record<string, LineOverride> = {}, customLines: CustomLine[] = [],
): MaterialsResult {
  const ctx = derive(inputs);
  const lines: MaterialLine[] = [];
  const removed: RemovedLine[] = [];
  const bufOverride = inputs.adv.bufferOverridePct;

  // Item-based jobs take quantities from their work items; the basement rules only run for basement jobs.
  const jobQty = jobDef(inputs.jobType) ? jobMaterials(inputs.jobType, inputs.job) : null;

  for (const item of catalog) {
    let res: { qty: number; reason: string; price?: number; pack?: number } | null | undefined;
    if (jobQty) res = jobQty[item.key];
    else { const rule = RULES[item.key]; if (!rule) continue; res = rule(ctx); }
    if (!res || !(res.qty > 0)) continue;
    const o = overrides[item.key] ?? {};
    if (o.removed) { removed.push({ id: item.key, name: item.name, section: item.section, sectionLabel: sectionLabel(item.section) }); continue; }
    const autoQty = res.qty;
    const needed = o.qty ?? autoQty;
    // Buffer policy: capped, and no buffer on tiny quantities (a % of 3 boxes would round up a whole extra unit).
    const wanted = item.returnable ? (bufOverride != null ? bufOverride / 100 : item.buffer) : item.buffer;
    const baseBuf = needed < BUFFER_MIN_QTY ? 0 : Math.min(wanted, BUFFER_MAX);
    const buffer = o.buffer ?? baseBuf;
    const price = o.price ?? res.price ?? item.price;
    const q = qtyToBuy(needed, buffer, res.pack);
    const sl = storeLink(item.name, item.query);
    const hdUrl = o.hdUrl || item.hdUrl || hdSearchUrl(item.query);
    const lowesUrl = o.lowesUrl || item.lowesUrl || lowesSearchUrl(item.query);
    lines.push({
      id: item.key, custom: false, section: item.section, sectionLabel: sectionLabel(item.section), name: item.name,
      qtyNeeded: needed, buffer, qtyToBuy: q, unit: item.unit, price, costToBuy: q * price, costIfReturned: needed * price,
      reason: res.reason || item.note, priceBasis: o.priceBasis ?? item.priceBasis, priceDate: item.priceDate,
      hdUrl, lowesUrl, hdIsSearch: !(o.hdUrl || item.hdUrl), lowesIsSearch: !(o.lowesUrl || item.lowesUrl),
      include: o.include ?? true, returnable: item.returnable && buffer > 0, taxable: !NON_TAXABLE_SECTIONS.includes(item.section),
      pack: res.pack, store: sl?.store, storeUrl: sl?.url, hdPrice: o.hdPrice, lowesPrice: o.lowesPrice, bought: !!o.bought, qtyOverridden: o.qty != null, autoQty,
    });
  }
  for (const cl_ of customLines) {
    const o = overrides[cl_.id] ?? {};
    const needed = o.qty ?? cl_.qty;
    const buffer = o.buffer ?? cl_.buffer;
    const price = o.price ?? cl_.price;
    const q = qtyToBuy(needed, buffer);
    lines.push({
      id: cl_.id, custom: true, section: cl_.section, sectionLabel: sectionLabel(cl_.section), name: cl_.name,
      qtyNeeded: needed, buffer, qtyToBuy: q, unit: cl_.unit, price, costToBuy: q * price, costIfReturned: needed * price,
      reason: cl_.reason || 'Custom line', priceBasis: o.priceBasis ?? 'Quote', priceDate: new Date().toISOString().slice(0, 10),
      hdUrl: o.hdUrl ?? hdSearchUrl(cl_.name), lowesUrl: o.lowesUrl ?? lowesSearchUrl(cl_.name), hdIsSearch: !o.hdUrl, lowesIsSearch: !o.lowesUrl,
      include: o.include ?? cl_.include, returnable: buffer > 0, taxable: !NON_TAXABLE_SECTIONS.includes(cl_.section),
      hdPrice: o.hdPrice, lowesPrice: o.lowesPrice, bought: !!o.bought, qtyOverridden: o.qty != null, autoQty: cl_.qty,
    });
  }
  lines.sort((a, b) => a.section - b.section); // stable: catalog order kept within a section
  return { lines, removed, ctx };
}

export interface MaterialTotals {
  bySection: { section: number; label: string; costToBuy: number; costIfReturned: number; count: number }[];
  taxableBuy: number; taxableReturned: number; nonTaxableBuy: number; nonTaxableReturned: number;
  tax: number; taxIfReturned: number; grandBuy: number; grandReturned: number;
  hdTotal: number; lowesTotal: number; compareLines: number;
}

export function materialTotals(lines: MaterialLine[], taxRatePct: number): MaterialTotals {
  const inc = lines.filter((l) => l.include);
  const map = new Map<number, MaterialTotals['bySection'][number]>();
  for (const l of inc) {
    const s = map.get(l.section) ?? { section: l.section, label: l.sectionLabel, costToBuy: 0, costIfReturned: 0, count: 0 };
    s.costToBuy += l.costToBuy; s.costIfReturned += l.costIfReturned; s.count++;
    map.set(l.section, s);
  }
  const sum = (f: (l: MaterialLine) => number, taxable: boolean) => inc.filter((l) => l.taxable === taxable).reduce((a, l) => a + f(l), 0);
  const taxableBuy = sum((l) => l.costToBuy, true), taxableReturned = sum((l) => l.costIfReturned, true);
  const nonTaxableBuy = sum((l) => l.costToBuy, false), nonTaxableReturned = sum((l) => l.costIfReturned, false);
  const rate = taxRatePct / 100;
  let hd = 0, lo = 0, cmp = 0;
  for (const l of inc) {
    if (l.hdPrice != null || l.lowesPrice != null) cmp++;
    hd += l.qtyToBuy * (l.hdPrice ?? l.price);
    lo += l.qtyToBuy * (l.lowesPrice ?? l.price);
  }
  return {
    bySection: [...map.values()].sort((a, b) => a.section - b.section),
    taxableBuy, taxableReturned, nonTaxableBuy, nonTaxableReturned,
    tax: taxableBuy * rate, taxIfReturned: taxableReturned * rate,
    grandBuy: taxableBuy * (1 + rate) + nonTaxableBuy, grandReturned: taxableReturned * (1 + rate) + nonTaxableReturned,
    hdTotal: hd, lowesTotal: lo, compareLines: cmp,
  };
}

export function returnList(lines: MaterialLine[]) {
  return lines
    .filter((l) => l.include && l.returnable)
    .map((l) => {
      const keep = l.pack ? cl(l.qtyNeeded / l.pack) * l.pack : cl(l.qtyNeeded);
      const qty = Math.max(0, l.qtyToBuy - keep);
      return { line: l, qty, amount: qty * l.price };
    })
    .filter((x) => x.qty > 0);
}
