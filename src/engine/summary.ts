import type { MaterialTotals } from './materials';
import type { LaborResult } from './labor';
import type { Project } from './types';

/**
 * Labor and materials are priced separately:
 *  - Labor price = (labor + subs + permits/fees) + overhead + profit + contingency, raised to the minimum job charge.
 *  - Materials price = materials + sales tax + markup (0 when the homeowner buys materials from the list).
 *  - Total = labor price + materials price + approved change orders.
 * The handyman can agree a final labor price and a final materials price separately after bargaining.
 */
export interface Summary {
  /** false = homeowner buys materials from the list; they are excluded from the price. */
  materialsIncluded: boolean;
  /** Estimated cost (incl. tax) of the materials the homeowner buys when not supplied; 0 otherwise. */
  clientMaterials: number;
  laborEstimated: number; approvedLabor: boolean; materialsBuy: number; tax: number; materialsMarkup: number; permits: number; labor: number; subs: number; changeOrders: number;
  /** Labor-side cost (labor + subs + permits/fees) that overhead, profit and contingency are applied to. */
  laborBase: number; overhead: number; profit: number; contingency: number; minChargeAdj: number;
  /** Quoted prices (before any agreed discount). */
  laborPrice: number; materialsPrice: number;
  /** Final prices: agreed values when set, otherwise the quoted ones. */
  laborFinal: number; materialsFinal: number; laborDiscount: number; materialsDiscount: number;
  base: number; subtotal: number; grand: number;
  /** Calculated price before any agreed discount (incl. change orders); equals grand when nothing is agreed. */
  quoted: number; agreed: boolean; discount: number; discountPct: number; netProfit: number;
  materialsNetIfReturned: number; costPerSqft: number; deposit: number;
  schedule: { label: string; pct: number; amount: number }[]; scheduleTotalPct: number;
  client: { materials: number; labor: number; changeOrders: number; total: number };
}

const pos = (v: number | null | undefined): v is number => v != null && v > 0;

export function computeSummary(p: Project, mt: MaterialTotals, lab: LaborResult): Summary {
  const b = p.business;
  const materialsIncluded = p.inputs.materialsIncluded !== false;
  const materialsBuy = materialsIncluded ? mt.taxableBuy : 0;
  const tax = materialsIncluded ? mt.tax : 0;
  const materialsMarkup = materialsBuy * (b.markupMaterials / 100);
  const clientMaterials = materialsIncluded ? 0 : mt.taxableBuy + mt.tax;
  const permits = mt.nonTaxableBuy;
  const approved = pos(b.approvedLabor);
  const laborCost = approved ? (b.approvedLabor as number) : lab.labor;
  const subsCost = approved ? 0 : lab.subs;
  const changeOrders = p.changeOrders.filter((c) => c.approved).reduce((a, c) => a + c.price, 0);

  const laborBase = laborCost + subsCost + permits;
  const overhead = laborBase * (b.overhead / 100);
  const profit = (laborBase + overhead) * (b.profit / 100);
  const contingency = laborBase * (b.contingency / 100);
  const laborSubtotal = laborBase + overhead + profit + contingency;
  const laborPrice = Math.max(laborSubtotal, b.minCharge);
  const minChargeAdj = laborPrice - laborSubtotal;
  const materialsPrice = materialsBuy + tax + materialsMarkup;
  const quoted = laborPrice + materialsPrice + changeOrders;

  // Agreed prices. Older projects stored one agreed total: treat materials as quoted and the rest as labor.
  const legacy = pos(b.agreedTotal) && !pos(b.agreedLabor) && !pos(b.agreedMaterials);
  const agreedLabor = pos(b.agreedLabor) ? b.agreedLabor : legacy ? Math.max(0, (b.agreedTotal as number) - materialsPrice) : null;
  const agreedMaterials = materialsIncluded && pos(b.agreedMaterials) ? b.agreedMaterials : null;
  const agreed = agreedLabor != null || agreedMaterials != null;
  const laborFinal = agreedLabor ?? laborPrice;
  const materialsFinal = agreedMaterials ?? materialsPrice;
  const grand = laborFinal + materialsFinal + changeOrders;
  const discount = quoted - grand;
  const deposit = grand * (b.depositPct / 100);
  const schedule = [
    { label: 'Deposit at signing', pct: b.depositPct, amount: deposit },
    ...b.schedule.map((s) => ({ label: s.label, pct: s.pct, amount: grand * (s.pct / 100) })),
  ];
  return {
    materialsIncluded, clientMaterials,
    laborEstimated: lab.total, approvedLabor: approved, materialsBuy, tax, materialsMarkup, permits, labor: laborCost, subs: subsCost, changeOrders,
    laborBase, overhead, profit, contingency, minChargeAdj, laborPrice, materialsPrice, laborFinal, materialsFinal,
    laborDiscount: laborPrice - laborFinal, materialsDiscount: materialsPrice - materialsFinal,
    base: laborBase + materialsPrice, subtotal: laborSubtotal + materialsPrice + changeOrders, grand, quoted, agreed, discount,
    discountPct: quoted > 0 ? (discount / quoted) * 100 : 0,
    // Your profit = labor profit + materials markup + minimum-charge top-up, minus any discount given.
    netProfit: profit + materialsMarkup + minChargeAdj - discount,
    materialsNetIfReturned: mt.grandReturned,
    costPerSqft: p.inputs.jobType === 'basement' && p.inputs.sqft > 0 ? grand / p.inputs.sqft : 0,
    deposit, schedule, scheduleTotalPct: schedule.reduce((a, s) => a + s.pct, 0),
    client: { materials: materialsFinal, labor: laborFinal, changeOrders, total: grand },
  };
}
