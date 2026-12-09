import type { MaterialTotals } from './materials';
import type { LaborResult } from './labor';
import type { Project } from './types';

export interface Summary {
  /** false = labor-only quote (client buys materials; they are excluded from the price). */
  materialsIncluded: boolean;
  /** Estimated cost (incl. tax) of the taxable materials the client buys themselves in a labor-only quote; 0 otherwise. */
  clientMaterials: number;
  laborEstimated: number; approvedLabor: boolean; materialsBuy: number; tax: number; materialsMarkup: number; permits: number; labor: number; subs: number; changeOrders: number;
  base: number; overhead: number; profit: number; contingency: number; subtotal: number; minChargeAdj: number; grand: number;
  /** Calculated price before any agreed discount; equals grand when no agreed total is set. */
  quoted: number; agreed: boolean; discount: number; discountPct: number; netProfit: number;
  materialsNetIfReturned: number; costPerSqft: number; deposit: number;
  schedule: { label: string; pct: number; amount: number }[]; scheduleTotalPct: number;
  client: { materials: number; labor: number; subs: number; permits: number; changeOrders: number; total: number; factor: number };
}

export function computeSummary(p: Project, mt: MaterialTotals, lab: LaborResult): Summary {
  const b = p.business;
  const materialsIncluded = p.inputs.materialsIncluded !== false;
  const materialsBuy = materialsIncluded ? mt.taxableBuy : 0;
  const tax = materialsIncluded ? mt.tax : 0;
  const materialsMarkup = materialsBuy * (b.markupMaterials / 100);
  const clientMaterials = materialsIncluded ? 0 : mt.taxableBuy + mt.tax;
  const permits = mt.nonTaxableBuy;
  const approved = b.approvedLabor != null && b.approvedLabor > 0;
  const laborCost = approved ? (b.approvedLabor as number) : lab.labor;
  const subsCost = approved ? 0 : lab.subs;
  const changeOrders = p.changeOrders.filter((c) => c.approved).reduce((a, c) => a + c.price, 0);
  const base = materialsBuy + tax + materialsMarkup + laborCost + subsCost + permits;
  const overhead = base * (b.overhead / 100);
  const profit = (base + overhead) * (b.profit / 100);
  const contingency = base * (b.contingency / 100);
  const subtotal = base + overhead + profit + contingency + changeOrders;
  const quoted = Math.max(subtotal, b.minCharge);
  const minChargeAdj = quoted - subtotal;
  // Final agreed price (after bargaining) replaces the quote; approved change orders are added on top of it.
  const agreed = b.agreedTotal != null && b.agreedTotal > 0;
  const grand = agreed ? (b.agreedTotal as number) + changeOrders : quoted;
  const discount = quoted - grand;
  const factor = base > 0 ? (grand - changeOrders) / base : 1;
  const deposit = grand * (b.depositPct / 100);
  const schedule = [
    { label: 'Deposit at signing', pct: b.depositPct, amount: deposit },
    ...b.schedule.map((s) => ({ label: s.label, pct: s.pct, amount: grand * (s.pct / 100) })),
  ];
  return {
    materialsIncluded, clientMaterials,
    laborEstimated: lab.total, approvedLabor: approved, materialsBuy, tax, materialsMarkup, permits, labor: laborCost, subs: subsCost, changeOrders, base, overhead, profit, contingency,
    subtotal, minChargeAdj, grand, quoted, agreed, discount, discountPct: quoted > 0 ? (discount / quoted) * 100 : 0,
    netProfit: profit + minChargeAdj - discount, materialsNetIfReturned: mt.grandReturned, costPerSqft: p.inputs.sqft > 0 ? grand / p.inputs.sqft : 0,
    deposit, schedule, scheduleTotalPct: schedule.reduce((a, s) => a + s.pct, 0),
    client: {
      materials: (materialsBuy + tax + materialsMarkup) * factor, labor: laborCost * factor, subs: subsCost * factor,
      permits: permits * factor, changeOrders, total: grand, factor,
    },
  };
}
