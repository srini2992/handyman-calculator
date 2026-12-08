import type { MaterialTotals } from './materials';
import type { LaborResult } from './labor';
import type { Project } from './types';

export interface Summary {
  laborEstimated: number; approvedLabor: boolean; materialsBuy: number; tax: number; materialsMarkup: number; permits: number; labor: number; subs: number; changeOrders: number;
  base: number; overhead: number; profit: number; contingency: number; subtotal: number; minChargeAdj: number; grand: number;
  materialsNetIfReturned: number; costPerSqft: number; deposit: number;
  schedule: { label: string; pct: number; amount: number }[]; scheduleTotalPct: number;
  client: { materials: number; labor: number; subs: number; permits: number; changeOrders: number; total: number; factor: number };
}

export function computeSummary(p: Project, mt: MaterialTotals, lab: LaborResult): Summary {
  const b = p.business;
  const materialsBuy = mt.taxableBuy;
  const tax = mt.tax;
  const materialsMarkup = materialsBuy * (b.markupMaterials / 100);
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
  const grand = Math.max(subtotal, b.minCharge);
  const minChargeAdj = grand - subtotal;
  const factor = base > 0 ? (grand - changeOrders) / base : 1;
  const deposit = grand * (b.depositPct / 100);
  const schedule = [
    { label: 'Deposit at signing', pct: b.depositPct, amount: deposit },
    ...b.schedule.map((s) => ({ label: s.label, pct: s.pct, amount: grand * (s.pct / 100) })),
  ];
  return {
    laborEstimated: lab.total, approvedLabor: approved, materialsBuy, tax, materialsMarkup, permits, labor: laborCost, subs: subsCost, changeOrders, base, overhead, profit, contingency,
    subtotal, minChargeAdj, grand, materialsNetIfReturned: mt.grandReturned, costPerSqft: p.inputs.sqft > 0 ? grand / p.inputs.sqft : 0,
    deposit, schedule, scheduleTotalPct: schedule.reduce((a, s) => a + s.pct, 0),
    client: {
      materials: (materialsBuy + tax + materialsMarkup) * factor, labor: laborCost * factor, subs: subsCost * factor,
      permits: permits * factor, changeOrders, total: grand, factor,
    },
  };
}
