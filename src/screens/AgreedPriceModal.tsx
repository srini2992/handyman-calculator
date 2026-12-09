import { useState } from 'react';
import { Handshake, TrendingDown, TrendingUp } from 'lucide-react';
import type { Estimate } from '../engine';
import { Banner, Modal, NumField, money0 } from '../ui/ui';

/**
 * Asks the handyman for the final price agreed with the client after discounts / bargaining.
 * The agreed amount excludes approved change orders (those are added on top automatically).
 */
export default function AgreedPriceModal({ est, current, onSave, onClose, reason }: {
  est: Estimate; current: number | null; onSave: (v: number | null) => void; onClose: () => void; reason?: string;
}) {
  const s = est.summary;
  const list = s.quoted - s.changeOrders; // quoted price without change orders
  const [v, setV] = useState<number | null>(current ?? Math.round(list));
  const amt = v ?? 0;
  const discount = list - amt;
  const pct = list > 0 ? (discount / list) * 100 : 0;
  const profitAfter = s.profit + s.minChargeAdj - discount;
  const roundDown = (step: number) => Math.floor(list / step) * step;
  const chips = [
    { label: 'Quoted', v: Math.round(list) },
    { label: '−5%', v: Math.round(list * 0.95) },
    { label: '−10%', v: Math.round(list * 0.9) },
    { label: 'Round ↓ $500', v: roundDown(500) },
    { label: 'Round ↓ $1k', v: roundDown(1000) },
  ];

  return (
    <Modal title="Final agreed price" icon={Handshake} onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm text-ink-600 dark:text-ink-300">
          {reason ?? 'After discounts and bargaining, what did the client agree to pay?'} This price is used for the payment schedule, client link and exports.
        </p>
        <div className="flex items-center justify-between rounded-2xl bg-ink-50 px-4 py-3 dark:bg-ink-800/60">
          <span className="text-sm font-medium text-ink-500">Your quote</span>
          <span className="text-lg font-extrabold">{money0(list)}</span>
        </div>
        <NumField label="Client agreed to pay" prefix="$" value={v} onChange={(n) => setV(n)} step={100} allowNull placeholder={String(Math.round(list))} />
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
          {chips.map((c) => <button key={c.label} type="button" className={`chip ${amt === c.v ? 'chip-on' : ''}`} onClick={() => setV(c.v)}>{c.label}</button>)}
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
          {current != null && <button className="btn btn-ghost" onClick={() => { onSave(null); onClose(); }}>Clear, use quote</button>}
          <button className="btn sm:ml-auto" onClick={onClose}>Later</button>
          <button className="btn btn-primary" disabled={!amt} onClick={() => { onSave(amt); onClose(); }}>Save agreed price</button>
        </div>
      </div>
    </Modal>
  );
}
