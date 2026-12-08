import { useMemo, useState } from 'react';
import { SECTIONS, sectionLabel, type CatalogItem } from '../engine';
import { applyCsv, catalogToCsv } from '../export/csv';
import { downloadBlob } from '../export/share';
import { useApp } from '../state';
import seed from '../data/catalog.seed.json';
import Page from '../ui/Page';
import { Banner, Card, NumField, Select, TextField, Toggle } from '../ui/ui';

export default function PriceBook() {
  const { catalog, setCatalog } = useApp();
  const [q, setQ] = useState('');
  const [sec, setSec] = useState(0);
  const [msg, setMsg] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  const shown = useMemo(() => catalog.filter((c) => (!sec || c.section === sec) && (!q || `${c.name} ${c.key}`.toLowerCase().includes(q.toLowerCase()))), [catalog, q, sec]);
  const edit = (key: string, patch: Partial<CatalogItem>) => {
    const today = new Date().toISOString().slice(0, 10);
    void setCatalog(catalog.map((c) => (c.key === key ? { ...c, ...patch, ...('price' in patch ? { priceDate: today } : {}) } : c)));
  };
  const add = () => {
    const key = `u_${crypto.randomUUID().slice(0, 8)}`;
    void setCatalog([...catalog, { key, section: sec || 1, name: 'New item', unit: 'each', price: 0, buffer: 0, returnable: false, query: 'new item', priceBasis: 'Estimate', priceDate: new Date().toISOString().slice(0, 10), note: '' }]);
    setOpen(key);
  };
  const remove = (key: string) => { if (window.confirm('Delete this price book item? Built-in items return after a reset.')) void setCatalog(catalog.filter((c) => c.key !== key)); };
  const onCsv = async (f: File | undefined) => {
    if (!f) return;
    try { const r = applyCsv(await f.text(), catalog); await setCatalog(r.items); setMsg(`Imported: ${r.updated} updated, ${r.added} added.`); } catch (e) { setMsg(`Import failed: ${(e as Error).message}`); }
  };

  return (
    <Page title="Price book" right={<button className="btn btn-sm btn-primary" onClick={add}>+ Item</button>}>
      <Banner kind="info">Global prices. Edits made inside a project only change that project unless you tap “Save to price book”. Rules-driven items keep their key; items you add here can be inserted into a project with “+ Add line”.</Banner>
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-sm" onClick={() => downloadBlob(new Blob([catalogToCsv(catalog)], { type: 'text/csv' }), 'price-book.csv')}>Export CSV</button>
        <label className="btn btn-sm cursor-pointer">Import CSV<input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { void onCsv(e.target.files?.[0]); e.target.value = ''; }} /></label>
        <button className="btn btn-sm btn-danger" onClick={() => { if (window.confirm('Reset every price, buffer and link to the built-in defaults?')) void setCatalog(seed as CatalogItem[]); }}>Reset to defaults</button>
      </div>
      {msg && <Banner kind="info">{msg}</Banner>}
      <div className="grid grid-cols-2 gap-2">
        <input className="input" placeholder="Search" aria-label="Search price book" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input" aria-label="Section" value={sec} onChange={(e) => setSec(Number(e.target.value))}>
          <option value={0}>All sections</option>{Object.keys(SECTIONS).map((k) => <option key={k} value={k}>{sectionLabel(Number(k))}</option>)}
        </select>
      </div>
      <p className="text-xs text-stone-500">{shown.length} items</p>
      {shown.map((c) => (
        <Card key={c.key}>
          <button className="flex w-full items-start justify-between gap-2 text-left" onClick={() => setOpen(open === c.key ? null : c.key)} aria-expanded={open === c.key}>
            <span className="min-w-0 flex-1 text-sm font-medium">{c.name}<span className="block text-xs font-normal text-stone-500">{sectionLabel(c.section)} · updated {c.priceDate}</span></span>
            <span className="shrink-0 text-sm font-semibold">${c.price.toFixed(2)}/{c.unit}</span>
          </button>
          {open === c.key && (
            <div className="mt-3 space-y-3">
              <TextField label="Name" value={c.name} onChange={(v) => edit(c.key, { name: v })} />
              <div className="grid grid-cols-2 gap-3">
                <Select label="Section" value={c.section} onChange={(v) => edit(c.key, { section: v })} options={Object.keys(SECTIONS).map((k) => ({ value: Number(k), label: sectionLabel(Number(k)) }))} />
                <TextField label="Unit" value={c.unit} onChange={(v) => edit(c.key, { unit: v })} />
                <NumField label="Unit price" suffix="$" value={c.price} onChange={(v) => edit(c.key, { price: v })} />
                <NumField label="Default buffer" suffix="%" value={Math.round(c.buffer * 1000) / 10} onChange={(v) => edit(c.key, { buffer: v / 100, returnable: v > 0 ? true : c.returnable })} />
                <Select label="Price basis" value={c.priceBasis} onChange={(v) => edit(c.key, { priceBasis: v })} options={[...new Set([c.priceBasis, 'Estimate', 'HD listing', "Lowe's listing", 'Quote', 'Invoice'])].map((v) => ({ value: v, label: v }))} />
                <Toggle label="Returnable" checked={c.returnable} onChange={(b) => edit(c.key, { returnable: b })} />
              </div>
              <TextField label="Store search query" value={c.query} onChange={(v) => edit(c.key, { query: v })} />
              <TextField label="Exact Home Depot URL (optional)" value={c.hdUrl ?? ''} onChange={(v) => edit(c.key, { hdUrl: v.trim() || undefined })} />
              <TextField label="Exact Lowe's URL (optional)" value={c.lowesUrl ?? ''} onChange={(v) => edit(c.key, { lowesUrl: v.trim() || undefined })} />
              <TextField label="Note / default reason" value={c.note} onChange={(v) => edit(c.key, { note: v })} />
              <button className="btn btn-sm btn-danger" onClick={() => remove(c.key)}>Delete item</button>
            </div>
          )}
        </Card>
      ))}
    </Page>
  );
}
