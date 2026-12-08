import { useMemo, useState } from 'react';
import { SECTIONS, sectionLabel, type CatalogItem, type CustomLine, type LineOverride, type MaterialLine } from '../engine';
import { useApp } from '../state';
import { Accordion, Banner, Card, Modal, NumField, Select, TextField, Toggle, money, money0, num, useMedia } from '../ui/ui';
import type { TabProps } from './types';

type View = 'list' | 'shop' | 'returns' | 'compare';
type Patch = (id: string, patch: Partial<LineOverride> | null) => void;

export default function MaterialsTab({ project, update, est }: TabProps) {
  const { catalog, setCatalog } = useApp();
  const wide = useMedia('(min-width: 640px)');
  const [view, setView] = useState<View>('list');
  const [secF, setSecF] = useState<number | 0>(0);
  const [text, setText] = useState('');
  const [incF, setIncF] = useState<'all' | 'Y' | 'N'>('all');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<MaterialLine | null>(null);

  const patch: Patch = (id, pt) => update((p) => { if (pt === null) delete p.overrides[id]; else p.overrides[id] = { ...p.overrides[id], ...pt }; });
  const savePriceBook = async (l: MaterialLine) => {
    const ov = project.overrides[l.id] ?? {};
    const next = catalog.map((c) => c.key === l.id ? { ...c, price: l.price, buffer: l.buffer, priceBasis: ov.priceBasis ?? c.priceBasis, priceDate: new Date().toISOString().slice(0, 10), hdUrl: ov.hdUrl || c.hdUrl, lowesUrl: ov.lowesUrl || c.lowesUrl } : c);
    await setCatalog(next);
  };
  const removeCustom = (id: string) => update((p) => { p.customLines = p.customLines.filter((c) => c.id !== id); delete p.overrides[id]; });

  const filtered = useMemo(() => est.lines.filter((l) =>
    (!secF || l.section === secF) && (incF === 'all' || (incF === 'Y') === l.include) && (!text || `${l.name} ${l.reason}`.toLowerCase().includes(text.toLowerCase()))), [est.lines, secF, incF, text]);
  const sections = [...new Set(est.lines.map((l) => l.section))].sort((a, b) => a - b);
  const secTotal = (s: number) => est.totals.bySection.find((x) => x.section === s);
  const t = est.totals;

  const common = { patch, savePriceBook, removeCustom, openEditor: setEditing };

  return (
    <div className="space-y-3">
      <div className="flex gap-1 overflow-x-auto" role="tablist">
        {([['list', 'Materials'], ['shop', 'Shopping'], ['returns', 'Returns'], ['compare', 'HD vs Lowe’s']] as [View, string][]).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={view === k} className={`btn btn-sm whitespace-nowrap ${view === k ? 'btn-primary' : ''}`} onClick={() => setView(k)}>{l}</button>
        ))}
        <button className="btn btn-sm ml-auto whitespace-nowrap" onClick={() => setAdding(true)}>+ Add line</button>
      </div>

      {view === 'list' && (
        <>
          <div className="grid grid-cols-3 gap-2">
            <select className="input input-sm" aria-label="Filter section" value={secF} onChange={(e) => setSecF(Number(e.target.value))}>
              <option value={0}>All sections</option>{sections.map((s) => <option key={s} value={s}>{sectionLabel(s)}</option>)}
            </select>
            <input className="input input-sm" placeholder="Filter material" aria-label="Filter material" value={text} onChange={(e) => setText(e.target.value)} />
            <select className="input input-sm" aria-label="Filter include" value={incF} onChange={(e) => setIncF(e.target.value as typeof incF)}>
              <option value="all">Include: all</option><option value="Y">Include: Y</option><option value="N">Include: N</option>
            </select>
          </div>
          {wide ? (
            <DesktopTable lines={filtered} sections={sections} secTotal={secTotal} {...common} />
          ) : (
            <div className="space-y-2">
              {sections.filter((s) => filtered.some((l) => l.section === s)).map((s) => (
                <Accordion key={s} title={sectionLabel(s)} right={<span className="font-semibold">{money0(secTotal(s)?.costToBuy ?? 0)}</span>}>
                  <div className="space-y-2">{filtered.filter((l) => l.section === s).map((l) => <MobileRow key={l.id} l={l} {...common} />)}</div>
                </Accordion>
              ))}
            </div>
          )}
          <Card title="Totals">
            <table className="w-full text-sm"><tbody>
              {t.bySection.map((s) => <tr key={s.section}><td className="py-0.5">{s.label}</td><td className="text-right">{money(s.costToBuy)}</td></tr>)}
              <tr className="border-t font-semibold"><td className="pt-1">Taxable materials</td><td className="pt-1 text-right">{money(t.taxableBuy)}</td></tr>
              <tr><td>Sales tax ({project.inputs.adv.taxRate}%)</td><td className="text-right">{money(t.tax)}</td></tr>
              <tr><td>Permits & allowances (non-taxable)</td><td className="text-right">{money(t.nonTaxableBuy)}</td></tr>
              <tr className="border-t text-base font-bold"><td className="pt-1">Grand total</td><td className="pt-1 text-right">{money(t.grandBuy)}</td></tr>
              <tr className="text-stone-500"><td>Net if all buffer is returned</td><td className="text-right">{money(t.grandReturned)}</td></tr>
            </tbody></table>
          </Card>
        </>
      )}
      {view === 'shop' && <Shopping lines={est.lines.filter((l) => l.include)} patch={patch} />}
      {view === 'returns' && <Returns est={est} />}
      {view === 'compare' && <Compare est={est} patch={patch} />}

      {adding && <AddLine onClose={() => setAdding(false)} catalog={catalog} onAdd={(c) => { update((p) => { p.customLines.push(c); }); setAdding(false); }} />}
      {editing && (
        <Modal title={editing.name} onClose={() => setEditing(null)}>
          <LineEditor l={project.overrides && est.lines.find((x) => x.id === editing.id) || editing} patch={patch} savePriceBook={savePriceBook} removeCustom={(id) => { removeCustom(id); setEditing(null); }} />
        </Modal>
      )}
    </div>
  );
}

