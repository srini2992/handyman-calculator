import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CalendarDays, ExternalLink, Eye, Info, Lock, MapPin, Package, ShoppingCart, Wallet } from 'lucide-react';
import { hdSearchUrl, lowesSearchUrl } from '../engine/links';
import { decryptPayload, type SharePayload } from '../share/shareLink';
import { BasementArt, Logo } from '../ui/art';
import GateShell, { PinInput } from '../ui/GateShell';
import { Bar, Segmented, money, num } from '../ui/ui';
import { PaymentHistory, PaymentsHero } from './PaymentsOverview';

type View = 'payments' | 'materials';

/** Client-facing, read-only page. The PIN (last 4 digits of the client's phone) unlocks payment status and/or the materials checklist. */
export default function ShareView() {
  const { token = '' } = useParams();
  const [pin, setPin] = useState('');
  const [data, setData] = useState<SharePayload | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<View>('payments');
  const storeKey = `share-checks:${token.slice(0, 24)}`;
  const [checked, setChecked] = useState<Record<string, boolean>>(() => { try { return JSON.parse(localStorage.getItem(storeKey) ?? '{}'); } catch { return {}; } });
  useEffect(() => { localStorage.setItem(storeKey, JSON.stringify(checked)); }, [checked, storeKey]);

  const unlock = async () => {
    if (pin.length !== 4) return;
    setBusy(true); setErr('');
    try {
      const d = await decryptPayload(token, pin);
      setData(d);
      setView(d.pay ? 'payments' : 'materials');
    } catch { setErr('Wrong PIN, or the link is damaged.'); } finally { setBusy(false); }
  };

  const sections = useMemo(() => {
    const m = new Map<string, SharePayload['lines']>();
    data?.lines.forEach((l) => m.set(l.s, [...(m.get(l.s) ?? []), l]));
    return [...m.entries()];
  }, [data]);

  if (!data) {
    return (
      <GateShell title="Your project" subtitle="Enter the 4-digit PIN from your contractor (last 4 digits of your phone number)." art={<BasementArt className="w-44" />}>
        <PinInput value={pin} error={!!err} onChange={(v) => { setPin(v.slice(0, 4)); setErr(''); }} onEnter={unlock} />
        {err && <p className="text-center text-sm font-medium text-red-600">{err}</p>}
        <button className="btn btn-primary w-full" disabled={pin.length !== 4 || busy} onClick={unlock}>{busy ? 'Checking…' : <><Lock className="h-4 w-4" />Open</>}</button>
        <p className="flex items-center justify-center gap-1.5 text-center text-xs text-ink-500"><Eye className="h-3.5 w-3.5" />Read-only view, nothing can be changed here.</p>
      </GateShell>
    );
  }

  const hasMaterials = data.kind !== 'payments' && data.lines.length > 0;
  // Links created before this flag existed treated the client as the buyer.
  const clientBuys = data.mb !== 'pro';
  const mat = data.lines.reduce((a, l) => a + l.q * l.p, 0);
  const tax = mat * (data.taxRate / 100);
  const left = data.lines.filter((l) => !checked[l.id]);
  const leftCost = left.reduce((a, l) => a + l.q * l.p, 0);
  const show: View = !data.pay ? 'materials' : !hasMaterials ? 'payments' : view;

  return (
    <div className="min-h-screen pb-16">
      <header className="relative overflow-hidden bg-gradient-to-br from-ink-900 to-ink-800 text-white">
        <div aria-hidden className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-brand-500/25 blur-3xl" />
        <div className="relative mx-auto max-w-3xl px-4 pb-6 pt-[max(1rem,env(safe-area-inset-top))]">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink-300"><Logo className="h-7 w-7" />{data.job ? `${data.job} project` : 'Project update'}<span className="pill ml-auto bg-white/10 text-white"><Eye className="h-3 w-3" />Read-only</span></div>
          <h1 className="mt-4 animate-fade-up text-2xl font-extrabold tracking-tight sm:text-3xl">{data.name}</h1>
          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-ink-300">
            {data.client && <span>{data.client}</span>}
            {data.address && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{data.address}</span>}
            <span className="flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />Updated {data.date}</span>
          </p>
        </div>
      </header>

      <main className="stagger mx-auto max-w-3xl space-y-4 px-4 pt-4">
        {data.pay && hasMaterials && (
          <Segmented value={view} onChange={setView} options={[
            { value: 'payments', label: <><Wallet className="h-4 w-4" />Payments</> },
            { value: 'materials', label: clientBuys ? <><ShoppingCart className="h-4 w-4" />Shopping list</> : <><Package className="h-4 w-4" />Materials</> },
          ]} />
        )}

        {show === 'payments' && data.pay && (
          <div key="pay" className="stagger space-y-4">
            <PaymentsHero pay={data.pay} forClient />
            {data.pay.lp != null && (
              <section className="card">
                <h2 className="mb-2 text-sm font-bold">What your price covers</h2>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="rounded-2xl bg-sky-50 p-3 dark:bg-sky-500/10"><div className="text-xs font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-300">Labor</div><div className="text-xl font-extrabold tabular-nums">{money(data.pay.lp, 0)}</div></div>
                  <div className="rounded-2xl bg-brand-50 p-3 dark:bg-brand-500/10"><div className="text-xs font-semibold uppercase tracking-wide text-brand-700 dark:text-brand-300">Materials</div><div className="text-xl font-extrabold tabular-nums">{data.pay.mp ? money(data.pay.mp, 0) : <span className="text-base text-ink-500">You buy them</span>}</div></div>
                </div>
                {!!data.pay.co && <p className="mt-2 text-xs text-ink-500">Plus {money(data.pay.co, 0)} in approved change orders.</p>}
              </section>
            )}
            <PaymentHistory list={data.pay.list} title="Your payments" />
            <p className="text-center text-xs text-ink-500">This is a snapshot from {data.date}. Ask your contractor for a fresh link after your next payment.</p>
          </div>
        )}

        {show === 'materials' && (
          <div key="mat" className="stagger space-y-4">
            {clientBuys ? (
              <>
                <section className="card border-l-4 border-l-brand-500">
                  <h2 className="flex items-center gap-2 text-base font-bold"><ShoppingCart className="h-5 w-5 text-brand-600" />You buy these materials</h2>
                  <p className="mt-1 text-sm text-ink-600 dark:text-ink-300">Your contractor is quoting labor only. Below is everything this job needs, with quantities. Materials are <b>not included</b>{data.pay ? <> in your contract price of <b>{money(data.pay.total, 0)}</b></> : null}.</p>
                </section>
                <section className="card">
                  <h2 className="mb-2 text-sm font-bold">Estimated cost</h2>
                  <table className="w-full text-sm"><tbody>
                    {data.pay && <tr><td className="py-1">Contract with your contractor</td><td className="text-right font-semibold tabular-nums">{money(data.pay.total)}</td></tr>}
                    <tr><td className="py-1">Materials you purchase (est.)</td><td className="text-right tabular-nums">{money(mat)}</td></tr>
                    <tr><td className="py-1">Est. sales tax ({data.taxRate}%)</td><td className="text-right tabular-nums">{money(tax)}</td></tr>
                    <tr className="border-t border-ink-200 font-bold dark:border-ink-700"><td className="pt-2">Your materials budget</td><td className="pt-2 text-right tabular-nums">{money(mat + tax)}</td></tr>
                  </tbody></table>
                  <p className="mt-2 flex gap-1.5 text-xs text-ink-500"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />Prices are estimates; confirm at checkout. Quantities include a small allowance for cuts and waste. Ask your contractor before substituting products.</p>
                </section>
                <section className="card">
                  <div className="mb-2 flex items-center justify-between text-sm"><span><b>{data.lines.length - left.length}</b> of {data.lines.length} items bought</span><span className="text-ink-500">~{money(leftCost, 0)} left</span></div>
                  <Bar pct={data.lines.length ? ((data.lines.length - left.length) / data.lines.length) * 100 : 0} className="bg-gradient-to-r from-emerald-500 to-emerald-400" />
                </section>
              </>
            ) : (
              <section className="card border-l-4 border-l-emerald-500">
                <h2 className="flex items-center gap-2 text-base font-bold"><Package className="h-5 w-5 text-emerald-600" />Materials supplied by your contractor</h2>
                <p className="mt-1 text-sm text-ink-600 dark:text-ink-300">Everything below is <b>included in your contract price</b>. This list is for your reference; there's nothing you need to buy.</p>
              </section>
            )}
            {sections.map(([name, lines]) => (
              <section key={name} className="card">
                <h2 className="mb-1 text-sm font-bold">{name}</h2>
                <ul className="divide-y divide-ink-100 dark:divide-ink-800">
                  {lines.map((l) => (
                    <li key={l.id} className="py-2">
                      {clientBuys ? <>
                      <label className="flex min-h-touch cursor-pointer items-start gap-3">
                        <input type="checkbox" className="mt-0.5 h-6 w-6 shrink-0 rounded-md accent-emerald-500" checked={!!checked[l.id]} onChange={(e) => setChecked({ ...checked, [l.id]: e.target.checked })} />
                        <span className={`flex-1 text-sm transition-colors ${checked[l.id] ? 'text-ink-400 line-through' : ''}`}>
                          {l.n}
                          <span className="block text-xs text-ink-500">{l.r}</span>
                        </span>
                        <span className="shrink-0 text-right text-sm"><b>{num(l.q)}</b> {l.u}<span className="block text-xs text-ink-500">{money(l.q * l.p)}</span></span>
                      </label>
                      <div className="ml-9 mt-1 flex flex-wrap gap-2 text-xs">
                        <a className="chip py-1" href={l.hd ?? hdSearchUrl(l.k)} target="_blank" rel="noopener noreferrer">Home Depot<ExternalLink className="h-3 w-3" /></a>
                        <a className="chip py-1" href={l.lo ?? lowesSearchUrl(l.k)} target="_blank" rel="noopener noreferrer">Lowe's<ExternalLink className="h-3 w-3" /></a>
                        {l.su && <a className="chip py-1" href={l.su} target="_blank" rel="noopener noreferrer">{l.st}<ExternalLink className="h-3 w-3" /></a>}
                      </div>
                      </> : (
                        <div className="flex items-start gap-3 text-sm">
                          <span className="flex-1">{l.n}<span className="block text-xs text-ink-500">{l.r}</span></span>
                          <span className="shrink-0"><b>{num(l.q)}</b> {l.u}</span>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            {clientBuys && <p className="text-center text-xs text-ink-500">Your checkmarks are saved on this device only.</p>}
          </div>
        )}
      </main>
    </div>
  );
}
