import { Banknote, Check, CircleDollarSign, CreditCard, Landmark, Smartphone, Trash2, Wallet } from 'lucide-react';
import type { SharePayments } from '../share/shareLink';
import { AnimatedMoney, Card, ProgressRing, money, money0 } from '../ui/ui';

const METHOD_ICON: Record<string, typeof Wallet> = { Check: Landmark, Cash: Banknote, Zelle: Smartphone, Card: CreditCard, 'Bank transfer': Landmark };
const fmtDate = (d: string) => { const t = new Date(`${d}T12:00:00`); return Number.isNaN(+t) ? d : t.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }); };

/** Paid-progress hero + milestone timeline. Shared by the handyman Payments tab and the client's read-only link. */
export function PaymentsHero({ pay, forClient }: { pay: SharePayments; forClient?: boolean }) {
  const pct = pay.total > 0 ? (pay.paid / pay.total) * 100 : 0;
  const left = pay.total - pay.paid;
  const discount = pay.quoted - pay.total;
  return (
    <section className="card overflow-hidden p-0">
      <div className="flex flex-col items-center gap-5 bg-gradient-to-br from-emerald-50 via-white to-white p-5 dark:from-emerald-500/10 dark:via-transparent dark:to-transparent sm:flex-row sm:p-6">
        <ProgressRing pct={pct} size={148} stroke={14}>
          <div>
            <div className="text-3xl font-extrabold tabular-nums">{Math.round(pct)}%</div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">paid</div>
          </div>
        </ProgressRing>
        <div className="w-full flex-1 space-y-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-ink-500">{forClient ? 'Your project total' : 'Contract total'}</div>
            <AnimatedMoney value={pay.total} className="block text-3xl font-extrabold tracking-tight" />
            {discount > 0.5 && <div className="text-sm text-ink-500">Quoted <span className="line-through">{money0(pay.quoted)}</span> · <span className="font-semibold text-emerald-600">you save {money0(discount)}</span></div>}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-emerald-100/70 px-3 py-2 dark:bg-emerald-500/15">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Paid</div>
              <AnimatedMoney value={pay.paid} className="text-lg font-bold text-emerald-700 dark:text-emerald-300" />
            </div>
            <div className={`rounded-2xl px-3 py-2 ${left > 0.5 ? 'bg-brand-100/70 dark:bg-brand-500/15' : 'bg-ink-100 dark:bg-ink-800'}`}>
              <div className={`text-[11px] font-semibold uppercase tracking-wide ${left > 0.5 ? 'text-brand-700 dark:text-brand-300' : 'text-ink-500'}`}>{left < -0.5 ? 'Overpaid' : 'Remaining'}</div>
              <AnimatedMoney value={Math.abs(left)} className={`text-lg font-bold ${left > 0.5 ? 'text-brand-700 dark:text-brand-300' : ''}`} />
            </div>
          </div>
          {left <= 0.5 && left >= -0.5 && <div className="flex items-center gap-1.5 text-sm font-semibold text-emerald-600"><Check className="h-4 w-4" />Paid in full, thank you!</div>}
        </div>
      </div>
      <Milestones pay={pay} />
    </section>
  );
}

function Milestones({ pay }: { pay: SharePayments }) {
  let cum = 0;
  const rows = pay.ms.map((m) => {
    const start = cum; cum += m.amt;
    const covered = Math.max(0, Math.min(m.amt, pay.paid - start));
    return { ...m, state: covered + 0.005 >= m.amt ? 'paid' : covered > 0.005 ? 'partial' : 'due', covered };
  });
  const next = rows.findIndex((r) => r.state !== 'paid');
  if (!rows.length) return null;
  return (
    <div className="border-t border-ink-100 p-5 dark:border-ink-800 sm:p-6">
      <h3 className="mb-4 text-sm font-bold">Payment schedule</h3>
      <ol className="relative space-y-4">
        {rows.map((m, k) => (
          <li key={k} className="relative flex gap-3">
            {k < rows.length - 1 && <span aria-hidden className={`absolute left-[13px] top-7 h-[calc(100%-4px)] w-0.5 ${m.state === 'paid' ? 'bg-emerald-400' : 'bg-ink-100 dark:bg-ink-800'}`} />}
            <span className={`relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold transition-all ${
              m.state === 'paid' ? 'bg-emerald-500 text-white shadow-[0_0_0_4px_rgba(16,185,129,.15)]'
              : k === next ? 'animate-pulse bg-brand-500 text-white shadow-[0_0_0_4px_rgba(249,115,22,.18)]'
              : 'border-2 border-ink-200 bg-white text-ink-400 dark:border-ink-700 dark:bg-ink-900'}`}>
              {m.state === 'paid' ? <Check className="h-4 w-4" /> : k + 1}
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-semibold">{m.l}</div>
                  <div className="text-xs text-ink-500">
                    {m.pct}% · {m.state === 'paid' ? <span className="font-semibold text-emerald-600">Paid</span> : m.state === 'partial' ? <span className="font-semibold text-amber-600">{money0(m.covered)} of {money0(m.amt)} paid</span> : k === next ? <span className="font-semibold text-brand-600">Due next</span> : 'Upcoming'}
                  </div>
                </div>
                <b className="shrink-0 tabular-nums text-sm">{money0(m.amt)}</b>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Payment history list; read-only unless onRemove is given. */
export function PaymentHistory({ list, onRemove, title = 'Payments received' }: { list: { id?: string; d: string; a: number; m: string; n: string }[]; onRemove?: (id: string) => void; title?: string }) {
  const rows = [...list].sort((a, b) => b.d.localeCompare(a.d));
  return (
    <Card title={title} subtitle={rows.length ? `${rows.length} payment${rows.length > 1 ? 's' : ''}` : undefined} icon={CircleDollarSign} tone="green">
      {!rows.length && <p className="text-sm text-ink-500">No payments recorded yet.</p>}
      <ul className="-mx-1 divide-y divide-ink-100 dark:divide-ink-800">
        {rows.map((p, k) => {
          const Icon = METHOD_ICON[p.m] ?? Wallet;
          return (
            <li key={p.id ?? k} className="flex animate-fade-up items-center gap-3 px-1 py-2.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15"><Icon className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold">{fmtDate(p.d)}</div>
                <div className="truncate text-xs text-ink-500">{p.m}{p.n && ` · ${p.n}`}</div>
              </div>
              <b className="tabular-nums text-emerald-700 dark:text-emerald-400">+{money(p.a)}</b>
              {onRemove && p.id && <button className="btn btn-ghost btn-icon btn-sm text-ink-400 hover:text-red-600" aria-label="Remove payment" onClick={() => onRemove(p.id!)}><Trash2 className="h-4 w-4" /></button>}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