interface RowProps { patch: Patch; savePriceBook: (l: MaterialLine) => void; removeCustom: (id: string) => void; openEditor: (l: MaterialLine) => void }

function LineEditor({ l, patch, savePriceBook, removeCustom }: { l: MaterialLine } & Omit<RowProps, 'openEditor'>) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <NumField label={`Qty needed (auto ${num(l.autoQty)})`} value={l.qtyNeeded} onChange={(v) => patch(l.id, { qty: v })} />
        <NumField label="Buffer %" suffix="%" value={Math.round(l.buffer * 1000) / 10} onChange={(v) => patch(l.id, { buffer: v / 100 })} />
        <NumField label={`Unit price per ${l.unit}`} suffix="$" value={l.price} onChange={(v) => patch(l.id, { price: v })} />
        <Select label="Price basis" value={l.priceBasis} onChange={(v) => patch(l.id, { priceBasis: v })} options={[...new Set([l.priceBasis, 'Estimate', 'HD listing', "Lowe's listing", 'Quote', 'Invoice'])].map((v) => ({ value: v, label: v }))} />
        <NumField label="Home Depot price" suffix="$" allowNull value={l.hdPrice ?? null} onChange={(v) => patch(l.id, { hdPrice: v ?? undefined })} />
        <NumField label="Lowe's price" suffix="$" allowNull value={l.lowesPrice ?? null} onChange={(v) => patch(l.id, { lowesPrice: v ?? undefined })} />
      </div>
      <TextField label="Home Depot product URL (blank = search link)" value={l.hdIsSearch ? '' : l.hdUrl} placeholder="https://www.homedepot.com/p/…" onChange={(v) => patch(l.id, { hdUrl: v.trim() })} />
      <TextField label="Lowe's product URL (blank = search link)" value={l.lowesIsSearch ? '' : l.lowesUrl} placeholder="https://www.lowes.com/pd/…" onChange={(v) => patch(l.id, { lowesUrl: v.trim() })} />
      <div className="flex flex-wrap gap-2">
        {!l.custom && <button className="btn btn-sm" onClick={() => savePriceBook(l)}>Save to price book</button>}
        <button className="btn btn-sm" onClick={() => patch(l.id, null)}>Reset line</button>
        {l.custom && <button className="btn btn-sm btn-danger" onClick={() => removeCustom(l.id)}>Delete line</button>}
      </div>
      <p className="text-xs text-stone-500">Price updated {l.priceDate}. Edits here affect this project only until you tap “Save to price book”.</p>
    </div>
  );
}

