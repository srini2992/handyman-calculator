import { useMemo, useState } from 'react';
import { ArrowLeftRight, BookOpen, ChevronDown, ExternalLink, Info, PackageMinus, PackagePlus, Pencil, Plus, Receipt, RotateCcw, Search, ShoppingCart, Trash2, Undo2 } from 'lucide-react';
import { SECTIONS, sectionLabel, type CatalogItem, type CustomLine, type LineOverride, type MaterialLine } from '../engine';
import { qtyToBuy } from '../engine/materials';
import { useApp } from '../state';
import { Accordion, AnimatedMoney, Bar, Card, EmptyState, Modal, NumField, Segmented, Select, TextField, Toggle, money, money0, num, useMedia, useToast } from '../ui/ui';
import type { TabProps } from './types';

type View = 'list' | 'shop' | 'returns' | 'compare';
type Patch = (id: string, patch: Partial<LineOverride> | null) => void;
type Inc = 'all' | 'Y' | 'N';

export default function MaterialsTab({ project, update, est }: TabProps) {
  const { catalog, setCatalog } = useApp();
  const toast = useToast();
  const wide = useMedia('(min-width: 768px)');
  const [view, setView] = useState<View>('list');
  const [secF, setSecF] = useState<number>(0);
  const [text, setText] = useState('');
  const [incF, setIncF] = useState<Inc>('all');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);

  const patch: Patch = (id, pt) => update((p) => { if (pt === null) delete p.overrides[id]; else p.overrides[id] = { ...p.overrides[id], ...pt }; });
  const savePriceBook = async (l: MaterialLine) => {
    const ov = project.overrides[l.id] ?? {};
    const next = catalog.map((c) => c.key === l.id ? { ...c, price: l.price, buffer: l.buffer, priceBasis: ov.priceBasis ?? c.priceBasis, priceDate: new Date().toISOString().slice(0, 10), hdUrl: ov.hdUrl || c.hdUrl, lowesUrl: ov.lowesUrl || c.lowesUrl } : c);
    await setCatalog(next);
    toast('Saved to price book');
  };
  const editCustom = (id: string, pt: Partial<CustomLine>) => update((p) => { const c = p.customLines.find((x) => x.id === id); if (c) Object.assign(c, pt); });

  /** Removes any line. Auto lines are hidden (restorable), custom lines are deleted. Both can be undone from the toast. */
  const remove = (l: MaterialLine) => {
    setEditing(null);
    if (l.custom) {
      const cl = project.customLines.find((c) => c.id === l.id);
      const ov = project.overrides[l.id];
      update((p) => { p.customLines = p.customLines.filter((c) => c.id !== l.id); delete p.overrides[l.id]; });
      if (cl) toast(`Removed “${short(l.name)}”`, { label: 'Undo', onClick: () => update((p) => { p.customLines.push(cl); if (ov) p.overrides[l.id] = ov; }) });
    } else {
      patch(l.id, { removed: true });
      toast(`Removed “${short(l.name)}”`, { label: 'Undo', onClick: () => restore(l.id) });
    }
  };
  const restore = (id: string) => update((p) => { const o = p.overrides[id]; if (!o) return; delete o.removed; if (!Object.keys(o).length) delete p.overrides[id]; });

  const filtered = useMemo(() => est.lines.filter((l) =>
    (!secF || l.section === secF) && (incF === 'all' || (incF === 'Y') === l.include) && (!text || `${l.name} ${l.reason}`.toLowerCase().includes(text.toLowerCase()))), [est.lines, secF, incF, text]);
  const sections = [...new Set(est.lines.map((l) => l.section))].sort((a, b) => a - b);
  const secTotal = (s: number) => est.totals.bySection.find((x) => x.section === s);
  const t = est.totals;
  const included = est.lines.filter((l) => l.include).length;
  const editLine = editing ? est.lines.find((x) => x.id === editing) : undefined;
  const common = { patch, remove, openEditor: (l: MaterialLine) => setEditing(l.id) };

  return (
    <div className="stagger space-y-4">
      <section className="card overflow-hidden p-0">
        <div className="flex flex-wrap items-end justify-between gap-4 bg-gradient-to-br from-brand-50 to-white p-5 dark:from-brand-500/10 dark:to-transparent">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300">{project.inputs.materialsIncluded === false ? 'Client buys (estimate)' : 'Materials to buy'}</div>
            <AnimatedMoney value={project.inputs.materialsIncluded === false ? t.taxableBuy + t.tax : t.grandBuy} className="mt-1 block text-3xl font-extrabold tracking-tight" />
            <div className="mt-1 text-sm text-ink-500">{included} items · incl. {money0(t.tax)} tax · {project.inputs.materialsIncluded === false ? `+ ${money0(t.nonTaxableBuy)} permits & disposal in your price` : `${money0(t.grandReturned)} if buffer returned`}</div>
          </div>
          <button className="btn btn-primary" onClick={() => setAdding(true)}><Plus className="h-4 w-4" />Add item</button>
        </div>
        {project.inputs.materialsIncluded === false && (
          <p className="flex gap-2 border-t border-ink-100 px-5 py-3 text-sm text-ink-600 dark:border-ink-800 dark:text-ink-300">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
            <span><b>Labor-only quote.</b> Materials aren't in your price. Keep this list accurate: the client gets it as a shopping list (with quantities and store links) through the client link on the Summary tab.</span>
          </p>
        )}
      </section>

      <Segmented value={view} onChange={setView} options={[
        { value: 'list', label: <><Receipt className="h-4 w-4" /><span>List</span></> },
        { value: 'shop', label: <><ShoppingCart className="h-4 w-4" /><span>Shop</span></> },
        { value: 'returns', label: <><Undo2 className="h-4 w-4" /><span>Returns</span></> },
        { value: 'compare', label: <><ArrowLeftRight className="h-4 w-4" /><span className="hidden sm:inline">HD vs Lowe's</span><span className="sm:hidden">Compare</span></> },
      ]} />

      {view === 'list' && (
        <>
          <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
            <label className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <input className="input pl-9" placeholder="Search materials" aria-label="Filter material" value={text} onChange={(e) => setText(e.target.value)} />
            </label>
            <select className="input sm:w-56" aria-label="Filter section" value={secF} onChange={(e) => setSecF(Number(e.target.value))}>
              <option value={0}>All sections</option>{sections.map((s) => <option key={s} value={s}>{sectionLabel(s)}</option>)}
            </select>
            <Segmented size="sm" className="self-center" value={incF} onChange={setIncF} options={[{ value: 'all', label: 'All' }, { value: 'Y', label: 'Included' }, { value: 'N', label: 'Excluded' }]} />
          </div>
          {filtered.length === 0 && <EmptyState icon={Search} title="No materials match">Try another search or section.</EmptyState>}
          {wide ? (
            <DesktopTable lines={filtered} sections={sections} secTotal={secTotal} {...common} />
          ) : (
            <div className="space-y-3">
              {sections.filter((s) => filtered.some((l) => l.section === s)).map((s) => (
                <Accordion key={s} title={sectionLabel(s)} defaultOpen={!!text || sections.length <= 3} right={<span className="text-sm font-bold tabular-nums">{money0(secTotal(s)?.costToBuy ?? 0)}</span>}>
                  <div className="-mx-1 divide-y divide-ink-100 dark:divide-ink-800">{filtered.filter((l) => l.section === s).map((l) => <MobileRow key={l.id} l={l} {...common} />)}</div>
                </Accordion>
              ))}
            </div>
          )}
          <button className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-ink-200 py-4 text-sm font-semibold text-ink-500 transition hover:border-brand-400 hover:bg-brand-50/50 hover:text-brand-600 dark:border-ink-700 dark:hover:bg-brand-500/5" onClick={() => setAdding(true)}>
            <PackagePlus className="h-5 w-5" />Add a material item
          </button>

          {est.removed.length > 0 && (
            <Card title={`Removed items (${est.removed.length})`} subtitle="Hidden from this job. Restore any time." icon={PackageMinus} tone="ink">
              <ul className="divide-y divide-ink-100 dark:divide-ink-800">
                {est.removed.map((r) => (
                  <li key={r.id} className="flex animate-fade-up items-center justify-between gap-3 py-2">
                    <span className="min-w-0 text-sm"><span className="block truncate text-ink-500 line-through">{r.name}</span><span className="text-xs text-ink-400">{r.sectionLabel}</span></span>
                    <button className="btn btn-sm shrink-0" onClick={() => { restore(r.id); toast('Item restored'); }}><RotateCcw className="h-3.5 w-3.5" />Restore</button>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card title="Totals" icon={Receipt} tone="ink">
            <table className="w-full text-sm"><tbody>
              {t.bySection.map((s) => <tr key={s.section}><td className="py-1 text-ink-600 dark:text-ink-300">{s.label}</td><td className="text-right tabular-nums">{money(s.costToBuy)}</td></tr>)}
              <tr className="border-t border-ink-200 font-semibold dark:border-ink-700"><td className="pt-2">Taxable materials</td><td className="pt-2 text-right tabular-nums">{money(t.taxableBuy)}</td></tr>
              <tr><td className="py-1">Sales tax ({project.inputs.adv.taxRate}%)</td><td className="text-right tabular-nums">{money(t.tax)}</td></tr>
              <tr><td className="py-1">Permits & allowances (non-taxable)</td><td className="text-right tabular-nums">{money(t.nonTaxableBuy)}</td></tr>
              <tr className="border-t border-ink-200 text-base font-extrabold dark:border-ink-700"><td className="pt-2">Grand total</td><td className="pt-2 text-right tabular-nums">{money(t.grandBuy)}</td></tr>
              <tr className="text-ink-500"><td className="py-1">Net if all buffer is returned</td><td className="text-right tabular-nums">{money(t.grandReturned)}</td></tr>
            </tbody></table>
          </Card>
        </>
      )}
      {view === 'shop' && <Shopping lines={est.lines.filter((l) => l.include)} patch={patch} />}
      {view === 'returns' && <Returns est={est} />}
      {view === 'compare' && <Compare est={est} patch={patch} />}

      {adding && (
        <AddLine catalog={catalog} removed={new Set(est.removed.map((r) => r.id))} onClose={() => setAdding(false)}
          onRestore={(id) => { restore(id); setAdding(false); toast('Item restored to the list'); }}
          onAdd={async (c, toBook) => {
            update((p) => { p.customLines.push(c); });
            if (toBook) await setCatalog([...catalog, { key: `u_${crypto.randomUUID().slice(0, 8)}`, section: c.section, name: c.name, unit: c.unit, price: c.price, buffer: c.buffer, returnable: c.buffer > 0, query: c.name, priceBasis: 'Quote', priceDate: new Date().toISOString().slice(0, 10), note: c.reason }]);
            setAdding(false); toast(`Added “${short(c.name)}”${toBook ? ' · saved to price book' : ''}`);
          }} />
      )}
      {editLine && (
        <Modal title={editLine.custom ? 'Edit custom item' : editLine.name} icon={Pencil} onClose={() => setEditing(null)}>
          <LineEditor l={editLine} custom={project.customLines.find((c) => c.id === editLine.id)} patch={patch} editCustom={editCustom} savePriceBook={savePriceBook} remove={remove} />
        </Modal>
      )}
    </div>
  );
}

const short = (s: string) => (s.length > 32 ? `${s.slice(0, 30)}…` : s);
interface RowProps { patch: Patch; remove: (l: MaterialLine) => void; openEditor: (l: MaterialLine) => void }

function LineEditor({ l, custom, patch, editCustom, savePriceBook, remove }: { l: MaterialLine; custom?: CustomLine; patch: Patch; editCustom: (id: string, p: Partial<CustomLine>) => void; savePriceBook: (l: MaterialLine) => void; remove: (l: MaterialLine) => void }) {
  return (
    <div className="space-y-4">
      {custom && (
        <div className="grid grid-cols-2 gap-3 rounded-2xl bg-ink-50 p-3 dark:bg-ink-800/50">
          <TextField className="col-span-2" label="Item name" value={custom.name} onChange={(v) => editCustom(custom.id, { name: v })} />
          <Select label="Section" value={custom.section} onChange={(v) => editCustom(custom.id, { section: v })} options={Object.keys(SECTIONS).map((k) => ({ value: Number(k), label: sectionLabel(Number(k)) }))} />
          <TextField label="Unit" value={custom.unit} onChange={(v) => editCustom(custom.id, { unit: v })} />
          <TextField className="col-span-2" label="Reason / note" value={custom.reason} onChange={(v) => editCustom(custom.id, { reason: v })} />
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <NumField label={custom ? 'Qty needed' : `Qty needed (auto ${num(l.autoQty)})`} value={l.qtyNeeded} onChange={(v) => patch(l.id, { qty: v })} />
        <NumField label="Buffer" suffix="%" value={Math.round(l.buffer * 1000) / 10} onChange={(v) => patch(l.id, { buffer: v / 100 })} />
        <NumField label={`Price per ${l.unit}`} prefix="$" value={l.price} onChange={(v) => patch(l.id, { price: v })} />
        <Select label="Price basis" value={l.priceBasis} onChange={(v) => patch(l.id, { priceBasis: v })} options={[...new Set([l.priceBasis, 'Estimate', 'HD listing', "Lowe's listing", 'Quote', 'Invoice'])].map((v) => ({ value: v, label: v }))} />
        <NumField label="Home Depot price" prefix="$" allowNull value={l.hdPrice ?? null} onChange={(v) => patch(l.id, { hdPrice: v ?? undefined })} />
        <NumField label="Lowe's price" prefix="$" allowNull value={l.lowesPrice ?? null} onChange={(v) => patch(l.id, { lowesPrice: v ?? undefined })} />
      </div>
      <TextField label="Home Depot product URL (blank = search)" value={l.hdIsSearch ? '' : l.hdUrl} placeholder="https://www.homedepot.com/p/…" onChange={(v) => patch(l.id, { hdUrl: v.trim() })} />
      <TextField label="Lowe's product URL (blank = search)" value={l.lowesIsSearch ? '' : l.lowesUrl} placeholder="https://www.lowes.com/pd/…" onChange={(v) => patch(l.id, { lowesUrl: v.trim() })} />
      <Toggle label="Include in estimate" checked={l.include} onChange={(b) => patch(l.id, { include: b })} />
      <div className="flex flex-wrap gap-2 border-t border-ink-100 pt-4 dark:border-ink-800">
        {!l.custom && <button className="btn btn-sm" onClick={() => savePriceBook(l)}><BookOpen className="h-3.5 w-3.5" />Save to price book</button>}
        <button className="btn btn-sm" onClick={() => patch(l.id, null)}><RotateCcw className="h-3.5 w-3.5" />Reset</button>
        <button className="btn btn-sm btn-danger ml-auto" onClick={() => remove(l)}><Trash2 className="h-3.5 w-3.5" />Remove item</button>
      </div>
      <p className="text-xs text-ink-500">Price updated {l.priceDate}. Edits affect this project only{!l.custom && ' until you save to the price book'}.</p>
    </div>
  );
}

function Links({ l }: { l: MaterialLine }) {
  return (
    <span className="flex flex-wrap gap-2 text-xs">
      <a className="chip py-1" href={l.hdUrl} target="_blank" rel="noopener noreferrer">{l.hdIsSearch ? 'HD search' : 'Home Depot'}<ExternalLink className="h-3 w-3" /></a>
      <a className="chip py-1" href={l.lowesUrl} target="_blank" rel="noopener noreferrer">{l.lowesIsSearch ? "Lowe's search" : "Lowe's"}<ExternalLink className="h-3 w-3" /></a>
      {l.storeUrl && <a className="chip py-1" href={l.storeUrl} target="_blank" rel="noopener noreferrer">{l.store}<ExternalLink className="h-3 w-3" /></a>}
    </span>
  );
}

function MobileRow({ l, patch, remove, openEditor }: { l: MaterialLine } & RowProps) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`px-1 py-1 transition-opacity ${l.include ? '' : 'opacity-50'}`}>
      <div className="flex items-center gap-1">
        <button className="flex min-h-touch min-w-0 flex-1 items-center gap-2 py-1.5 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold leading-snug">{l.name}{l.custom && <span className="pill ml-1.5 bg-brand-100 align-middle text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">custom</span>}</span>
            <span className="text-xs text-ink-500">{num(l.qtyToBuy)} {l.unit} × {money(l.price)}</span>
          </span>
          <b className="shrink-0 text-sm tabular-nums">{money0(l.costToBuy)}</b>
          <ChevronDown className={`h-4 w-4 shrink-0 text-ink-400 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
        <button className="btn btn-ghost btn-icon shrink-0 text-ink-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950" aria-label={`Remove ${l.name}`} onClick={() => remove(l)}><Trash2 className="h-4 w-4" /></button>
      </div>
      {open && (
        <div className="mb-2 animate-slide-down space-y-3 rounded-2xl bg-ink-50 p-3 dark:bg-ink-800/50">
          <p className="text-xs text-ink-600 dark:text-ink-400">{l.reason}</p>
          <div className="grid grid-cols-3 gap-2">
            <NumField small label="Qty" value={l.qtyNeeded} onChange={(v) => patch(l.id, { qty: v })} />
            <NumField small label="Buffer %" value={Math.round(l.buffer * 1000) / 10} onChange={(v) => patch(l.id, { buffer: v / 100 })} />
            <NumField small label={`$/${l.unit}`} value={l.price} onChange={(v) => patch(l.id, { price: v })} />
          </div>
          <div className="text-xs text-ink-500">Buy <b>{num(l.qtyToBuy)}</b> {l.unit} · {money(l.costIfReturned)} if buffer returned · {l.priceBasis} ({l.priceDate})</div>
          <Links l={l} />
          <div className="flex items-center justify-between gap-2">
            <Toggle label="Include" checked={l.include} onChange={(b) => patch(l.id, { include: b })} />
            <button className="btn btn-sm" onClick={() => openEditor(l)}><Pencil className="h-3.5 w-3.5" />More</button>
          </div>
        </div>
      )}
    </div>
  );
}

function DesktopTable({ lines, sections, secTotal, patch, openEditor, remove }: { lines: MaterialLine[]; sections: number[]; secTotal: (s: number) => { costToBuy: number } | undefined } & RowProps) {
  const shown = sections.filter((s) => lines.some((l) => l.section === s));
  return (
    <div className="card max-h-[72vh] overflow-auto p-0">
      <table className="w-full min-w-[1100px] border-collapse">
        <thead className="sticky top-0 z-10"><tr>
          {['Material', 'Qty needed', 'Buffer %', 'Qty to buy', 'Unit', 'Unit price', 'Cost to buy', 'If returned', 'Price basis', 'Store links', 'Incl.', ''].map((h) => <th key={h} className="th">{h}</th>)}
        </tr></thead>
        <tbody>
          {shown.map((s) => (
            <SectionRows key={s} s={s} total={secTotal(s)?.costToBuy ?? 0} lines={lines.filter((l) => l.section === s)} patch={patch} openEditor={openEditor} remove={remove} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SectionRows({ s, total, lines, patch, openEditor, remove }: { s: number; total: number; lines: MaterialLine[] } & RowProps) {
  return (
    <>
      <tr className="bg-ink-50/80 dark:bg-ink-800/60"><td className="td font-bold" colSpan={6}>{sectionLabel(s)}</td><td className="td text-right font-bold tabular-nums">{money(total)}</td><td className="td" colSpan={5} /></tr>
      {lines.map((l) => (
        <tr key={l.id} className={`group transition-colors hover:bg-brand-50/40 dark:hover:bg-ink-800/40 ${l.include ? '' : 'opacity-50'}`}>
          <td className="td min-w-[280px]">
            <button className="text-left font-medium hover:text-brand-600" onClick={() => openEditor(l)} title={l.reason}>{l.name}</button>
            {l.custom && <span className="pill ml-1.5 bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">custom</span>}
            <span className="block max-w-[360px] truncate text-xs text-ink-400">{l.reason}</span>
          </td>
          <td className="td w-24"><NumField small value={l.qtyNeeded} onChange={(v) => patch(l.id, { qty: v })} /></td>
          <td className="td w-20"><NumField small value={Math.round(l.buffer * 1000) / 10} onChange={(v) => patch(l.id, { buffer: v / 100 })} /></td>
          <td className="td text-right font-semibold tabular-nums">{num(l.qtyToBuy)}</td>
          <td className="td text-ink-500">{l.unit}</td>
          <td className="td w-24"><NumField small value={l.price} onChange={(v) => patch(l.id, { price: v })} /></td>
          <td className="td text-right font-semibold tabular-nums">{money(l.costToBuy)}</td>
          <td className="td text-right tabular-nums text-ink-500">{money(l.costIfReturned)}</td>
          <td className="td whitespace-nowrap text-xs text-ink-500">{l.priceBasis}<br />{l.priceDate}</td>
          <td className="td whitespace-nowrap text-xs">
            <a className="font-medium text-sky-700 hover:underline dark:text-sky-400" href={l.hdUrl} target="_blank" rel="noopener noreferrer">{l.hdIsSearch ? 'HD' : 'Home Depot'}</a>
            <a className="ml-2 font-medium text-sky-700 hover:underline dark:text-sky-400" href={l.lowesUrl} target="_blank" rel="noopener noreferrer">Lowe's</a>
            {l.storeUrl && <a className="ml-2 font-medium text-sky-700 hover:underline dark:text-sky-400" href={l.storeUrl} target="_blank" rel="noopener noreferrer">{l.store}</a>}
          </td>
          <td className="td text-center"><input type="checkbox" className="h-5 w-5 accent-brand-500" checked={l.include} aria-label={`Include ${l.name}`} onChange={(e) => patch(l.id, { include: e.target.checked })} /></td>
          <td className="td whitespace-nowrap">
            <button className="btn btn-ghost btn-icon btn-sm text-ink-400 hover:text-ink-700" aria-label={`Edit ${l.name}`} onClick={() => openEditor(l)}><Pencil className="h-4 w-4" /></button>
            <button className="btn btn-ghost btn-icon btn-sm text-ink-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950" aria-label={`Remove ${l.name}`} onClick={() => remove(l)}><Trash2 className="h-4 w-4" /></button>
          </td>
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
    <div className="stagger space-y-4">
      <section className="card">
        <div className="mb-2 flex justify-between text-sm"><span><b>{lines.length - remaining.length}</b> of {lines.length} bought</span><span className="text-ink-500">{money0(left)} left to buy</span></div>
        <Bar pct={lines.length ? ((lines.length - remaining.length) / lines.length) * 100 : 0} className="bg-gradient-to-r from-emerald-500 to-emerald-400" />
      </section>
      {secs.map((s) => (
        <Card key={s} title={sectionLabel(s)}>
          <ul className="divide-y divide-ink-100 dark:divide-ink-800">
            {lines.filter((l) => l.section === s).map((l) => (
              <li key={l.id}>
                <label className="flex min-h-touch cursor-pointer items-center gap-3 py-1.5">
                  <input type="checkbox" className="h-6 w-6 shrink-0 accent-emerald-500" checked={l.bought} onChange={(e) => patch(l.id, { bought: e.target.checked })} />
                  <span className={`flex-1 text-sm transition-colors ${l.bought ? 'text-ink-400 line-through' : ''}`}>{l.name}</span>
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
    <Card title="Return list" subtitle="Unopened / uncut buffer you can take back" icon={Undo2} tone="sky">
      {est.returns.length === 0 ? <EmptyState icon={Undo2} title="Nothing to return">No buffer items on this job.</EmptyState> : (
        <>
          <ul className="divide-y divide-ink-100 dark:divide-ink-800">
            {est.returns.map(({ line, qty, amount }) => (
              <li key={line.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <span className="flex-1">{line.name}<span className="block text-xs text-ink-500">buy {num(line.qtyToBuy)} · need {num(line.qtyNeeded)} {line.unit}</span></span>
                <span className="text-right"><b>{num(qty)}</b> {line.unit}<span className="block text-xs tabular-nums">{money(amount)}</span></span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex justify-between rounded-2xl bg-sky-50 px-4 py-3 text-base font-bold dark:bg-sky-500/10"><span>Expected refund (before tax)</span><span className="tabular-nums">{money(total)}</span></div>
        </>
      )}
    </Card>
  );
}

function Compare({ est, patch }: { est: TabProps['est']; patch: Patch }) {
  const t = est.totals;
  const lines = est.lines.filter((l) => l.include);
  const hdWins = t.hdTotal < t.lowesTotal;
  return (
    <div className="stagger space-y-4">
      <Card title="Store comparison" subtitle="Uses per-line store prices you enter (blank = project price)" icon={ArrowLeftRight} tone="sky">
        <div className="grid grid-cols-2 gap-3">
          <div className={`rounded-2xl p-3 ${hdWins && t.hdTotal !== t.lowesTotal ? 'bg-emerald-50 ring-2 ring-emerald-400 dark:bg-emerald-500/10' : 'bg-ink-50 dark:bg-ink-800/60'}`}><div className="text-xs font-semibold text-ink-500">Home Depot</div><div className="text-xl font-extrabold tabular-nums">{money0(t.hdTotal)}</div></div>
          <div className={`rounded-2xl p-3 ${!hdWins && t.hdTotal !== t.lowesTotal ? 'bg-emerald-50 ring-2 ring-emerald-400 dark:bg-emerald-500/10' : 'bg-ink-50 dark:bg-ink-800/60'}`}><div className="text-xs font-semibold text-ink-500">Lowe's</div><div className="text-xl font-extrabold tabular-nums">{money0(t.lowesTotal)}</div></div>
        </div>
        <p className="mt-2 text-sm">{t.hdTotal === t.lowesTotal ? 'Same total so far.' : <><b>{hdWins ? 'Home Depot' : "Lowe's"}</b> is cheaper by <b>{money0(Math.abs(t.hdTotal - t.lowesTotal))}</b>.</>} <span className="text-ink-500">{t.compareLines} line(s) have store prices.</span></p>
      </Card>
      <div className="card divide-y divide-ink-100 p-0 dark:divide-ink-800">
        {lines.map((l) => (
          <div key={l.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5">
            <div className="min-w-[180px] flex-1 text-sm font-medium">{l.name}<div className="text-xs font-normal text-ink-500">{num(l.qtyToBuy)} {l.unit} · project {money(l.price)}</div></div>
            <NumField small className="w-24" suffix="HD" allowNull value={l.hdPrice ?? null} onChange={(v) => patch(l.id, { hdPrice: v ?? undefined })} />
            <NumField small className="w-28" suffix="Lowe's" allowNull value={l.lowesPrice ?? null} onChange={(v) => patch(l.id, { lowesPrice: v ?? undefined })} />
          </div>
        ))}
      </div>
    </div>
  );
}

function AddLine({ catalog, removed, onAdd, onRestore, onClose }: { catalog: CatalogItem[]; removed: Set<string>; onAdd: (c: CustomLine, toBook: boolean) => void; onRestore: (id: string) => void; onClose: () => void }) {
  const [tab, setTab] = useState<'book' | 'custom'>('book');
  const [q, setQ] = useState('');
  const [f, setF] = useState({ name: '', section: 1, unit: 'each', qty: 1, price: 0, buffer: 0, reason: '' });
  const [toBook, setToBook] = useState(false);
  const hits = useMemo(() => catalog.filter((c) => !q || `${c.name} ${sectionLabel(c.section)}`.toLowerCase().includes(q.toLowerCase())).slice(0, 40), [catalog, q]);
  const mk = (c: Partial<CustomLine>): CustomLine => ({ id: `c_${crypto.randomUUID()}`, section: 1, name: '', qty: 1, unit: 'each', price: 0, buffer: 0, reason: 'Added manually', include: true, ...c });
  return (
    <Modal title="Add material item" icon={PackagePlus} onClose={onClose}>
      <div className="space-y-4">
        <Segmented value={tab} onChange={setTab} options={[{ value: 'book', label: <><BookOpen className="h-4 w-4" />Price book</> }, { value: 'custom', label: <><Pencil className="h-4 w-4" />Custom item</> }]} />
        {tab === 'book' ? (
          <>
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <input className="input pl-9" autoFocus placeholder="Search e.g. caulk, outlet, drywall" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the price book" />
            </label>
            <ul className="-mx-1 max-h-[45vh] divide-y divide-ink-100 overflow-auto dark:divide-ink-800">
              {hits.map((c) => {
                const isRemoved = removed.has(c.key);
                return (
                  <li key={c.key}>
                    <button className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-ink-50 dark:hover:bg-ink-800"
                      onClick={() => (isRemoved ? onRestore(c.key) : onAdd(mk({ section: c.section, name: c.name, unit: c.unit, price: c.price, buffer: c.buffer, reason: c.note || 'From price book' }), false))}>
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{c.name}</span><span className="text-xs text-ink-500">{sectionLabel(c.section)} · {money(c.price)}/{c.unit}</span></span>
                      {isRemoved ? <span className="pill bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"><RotateCcw className="h-3 w-3" />Restore</span>
                        : <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-500 text-white shadow-glow"><Plus className="h-4 w-4" /></span>}
                    </button>
                  </li>
                );
              })}
              {!hits.length && <li className="py-6 text-center text-sm text-ink-500">No match. <button className="font-semibold text-brand-600 underline" onClick={() => { setF({ ...f, name: q }); setTab('custom'); }}>Add “{q}” as a custom item</button></li>}
            </ul>
          </>
        ) : (
          <>
            <TextField label="Item name" value={f.name} onChange={(v) => setF({ ...f, name: v })} placeholder="e.g. Barn door hardware kit" />
            <div className="grid grid-cols-2 gap-3">
              <Select className="col-span-2" label="Section" value={f.section} onChange={(v) => setF({ ...f, section: v })} options={Object.keys(SECTIONS).map((k) => ({ value: Number(k), label: sectionLabel(Number(k)) }))} />
              <NumField label="Qty" value={f.qty} onChange={(v) => setF({ ...f, qty: v })} />
              <TextField label="Unit" value={f.unit} onChange={(v) => setF({ ...f, unit: v })} />
              <NumField label="Unit price" prefix="$" value={f.price} onChange={(v) => setF({ ...f, price: v })} />
              <NumField label="Buffer" suffix="%" value={f.buffer * 100} onChange={(v) => setF({ ...f, buffer: v / 100 })} />
              <TextField className="col-span-2" label="Note (optional)" value={f.reason} onChange={(v) => setF({ ...f, reason: v })} placeholder="Why it's needed" />
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-ink-50 px-4 py-2 text-sm dark:bg-ink-800/60"><span className="text-ink-500">Line total</span><b className="tabular-nums">{money(qtyToBuy(f.qty, f.buffer) * f.price)}</b></div>
            <Toggle label="Also save to my price book" hint="Reuse it on future jobs" checked={toBook} onChange={setToBook} />
            <button className="btn btn-primary w-full" disabled={!f.name.trim()} onClick={() => onAdd(mk({ ...f, name: f.name.trim(), reason: f.reason || 'Added manually' }), toBook)}><Plus className="h-4 w-4" />Add item</button>
          </>
        )}
      </div>
    </Modal>
  );
}
