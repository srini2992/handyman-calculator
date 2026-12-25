import { useState } from 'react';
import { Handshake, HardHat, Package, TrendingDown, TrendingUp } from 'lucide-react';
import type { Estimate } from '../engine';
import { Banner, Modal, NumField, money0 } from '../ui/ui';

export interface AgreedPrices { labor: number | null; materials: number | null }

/**
 * Asks the handyman for the final prices agreed with the client after discounts / bargaining.
 * Labor and materials are agreed separately; approved change orders are added on top automatically.
 */
export default function AgreedPriceModal({ est, current, onSave, onClose, reason }: {
  est: Estimate; current: AgreedPrices; onSave: (v: AgreedPrices | null) => void; onClose: () => void; reason?: string;
}) {
  const s = est.summary;
  const mi = s.materialsIncluded;
  const [lab, setLab] = useState<number | null>(current.labor ?? Math.round(s.laborFinal));
  const [mat, setMat] = useState<number | null>(mi ? current.materials ?? Math.round(s.materialsFinal) : null);
  const l = lab ?? 0;
  const m = mi ? mat ?? 0 : 0;
  const list = s.laborPrice + (mi ? s.materialsPrice : 0);
  const discount = list - (l + m);
  const pct = list > 0 ? (discount / list) * 100 : 0;
  const profitAfter = s.profit + s.materialsMarkup + s.minChargeAdj - discount;
  const step = s.laborPrice >= 5000 ? 500 : s.laborPrice >= 1000 ? 100 : 25;
  const chips = [
    { label: 'Quoted', v: Math.round(s.laborPrice) },
    { label: '−5%', v: Math.round(s.laborPrice * 0.95) },
    { label: '−10%', v: Math.round(s.laborPrice * 0.9) },
    { label: `Round ↓ $${step}`, v: Math.floor(s.laborPrice / step) * step },
  ];
  const any = current.labor != null || current.materials != null;

  return (
    <Modal title="Final agreed price" icon={Handshake} onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm text-ink-600 dark:text-ink-300">
          {reason ?? 'After discounts and bargaining, what did the client agree to pay?'} Labor and materials are agreed separately and used for the payment schedule, client link and exports.
        </p>

        <section className="rounded-2xl border border-sky-200 bg-sky-50/50 p-3 dark:border-sky-900 dark:bg-sky-950/20">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="flex items-center gap-1.5 font-bold"><HardHat className="h-4 w-4 text-sky-600" />Labor</span>
            <span className="text-ink-500">quoted <b className="text-ink-800 dark:text-ink-100">{money0(s.laborPrice)}</b></span>
          </div>
          <NumField label="Agreed labor price" prefix="$" value={lab} onChange={setLab} step={step} allowNull placeholder={String(Math.round(s.laborPrice))} />
          <div className="no-scrollbar -mx-1 mt-2 flex gap-2 overflow-x-auto px-1">
            {chips.map((c) => <button key={c.label} type="button" className={`chip ${l === c.v ? 'chip-on' : ''}`} onClick={() => setLab(c.v)}>{c.label}</button>)}
          </div>
        </section>

        {mi ? (
          <section className="rounded-2xl border border-brand-200 bg-brand-50/40 p-3 dark:border-brand-900 dark:bg-brand-950/20">
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="flex items-center gap-1.5 font-bold"><Package className="h-4 w-4 text-brand-600" />Materials</span>
              <span className="text-ink-500">quoted <b className="text-ink-800 dark:text-ink-100">{money0(s.materialsPrice)}</b></span>
            </div>
            <NumField label="Agreed materials price" prefix="$" value={mat} onChange={setMat} step={step} allowNull placeholder={String(Math.round(s.materialsPrice))} />
            {s.materialsPrice > 0 && m < s.materialsPrice - s.materialsMarkup - 0.5 && <p className="mt-1 text-xs text-amber-600">Below your materials cost ({money0(s.materialsPrice - s.materialsMarkup)}).</p>}
          </section>
        ) : (
          <p className="rounded-2xl bg-ink-50 p-3 text-sm text-ink-600 dark:bg-ink-800/60 dark:text-ink-300">
            <Package className="mr-1 inline h-4 w-4" />Homeowner buys the materials (~{money0(s.clientMaterials)}), so only labor is agreed.
          </p>
        )}

        <div className="flex items-center justify-between rounded-2xl bg-ink-900 px-4 py-3 text-white dark:bg-ink-800">
          <span className="text-sm font-medium text-ink-300">Total agreed</span>
          <span className="text-xl font-extrabold tabular-nums">{money0(l + m)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl border border-ink-100 p-3 dark:border-ink-800">
            <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-ink-500">
              {discount >= 0 ? <TrendingDown className="h-3.5 w-3.5 text-amber-500" /> : <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />}{discount >= 0 ? 'Discount' : 'Above quote'}
            </div>
            <div className="mt-0.5 text-lg font-bold">{money0(Math.abs(discount))} <span className="text-xs font-semibold text-ink-400">{Math.abs(pct).toFixed(1)}%</span></div>
          </div>
          <div className={`rounded-2xl border p-3 ${profitAfter < 0 ? 'border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/40' : 'border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/30'}`}>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">Your profit after</div>
            <div className={`mt-0.5 text-lg font-bold ${profitAfter < 0 ? 'text-red-600' : 'text-emerald-700 dark:text-emerald-400'}`}>{money0(profitAfter)}</div>
          </div>
        </div>
        {profitAfter < 0 && <Banner kind="error">At this price you lose money (overhead is still covered: {money0(s.overhead)}). Consider a smaller discount.</Banner>}
        {s.changeOrders > 0 && <p className="text-xs text-ink-500">Approved change orders ({money0(s.changeOrders)}) are added on top.</p>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          {any && <button className="btn btn-ghost" onClick={() => { onSave(null); onClose(); }}>Clear, use quote</button>}
          <button className="btn sm:ml-auto" onClick={onClose}>Later</button>
          <button className="btn btn-primary" disabled={!(l + m)} onClick={() => { onSave({ labor: lab, materials: mi ? mat : null }); onClose(); }}>Save agreed price</button>
        </div>
      </div>
    </Modal>
  );
}