function Links({ l }: { l: MaterialLine }) {
  return (
    <span className="flex gap-2 text-sm">
      <a className="text-sky-700 underline dark:text-sky-400" href={l.hdUrl} target="_blank" rel="noopener noreferrer">{l.hdIsSearch ? 'HD search' : 'Home Depot'}</a>
      <a className="text-sky-700 underline dark:text-sky-400" href={l.lowesUrl} target="_blank" rel="noopener noreferrer">{l.lowesIsSearch ? "Lowe's search" : "Lowe's"}</a>
      {l.storeUrl && <a className="text-sky-700 underline dark:text-sky-400" href={l.storeUrl} target="_blank" rel="noopener noreferrer">{l.store} search</a>}
    </span>
  );
}

function MobileRow({ l, patch, savePriceBook, removeCustom }: { l: MaterialLine } & RowProps) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`rounded-lg border border-stone-200 dark:border-stone-800 ${l.include ? '' : 'opacity-50'}`}>
      <button className="flex w-full items-start justify-between gap-2 p-2 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="min-w-0 flex-1 text-sm font-medium leading-tight">{l.name}</span>
        <span className="shrink-0 text-right text-sm"><span className="block font-semibold">{money(l.costToBuy)}</span><span className="text-xs text-stone-500">{num(l.qtyToBuy)} {l.unit}</span></span>
      </button>
      {open && (
        <div className="space-y-2 border-t border-stone-200 p-2 dark:border-stone-800">
          <p className="text-xs text-stone-600 dark:text-stone-400">{l.reason}</p>
          <div className="grid grid-cols-3 gap-2">
            <NumField small label="Qty needed" value={l.qtyNeeded} onChange={(v) => patch(l.id, { qty: v })} />
            <NumField small label="Buffer %" value={Math.round(l.buffer * 1000) / 10} onChange={(v) => patch(l.id, { buffer: v / 100 })} />
            <NumField small label={`$/${l.unit}`} value={l.price} onChange={(v) => patch(l.id, { price: v })} />
          </div>
          <div className="grid grid-cols-2 gap-x-3 text-xs text-stone-600 dark:text-stone-400">
            <div>Qty to buy: <b>{num(l.qtyToBuy)}</b> {l.unit}</div><div>If buffer returned: <b>{money(l.costIfReturned)}</b></div>
            <div className="col-span-2">Price basis: {l.priceBasis} (updated {l.priceDate})</div>
          </div>
          <Links l={l} />
          <Toggle label="Include" checked={l.include} onChange={(b) => patch(l.id, { include: b })} />
          <Accordion title="Links, store prices & price book"><LineEditor l={l} patch={patch} savePriceBook={savePriceBook} removeCustom={removeCustom} /></Accordion>
        </div>
      )}
    </div>
  );
}

