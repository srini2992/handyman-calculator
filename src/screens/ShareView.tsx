import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { hdSearchUrl, lowesSearchUrl } from '../engine/links';
import { decryptPayload, type SharePayload } from '../share/shareLink';
import { money, num } from '../ui/ui';

/** Client-facing page: PIN (last 4 digits of the client's phone) unlocks the materials list, labor cost and a shopping checklist. */
export default function ShareView() {
  const { token = '' } = useParams();
  const [pin, setPin] = useState('');
  const [data, setData] = useState<SharePayload | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const storeKey = `share-checks:${token.slice(0, 24)}`;
  const [checked, setChecked] = useState<Record<string, boolean>>(() => { try { return JSON.parse(localStorage.getItem(storeKey) ?? '{}'); } catch { return {}; } });
  useEffect(() => { localStorage.setItem(storeKey, JSON.stringify(checked)); }, [checked, storeKey]);

  const unlock = async () => {
    setBusy(true); setErr('');
    try { setData(await decryptPayload(token, pin)); } catch { setErr('Wrong PIN, or the link is damaged.'); } finally { setBusy(false); }
  };

  const sections = useMemo(() => {
    const m = new Map<string, SharePayload['lines']>();
    data?.lines.forEach((l) => m.set(l.s, [...(m.get(l.s) ?? []), l]));
    return [...m.entries()];
  }, [data]);

  if (!data) {
    return (
      <div className="mx-auto flex min-h-screen max-w-xs flex-col items-center justify-center gap-3 p-6">
        <h1 className="text-lg font-semibold">Your basement project</h1>
        <p className="text-center text-sm text-stone-600 dark:text-stone-400">Enter the 4-digit PIN your contractor gave you (last 4 digits of your phone number).</p>
        <input className="input text-center text-2xl tracking-widest" type="password" inputMode="numeric" maxLength={4} autoFocus aria-label="PIN" value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))} onKeyDown={(e) => e.key === 'Enter' && pin.length === 4 && unlock()} />
        {err && <p className="text-sm text-red-600">{err}</p>}
        <button className="btn btn-primary w-full" disabled={pin.length !== 4 || busy} onClick={unlock}>{busy ? 'Checking…' : 'Open'}</button>
      </div>
    );
  }

  const tax = data.lines.reduce((a, l) => a + l.q * l.p, 0) * (data.taxRate / 100);
  const mat = data.lines.reduce((a, l) => a + l.q * l.p, 0);
  const left = data.lines.filter((l) => !checked[l.id]);
  const leftCost = left.reduce((a, l) => a + l.q * l.p, 0);

  return (
    <div className="mx-auto max-w-3xl space-y-3 p-3 pb-24">
      <header className="card">
        <h1 className="text-lg font-bold">{data.name}</h1>
        <p className="text-sm text-stone-600 dark:text-stone-400">{data.client} {data.address && `· ${data.address}`}<br />{data.version} · {data.date} · {num(data.sqft, 0)} sq ft</p>
      </header>
      <section className="card">
        <h2 className="mb-1 text-sm font-semibold">Cost summary</h2>
        <table className="w-full text-sm"><tbody>
          <tr><td>{data.laborLabel}</td><td className="text-right font-semibold">{money(data.laborCost)}</td></tr>
          <tr><td>Materials you purchase (est.)</td><td className="text-right">{money(mat)}</td></tr>
          <tr><td>Est. sales tax ({data.taxRate}%)</td><td className="text-right">{money(tax)}</td></tr>
          <tr className="border-t font-bold"><td className="pt-1">Estimated materials total</td><td className="pt-1 text-right">{money(mat + tax)}</td></tr>
        </tbody></table>
        <p className="mt-1 text-xs text-stone-500">Material prices are estimates; confirm at checkout. Permit and other fees are handled separately unless your contractor says otherwise.</p>
      </section>
      <section className="card">
        <p className="text-sm"><b>{left.length}</b> of {data.lines.length} items left to buy · about <b>{money(leftCost)}</b></p>
      </section>
      {sections.map(([name, lines]) => (
        <section key={name} className="card">
          <h2 className="mb-1 text-sm font-semibold">{name}</h2>
          <ul>
            {lines.map((l) => (
              <li key={l.id} className="border-b border-stone-100 py-1 dark:border-stone-800">
                <label className="flex min-h-touch cursor-pointer items-start gap-3">
                  <input type="checkbox" className="mt-1 h-6 w-6 shrink-0" checked={!!checked[l.id]} onChange={(e) => setChecked({ ...checked, [l.id]: e.target.checked })} />
                  <span className={`flex-1 text-sm ${checked[l.id] ? 'text-stone-400 line-through' : ''}`}>
                    {l.n}
                    <span className="block text-xs text-stone-500">{l.r}</span>
                  </span>
                  <span className="shrink-0 text-right text-sm"><b>{num(l.q)}</b> {l.u}<span className="block text-xs text-stone-500">{money(l.q * l.p)}</span></span>
                </label>
                <div className="ml-9 flex gap-3 text-xs">
                  <a className="text-sky-700 underline dark:text-sky-400" href={l.hd ?? hdSearchUrl(l.k)} target="_blank" rel="noopener noreferrer">Home Depot</a>
                  <a className="text-sky-700 underline dark:text-sky-400" href={l.lo ?? lowesSearchUrl(l.k)} target="_blank" rel="noopener noreferrer">Lowe's</a>
                  {l.su && <a className="text-sky-700 underline dark:text-sky-400" href={l.su} target="_blank" rel="noopener noreferrer">{l.st}</a>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="text-center text-xs text-stone-500">Your checkmarks are saved on this device only.</p>
    </div>
  );
}
