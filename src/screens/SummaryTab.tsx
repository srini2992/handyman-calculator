import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Camera, CheckCircle2, FileSpreadsheet, FileText, GitBranch, Handshake, ImagePlus, Info, Landmark, ListPlus, Plus, Printer, Receipt, Share2, Trash2, X } from 'lucide-react';
import type { ChangeOrder, Project } from '../engine';
import type { ExportMode } from '../export/excel';
import { downloadExcel, fallbackLinks, shareExcel } from '../export/share';
import { repo } from '../storage';
import type { Photo } from '../storage/repository';
import { Accordion, AnimatedMoney, Banner, Card, Donut, EmptyState, NumField, Segmented, TextField, Toggle, money, money0, num, type Slice } from '../ui/ui';
import ClientLinkCard from './ClientLinkCard';
import type { TabProps } from './types';

export default function SummaryTab({ project, update, est, onPrint, askAgreed }: TabProps & { onPrint: (m: ExportMode) => void }) {
  const s = est.summary;
  const b = project.business;
  const [mode, setMode] = useState<ExportMode>('client');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [fallback, setFallback] = useState(false);

  const run = async (f: () => Promise<void>) => {
    setBusy(true); setMsg('');
    try { await f(); } catch (e) { setMsg(`Export failed: ${(e as Error).message}`); } finally { setBusy(false); }
  };
  const links = fallbackLinks(project, est, mode);
  const c = s.client;
  const slices: Slice[] = [
    { label: 'Labor', value: c.labor, color: '#0ea5e9' },
    { label: 'Materials', value: c.materials, color: '#f97316' },
    { label: 'Change orders', value: c.changeOrders, color: '#f59e0b' },
  ].filter((x) => x.value > 0.5);
  const sch = s.scheduleTotalPct;

  return (
    <div className="stagger space-y-4">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-ink-900 via-ink-900 to-ink-800 p-5 text-white shadow-lift sm:p-6">
        <div aria-hidden className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-brand-500/25 blur-3xl" />
        <div className="relative grid items-center gap-5 sm:grid-cols-[1fr_auto]">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-ink-300">
              {s.agreed ? <><CheckCircle2 className="h-4 w-4 text-emerald-400" />Final agreed price</> : 'Quoted price'}
              <span className={`pill normal-case tracking-normal ${s.materialsIncluded ? 'bg-white/10 text-white' : 'bg-amber-400/20 text-amber-200'}`}>{s.materialsIncluded ? 'Labor + materials' : 'Labor only, client buys materials'}</span>
            </div>
            {!s.materialsIncluded && <p className="mt-1 text-sm text-amber-200/90">Client also buys ~{money0(s.clientMaterials)} in materials (not in this price)</p>}
            <AnimatedMoney value={s.grand} className="mt-1 block text-4xl font-extrabold tracking-tight sm:text-5xl" />
            <div className="mt-2 flex flex-wrap gap-2 text-sm">
              <span className="rounded-full bg-sky-400/15 px-3 py-1 font-semibold text-sky-200">Labor {money0(s.laborFinal)}</span>
              {s.materialsIncluded && <span className="rounded-full bg-brand-400/15 px-3 py-1 font-semibold text-brand-200">Materials {money0(s.materialsFinal)}</span>}
            </div>
            {s.agreed && Math.abs(s.discount) > 0.5 && (
              <p className="mt-1 text-sm text-ink-300">Quote <span className="line-through">{money0(s.quoted)}</span> · {s.discount > 0 ? 'discount' : 'above quote'} {money0(Math.abs(s.discount))} ({Math.abs(s.discountPct).toFixed(1)}%)</p>
            )}
            {s.changeOrders > 0 && s.agreed && <p className="text-xs text-ink-400">Includes {money0(s.changeOrders)} in approved change orders</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="btn btn-primary" onClick={askAgreed}><Handshake className="h-4 w-4" />{s.agreed ? 'Change agreed price' : 'Set final agreed price'}</button>
              {s.agreed && <button className="btn border-white/15 bg-white/10 text-white hover:bg-white/20" onClick={() => update((p) => { p.business.agreedTotal = null; p.business.agreedLabor = null; p.business.agreedMaterials = null; })}>Use quote</button>}
            </div>
            <div className="mt-5 grid grid-cols-3 gap-2 text-sm sm:gap-3">
              <Kpi label="Your profit" v={money0(s.netProfit)} tone={s.netProfit < 0 ? 'text-red-400' : 'text-emerald-400'} />
              {s.costPerSqft > 0 ? <Kpi label="Per sq ft" v={`$${s.costPerSqft.toFixed(0)}`} /> : <Kpi label="Labor hours" v={est.labor.totalHours.toFixed(1)} />}
              <Kpi label="Deposit" v={money0(s.deposit)} />
            </div>
          </div>
          <div className="flex flex-col items-center gap-3">
            <Donut data={slices} size={176}>
              <div className="text-[10px] font-semibold uppercase tracking-wide text-ink-400">Client sees</div>
              <div className="text-lg font-extrabold">{money0(c.total)}</div>
            </Donut>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-ink-300">
              {slices.map((x) => <li key={x.label} className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full" style={{ background: x.color }} />{x.label}</li>)}
            </ul>
          </div>
        </div>
      </section>
      {s.netProfit < 0 && <Banner kind="error">The agreed price is below your costs + overhead. You are losing {money0(-s.netProfit)} on this job.</Banner>}

      <Accordion title="Pricing & payment terms" icon={Landmark} right={<span className="hidden text-xs text-ink-500 sm:inline">{b.profit}% profit · {b.depositPct}% deposit</span>}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <NumField label="Markup on materials" suffix="%" value={b.markupMaterials} onChange={(v) => update((p) => { p.business.markupMaterials = v; })} />
          <NumField label="Overhead" suffix="%" value={b.overhead} onChange={(v) => update((p) => { p.business.overhead = v; })} />
          <NumField label="Profit" suffix="%" value={b.profit} onChange={(v) => update((p) => { p.business.profit = v; })} />
          <NumField label="Contingency" suffix="%" value={b.contingency} onChange={(v) => update((p) => { p.business.contingency = v; })} />
          <NumField label="Minimum job charge" prefix="$" value={b.minCharge} onChange={(v) => update((p) => { p.business.minCharge = v; })} />
          <NumField label="Deposit" suffix="%" value={b.depositPct} onChange={(v) => update((p) => { p.business.depositPct = v; })} />
        </div>
        <h4 className="mb-2 mt-5 text-sm font-bold">Progress payments after the deposit</h4>
        <div className="space-y-2">
          {b.schedule.map((m, k) => (
            <div key={k} className="flex items-end gap-2">
              <TextField className="flex-1" label={k === 0 ? 'Milestone' : undefined} value={m.label} onChange={(v) => update((p) => { p.business.schedule[k].label = v; })} />
              <NumField className="w-24" label={k === 0 ? 'Share' : undefined} suffix="%" value={m.pct} onChange={(v) => update((p) => { p.business.schedule[k].pct = v; })} />
              <button className="btn btn-icon btn-ghost text-ink-400 hover:text-red-600" aria-label="Remove milestone" onClick={() => update((p) => { p.business.schedule.splice(k, 1); })}><X className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between">
          <button className="btn btn-sm" onClick={() => update((p) => { p.business.schedule.push({ label: 'Milestone', pct: 0 }); })}><Plus className="h-3.5 w-3.5" />Milestone</button>
          <span className={`pill ${Math.round(sch) === 100 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-red-100 text-red-700'}`}>Total {sch}%{Math.round(sch) === 100 ? '' : ' · should be 100%'}</span>
        </div>
      </Accordion>

      <Card title="Payment schedule" subtitle={`Based on the ${s.agreed ? 'agreed' : 'quoted'} price`} icon={Receipt} tone="green">
        <ol className="relative space-y-3 pl-6 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-0.5 before:bg-ink-100 dark:before:bg-ink-800">
          {s.schedule.map((x, k) => (
            <li key={k} className="relative flex items-center justify-between gap-2 text-sm">
              <i className="absolute -left-6 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full border-[3px] border-white bg-emerald-500 shadow dark:border-ink-900" />
              <span>{x.label} <span className="text-ink-400">· {x.pct}%</span></span><b className="tabular-nums">{money0(x.amount)}</b>
            </li>
          ))}
        </ol>
      </Card>

      <Card title="Export & share" subtitle="Excel, PDF or send to your client" icon={Share2} tone="sky">
        <Segmented value={mode} onChange={setMode} options={[{ value: 'client', label: 'Client copy' }, { value: 'internal', label: 'Internal copy' }]} />
        <p className="mt-2 text-xs text-ink-500 dark:text-ink-400">
          {mode === 'client' ? 'Final prices only. Hides markup, overhead, profit, buffers and price basis.' : 'Everything incl. margins and buffers. Do not give to the customer.'}
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <button className="btn btn-primary flex-col gap-1 py-3 text-xs sm:flex-row sm:text-sm" disabled={busy} onClick={() => run(() => downloadExcel(project, est, mode))}><FileSpreadsheet className="h-5 w-5" />Excel</button>
          <button className="btn flex-col gap-1 py-3 text-xs sm:flex-row sm:text-sm" disabled={busy} onClick={() => run(async () => { const r = await shareExcel(project, est, mode); if (r === 'downloaded') { setFallback(true); setMsg('Sharing files is not supported here; the file was downloaded. Use a link below to send the text summary.'); } })}><Share2 className="h-5 w-5" />Share</button>
          <button className="btn flex-col gap-1 py-3 text-xs sm:flex-row sm:text-sm" onClick={() => onPrint(mode)}><Printer className="h-5 w-5" />Print / PDF</button>
        </div>
        {fallback && (
          <div className="mt-2 flex gap-2 text-sm">
            <a className="btn btn-sm" href={links.mailto}>Email</a><a className="btn btn-sm" href={links.whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp</a><a className="btn btn-sm" href={links.sms}>SMS</a>
          </div>
        )}
        {msg && <div className="mt-2"><Banner kind="info">{msg}</Banner></div>}
      </Card>

      <ClientLinkCard project={project} est={est} kind="full" />

      <Card title="Estimate breakdown" subtitle="Internal view" icon={FileText} tone="ink">
        <table className="w-full text-sm"><tbody>
          <H>Labor</H>
          <R k={s.approvedLabor ? 'Final approved labor cost' : 'Labor (self-performed)'} v={s.labor} />
          {!s.approvedLabor && s.subs > 0 && <R k="Subcontractors (licensed trades)" v={s.subs} />}
          {s.permits > 0 && <R k="Permits / fees / allowances" v={s.permits} />}
          <R k={`Overhead (${b.overhead}%)`} v={s.overhead} />
          <R k={`Profit (${b.profit}%)`} v={s.profit} />
          <R k={`Contingency (${b.contingency}%)`} v={s.contingency} />
          {s.minChargeAdj > 0 && <R k="Minimum job charge adjustment" v={s.minChargeAdj} />}
          <Sub k="Labor price" v={s.laborPrice} />
          {s.agreed && Math.abs(s.laborDiscount) > 0.5 && <R k="Agreed labor discount" v={-s.laborDiscount} />}
          <H>Materials</H>
          {s.materialsIncluded ? <>
            <R k="Materials subtotal (taxable)" v={s.materialsBuy} />
            <R k={`Sales tax (${project.inputs.adv.taxRate}%)`} v={s.tax} />
            <R k={`Markup on materials (${b.markupMaterials}%)`} v={s.materialsMarkup} />
            <Sub k="Materials price" v={s.materialsPrice} />
            {s.agreed && Math.abs(s.materialsDiscount) > 0.5 && <R k="Agreed materials discount" v={-s.materialsDiscount} />}
          </> : <R k="Homeowner buys from the list (not included)" text="—" muted />}
          {s.changeOrders > 0 && <><H>Extras</H><R k="Approved change orders" v={s.changeOrders} /></>}
          <tr className="border-t-2 border-ink-200 font-bold dark:border-ink-700"><td className="pt-2">Quoted total</td><td className="pt-2 text-right tabular-nums">{money(s.quoted)}</td></tr>
          {s.agreed && <tr className="text-base font-extrabold text-brand-600 dark:text-brand-400"><td className="pt-1">Final agreed total</td><td className="pt-1 text-right tabular-nums">{money(s.grand)}</td></tr>}
          <tr><td colSpan={2} className="pt-3" /></tr>
          {s.costPerSqft > 0 && <R k="Cost per sq ft" v={s.costPerSqft} muted />}
          {!s.materialsIncluded && <R k="Client's materials budget (est., incl. tax)" v={s.clientMaterials} muted />}
          {s.materialsIncluded && <R k="Materials net if buffer returned (incl. tax)" v={s.materialsNetIfReturned} muted />}
          <R k="Home Depot / Lowe's materials (entered prices)" text={`${money(est.totals.hdTotal, 0)} / ${money(est.totals.lowesTotal, 0)}`} muted />
        </tbody></table>
        <p className="mt-3 text-xs text-ink-400">{num(est.lines.filter((l) => l.include).length)} material lines included.</p>
      </Card>

      <Accordion title={`Assumptions, exclusions & warnings${est.warnings.length ? ` (${est.warnings.length})` : ''}`} icon={est.warnings.length ? AlertTriangle : Info}>
        <Notes title="Assumptions" items={est.assumptions} />
        <Notes title="Exclusions" items={est.exclusions} />
        <Notes title="Warnings" items={est.warnings} />
        <Notes title="Local code notes (verify locally)" items={est.codeNotes} />
      </Accordion>

      <ChangeOrders project={project} update={update} />
      <Versions project={project} />
      <Photos projectId={project.id} />
    </div>
  );
}

const Kpi = ({ label, v, tone = '' }: { label: string; v: string; tone?: string }) => (
  <div className="rounded-2xl bg-white/[.06] px-3 py-2"><div className="text-[10px] font-semibold uppercase tracking-wide text-ink-400">{label}</div><div className={`text-sm font-bold tabular-nums sm:text-base ${tone}`}>{v}</div></div>
);
const Notes = ({ title, items }: { title: string; items: string[] }) => items.length ? (
  <div className="mb-3 last:mb-0"><h4 className="mb-1 text-xs font-bold uppercase tracking-wide text-ink-500">{title}</h4><ul className="list-disc space-y-0.5 pl-5 text-sm text-ink-700 dark:text-ink-300">{items.map((a, k) => <li key={k}>{a}</li>)}</ul></div>
) : null;

const H = ({ children }: { children: string }) => <tr><td colSpan={2} className="pb-1 pt-3 text-[11px] font-bold uppercase tracking-wider text-ink-400 first:pt-0">{children}</td></tr>;
const Sub = ({ k, v }: { k: string; v: number }) => <tr className="font-semibold"><td className="border-t border-ink-100 pt-1 dark:border-ink-800">{k}</td><td className="border-t border-ink-100 pt-1 text-right tabular-nums dark:border-ink-800">{money(v)}</td></tr>;

function R({ k, v, text, muted }: { k: string; v?: number; text?: string; muted?: boolean }) {
  return <tr className={muted ? 'text-ink-500' : ''}><td className="py-1">{k}</td><td className="text-right tabular-nums">{text ?? money(v ?? 0)}</td></tr>;
}

function ChangeOrders({ project, update }: Pick<TabProps, 'project' | 'update'>) {
  const add = () => update((p) => { p.changeOrders.push({ id: crypto.randomUUID(), description: '', hours: 0, materials: 0, price: 0, approved: false, date: new Date().toISOString().slice(0, 10) }); });
  const set = (id: string, patch: Partial<ChangeOrder>) => update((p) => { const c = p.changeOrders.find((x) => x.id === id); if (c) Object.assign(c, patch); });
  return (
    <Card title="Change orders" subtitle="Only approved ones are added to the total" icon={ListPlus} tone="ink" right={<button className="btn btn-sm" onClick={add}><Plus className="h-3.5 w-3.5" />Add</button>}>
      {project.changeOrders.length === 0 && <p className="text-sm text-ink-500">No change orders yet.</p>}
      <div className="space-y-3">
        {project.changeOrders.map((c) => (
          <div key={c.id} className="animate-fade-up rounded-2xl border border-ink-100 p-3 dark:border-ink-800">
            <TextField label="Description" value={c.description} onChange={(v) => set(c.id, { description: v })} />
            <div className="mt-2 grid grid-cols-3 gap-2">
              <NumField label="Hours" value={c.hours} onChange={(v) => set(c.id, { hours: v })} />
              <NumField label="Materials" prefix="$" value={c.materials} onChange={(v) => set(c.id, { materials: v })} />
              <NumField label="Price" prefix="$" value={c.price} onChange={(v) => set(c.id, { price: v })} />
            </div>
            <div className="flex items-center justify-between">
              <Toggle label="Approved" checked={c.approved} onChange={(b) => set(c.id, { approved: b })} />
              <button className="btn btn-sm btn-ghost text-red-600" onClick={() => update((p) => { p.changeOrders = p.changeOrders.filter((x) => x.id !== c.id); })}><Trash2 className="h-3.5 w-3.5" />Remove</button>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function Versions({ project }: { project: Project }) {
  const nav = useNavigate();
  const [family, setFamily] = useState<Project[]>([]);
  useEffect(() => { repo.listProjects().then((all) => setFamily(all.filter((p) => p.familyId === project.familyId).sort((a, b) => a.createdAt - b.createdAt))); }, [project.familyId, project.id]);
  const dup = async () => {
    const c = structuredClone(project);
    Object.assign(c, { id: crypto.randomUUID(), versionLabel: `Quote v${family.length + 1}`, createdAt: Date.now(), updatedAt: Date.now(), status: 'Lead' });
    await repo.saveProject(c);
    nav(`/project/${c.id}/inputs`);
  };
  return (
    <Card title="Versions" icon={GitBranch} tone="ink" right={<button className="btn btn-sm" onClick={dup}><Plus className="h-3.5 w-3.5" />New version</button>}>
      <ul className="text-sm">
        {family.map((v) => (
          <li key={v.id} className="flex items-center justify-between border-b border-ink-100 py-2 last:border-0 dark:border-ink-800">
            {v.id === project.id ? <b className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-brand-500" />{v.versionLabel} (this one)</b> : <Link className="font-medium text-brand-600 hover:underline" to={`/project/${v.id}/summary`}>{v.versionLabel}</Link>}
            <span className="text-xs text-ink-500">{new Date(v.updatedAt).toLocaleDateString()}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

async function compress(file: File, max = 1600, quality = 0.72): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('compress failed'))), 'image/jpeg', quality));
}

function Photos({ projectId }: { projectId: string }) {
  const [photos, setPhotos] = useState<(Photo & { url: string })[]>([]);
  const load = async () => setPhotos((await repo.listPhotos(projectId)).sort((a, b) => a.createdAt - b.createdAt).map((p) => ({ ...p, url: URL.createObjectURL(p.blob) })));
  useEffect(() => { void load(); return () => photos.forEach((p) => URL.revokeObjectURL(p.url)); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [projectId]);
  const onFiles = async (files: FileList | null) => {
    if (!files) return;
    for (const f of Array.from(files)) await repo.savePhoto({ id: crypto.randomUUID(), projectId, caption: '', createdAt: Date.now(), blob: await compress(f) });
    await load();
  };
  return (
    <Card title="Photos" subtitle="Stored on this device" icon={Camera} tone="sky" right={<label className="btn btn-sm cursor-pointer"><ImagePlus className="h-3.5 w-3.5" />Add<input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { void onFiles(e.target.files); e.target.value = ''; }} /></label>}>
      {photos.length === 0 && <EmptyState icon={Camera} title="No photos yet">Snap before / after shots of the job.</EmptyState>}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {photos.map((p) => (
          <figure key={p.id} className="group relative animate-scale-in overflow-hidden rounded-xl">
            <img src={p.url} alt={p.caption || 'Project photo'} className="aspect-square w-full object-cover transition duration-300 group-hover:scale-105" />
            <button className="absolute right-1 top-1 grid h-8 w-8 place-items-center rounded-full bg-ink-950/60 text-white backdrop-blur transition hover:bg-red-600" aria-label="Delete photo" onClick={async () => { await repo.deletePhoto(p.id); await load(); }}><X className="h-4 w-4" /></button>
          </figure>
        ))}
      </div>
    </Card>
  );
}