function DesktopTable({ lines, sections, secTotal, patch, openEditor }: { lines: MaterialLine[]; sections: number[]; secTotal: (s: number) => { costToBuy: number } | undefined } & RowProps) {
  const shown = sections.filter((s) => lines.some((l) => l.section === s));
  const starts: number[] = [];
  let acc = 0;
  for (const s of shown) { starts.push(acc); acc += lines.filter((l) => l.section === s).length; }
  return (
    <div className="max-h-[70vh] overflow-auto rounded-xl border border-stone-200 dark:border-stone-800">
      <table className="w-full min-w-[1400px] border-collapse bg-white dark:bg-stone-900">
        <thead><tr>
          {['#', 'Section', 'Material', 'Qty Needed', 'Buffer %', 'Qty to Buy', 'Unit', 'Unit Price ($)', 'Cost to Buy ($)', 'Cost if Buffer Returned ($)', 'Reason for use', 'Price basis', 'Home Depot (link)', "Lowe's (link)", 'Include (Y/N)'].map((h) => <th key={h} className="th">{h}</th>)}
        </tr></thead>
        <tbody>
          {shown.map((s, k) => (
            <SectionRows key={s} s={s} total={secTotal(s)?.costToBuy ?? 0} lines={lines.filter((l) => l.section === s)} patch={patch} openEditor={openEditor} start={starts[k]} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SectionRows({ s, total, lines, patch, openEditor, start }: { s: number; total: number; lines: MaterialLine[]; patch: Patch; openEditor: (l: MaterialLine) => void; start: number }) {
  return (
    <>
      <tr className="bg-brand-50 dark:bg-stone-800"><td className="td font-semibold" colSpan={8}>{sectionLabel(s)}</td><td className="td text-right font-semibold">{money(total)}</td><td className="td" colSpan={6}>Section subtotal</td></tr>
      {lines.map((l, k) => (
        <tr key={l.id} className={l.include ? '' : 'opacity-50'}>
          <td className="td"><button className="underline" onClick={() => openEditor(l)} title="Edit links, store prices…">{start + k + 1}</button></td>
          <td className="td whitespace-nowrap">{l.sectionLabel}</td>
          <td className="td min-w-[260px]">{l.name}</td>
          <td className="td w-24"><NumField small value={l.qtyNeeded} onChange={(v) => patch(l.id, { qty: v })} /></td>
          <td className="td w-20"><NumField small value={Math.round(l.buffer * 1000) / 10} onChange={(v) => patch(l.id, { buffer: v / 100 })} /></td>
          <td className="td text-right font-medium">{num(l.qtyToBuy)}</td>
          <td className="td">{l.unit}</td>
          <td className="td w-24"><NumField small value={l.price} onChange={(v) => patch(l.id, { price: v })} /></td>
          <td className="td text-right">{money(l.costToBuy)}</td>
          <td className="td text-right">{money(l.costIfReturned)}</td>
          <td className="td min-w-[320px] text-xs text-stone-600 dark:text-stone-400">{l.reason}</td>
          <td className="td whitespace-nowrap text-xs">{l.priceBasis}<br />updated {l.priceDate}</td>
          <td className="td"><a className="text-sky-700 underline dark:text-sky-400" href={l.hdUrl} target="_blank" rel="noopener noreferrer">{l.hdIsSearch ? 'HD search' : 'Home Depot'}</a></td>
          <td className="td"><a className="text-sky-700 underline dark:text-sky-400" href={l.lowesUrl} target="_blank" rel="noopener noreferrer">{l.lowesIsSearch ? "Lowe's search" : "Lowe's"}</a>{l.storeUrl && <a className="ml-2 text-sky-700 underline dark:text-sky-400" href={l.storeUrl} target="_blank" rel="noopener noreferrer">{l.store}</a>}</td>
          <td className="td text-center"><input type="checkbox" className="h-5 w-5" checked={l.include} aria-label={`Include ${l.name}`} onChange={(e) => patch(l.id, { include: e.target.checked })} /></td>
        </tr>
      ))}
    </>
  );
}

function Shopping({ lines, patch }: { lines: MaterialLine[]; patch: Patch }) {
  const remaining = lines.filter((l) => !l.bought);
  const left = remaining.reduce((a, l) => a + l.costToBuy, 0);
  const secs = [...new Set(lines.map((l) => l.section))].sort((a, b) => a - b);
  return (
    <div className="space-y-3">
      <Banner kind="info">{remaining.length} of {lines.length} items remaining · {money(left)} left to buy</Banner>
      {secs.map((s) => (
        <Card key={s} title={sectionLabel(s)}>
          <ul>
            {lines.filter((l) => l.section === s).map((l) => (
              <li key={l.id}>
                <label className="flex min-h-touch cursor-pointer items-center gap-3 border-b border-stone-100 py-1 dark:border-stone-800">
                  <input type="checkbox" className="h-6 w-6 shrink-0" checked={l.bought} onChange={(e) => patch(l.id, { bought: e.target.checked })} />
                  <span className={`flex-1 text-sm ${l.bought ? 'text-stone-400 line-through' : ''}`}>{l.name}</span>
                  <span className="text-right text-sm"><b>{num(l.qtyToBuy)}</b> {l.unit}</span>
                </label>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}

function Returns({ est }: { est: TabProps['est'] }) {
  const total = est.returns.reduce((a, r) => a + r.amount, 0);
  return (
    <Card title="Return list (unopened / uncut buffer)">
      {est.returns.length === 0 ? <p className="text-sm text-stone-500">No buffer items to return.</p> : (
        <>
          <ul>
            {est.returns.map(({ line, qty, amount }) => (
              <li key={line.id} className="flex items-center justify-between gap-2 border-b border-stone-100 py-1.5 text-sm dark:border-stone-800">
                <span className="flex-1">{line.name}<span className="block text-xs text-stone-500">buy {num(line.qtyToBuy)} · need {num(line.qtyNeeded)} {line.unit}</span></span>
                <span className="text-right"><b>{num(qty)}</b> {line.unit}<span className="block text-xs">{money(amount)}</span></span>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex justify-between text-base font-bold"><span>Expected refund (before tax)</span><span>{money(total)}</span></div>
        </>
      )}
    </Card>
  );
}

function Compare({ est, patch }: { est: TabProps['est']; patch: Patch }) {
  const t = est.totals;
  const lines = est.lines.filter((l) => l.include);
  return (
    <div className="space-y-3">
      <Card title="Totals using the per-line store prices you enter (blank = project unit price)">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div><div className="text-xs text-stone-500">Home Depot</div><div className="font-bold">{money0(t.hdTotal)}</div></div>
          <div><div className="text-xs text-stone-500">Lowe's</div><div className="font-bold">{money0(t.lowesTotal)}</div></div>
          <div><div className="text-xs text-stone-500">Difference</div><div className="font-bold">{money0(Math.abs(t.hdTotal - t.lowesTotal))} {t.hdTotal === t.lowesTotal ? '' : t.hdTotal < t.lowesTotal ? 'HD cheaper' : "Lowe's cheaper"}</div></div>
        </div>
        <p className="mt-1 text-xs text-stone-500">{t.compareLines} line(s) have store prices entered.</p>
      </Card>
      <div className="space-y-1">
        {lines.map((l) => (
          <div key={l.id} className="card flex flex-wrap items-center gap-2 p-2">
            <div className="min-w-[180px] flex-1 text-sm">{l.name}<div className="text-xs text-stone-500">{num(l.qtyToBuy)} {l.unit} · project {money(l.price)}</div></div>
            <NumField small className="w-24" suffix="HD" allowNull value={l.hdPrice ?? null} onChange={(v) => patch(l.id, { hdPrice: v ?? undefined })} />
            <NumField small className="w-24" suffix="Lowe's" allowNull value={l.lowesPrice ?? null} onChange={(v) => patch(l.id, { lowesPrice: v ?? undefined })} />
          </div>
        ))}
      </div>
    </div>
  );
}

function AddLine({ catalog, onAdd, onClose }: { catalog: CatalogItem[]; onAdd: (c: CustomLine) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [f, setF] = useState({ name: '', section: 1, unit: 'each', qty: 1, price: 0, buffer: 0 });
  const hits = q.length >= 2 ? catalog.filter((c) => c.name.toLowerCase().includes(q.toLowerCase())).slice(0, 8) : [];
  const mk = (c: Partial<CustomLine>): CustomLine => ({ id: `c_${crypto.randomUUID()}`, section: 1, name: '', qty: 1, unit: 'each', price: 0, buffer: 0, reason: 'Added manually', include: true, ...c });
  return (
    <Modal title="Add material line" onClose={onClose}>
      <div className="space-y-3">
        <TextField label="Search the price book" value={q} onChange={setQ} placeholder="e.g. caulk" />
        {hits.map((c) => <button key={c.key} className="btn w-full justify-between" onClick={() => onAdd(mk({ section: c.section, name: c.name, unit: c.unit, price: c.price, buffer: c.buffer, reason: c.note || 'From price book' }))}><span className="truncate text-left">{c.name}</span><span>{money(c.price)}</span></button>)}
        <hr className="border-stone-200 dark:border-stone-800" />
        <TextField label="Or enter a custom line" value={f.name} onChange={(v) => setF({ ...f, name: v })} placeholder="Material name" />
        <div className="grid grid-cols-2 gap-3">
          <Select label="Section" value={f.section} onChange={(v) => setF({ ...f, section: v })} options={Object.keys(SECTIONS).map((k) => ({ value: Number(k), label: sectionLabel(Number(k)) }))} />
          <TextField label="Unit" value={f.unit} onChange={(v) => setF({ ...f, unit: v })} />
          <NumField label="Qty" value={f.qty} onChange={(v) => setF({ ...f, qty: v })} />
          <NumField label="Unit price" suffix="$" value={f.price} onChange={(v) => setF({ ...f, price: v })} />
        </div>
        <button className="btn btn-primary w-full" disabled={!f.name.trim()} onClick={() => onAdd(mk(f))}>Add line</button>
      </div>
    </Modal>
  );
}
