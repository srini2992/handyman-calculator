import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { ChangeOrder, Project } from '../engine';
import type { ExportMode } from '../export/excel';
import { downloadExcel, fallbackLinks, shareExcel } from '../export/share';
import { buildSharePayload, encryptPayload, pinFromPhone, shareUrl } from '../share/shareLink';
import { repo } from '../storage';
import type { Photo } from '../storage/repository';
import { Banner, Card, NumField, Select, TextField, Toggle, money, num } from '../ui/ui';
import type { TabProps } from './types';

export default function SummaryTab({ project, update, est, onPrint }: TabProps & { onPrint: (m: ExportMode) => void }) {
  const s = est.summary;
  const [mode, setMode] = useState<ExportMode>('client');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [fallback, setFallback] = useState(false);

  const run = async (f: () => Promise<void>) => {
    setBusy(true); setMsg('');
    try { await f(); } catch (e) { setMsg(`Export failed: ${(e as Error).message}`); } finally { setBusy(false); }
  };
  const links = fallbackLinks(project, est, mode);

  return (
    <div className="space-y-3">
      <Card title="Export & share">
        <Select label="Copy type" value={mode} onChange={setMode} options={[
          { value: 'client', label: 'Client copy (final prices only)' },
          { value: 'internal', label: 'Internal (everything)' },
        ]} />
        <p className="mt-1 text-xs text-stone-500">
          {mode === 'client' ? 'Hides price basis, buffer %, cost-if-buffer-returned, markup, overhead and profit lines.' : 'Includes price basis, buffers, return costs and all margin lines. Do not give to the customer.'}
        </p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          <button className="btn btn-primary" disabled={busy} onClick={() => run(() => downloadExcel(project, est, mode))}>Download Excel</button>
          <button className="btn" disabled={busy} onClick={() => run(async () => { const r = await shareExcel(project, est, mode); if (r === 'downloaded') { setFallback(true); setMsg('Sharing files is not supported here; the file was downloaded. Use a link below to send the text summary.'); } })}>Share</button>
          <button className="btn" onClick={() => onPrint(mode)}>Print / PDF</button>
        </div>
        {fallback && (
          <div className="mt-2 flex gap-2 text-sm">
            <a className="btn btn-sm" href={links.mailto}>Email</a><a className="btn btn-sm" href={links.whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp</a><a className="btn btn-sm" href={links.sms}>SMS</a>
          </div>
        )}
        {msg && <div className="mt-2"><Banner kind="info">{msg}</Banner></div>}
      </Card>

      <ClientPortal project={project} est={est} />

      <Card title="Estimate summary">
        <table className="w-full text-sm"><tbody>
          <R k="Materials subtotal (taxable)" v={s.materialsBuy} />
          <R k={`Sales tax (${project.inputs.adv.taxRate}%)`} v={s.tax} />
          <R k={`Markup on materials (${project.business.markupMaterials}%)`} v={s.materialsMarkup} />
          <R k={s.approvedLabor ? 'Final approved labor cost' : 'Labor (self-performed)'} v={s.labor} />
          {!s.approvedLabor && <R k="Subcontractors (licensed trades)" v={s.subs} />}
          <R k="Permits / dumpster / allowances" v={s.permits} />
          <R k={`Overhead (${project.business.overhead}%)`} v={s.overhead} />
          <R k={`Profit (${project.business.profit}%)`} v={s.profit} />
          <R k={`Contingency (${project.business.contingency}%)`} v={s.contingency} />
          {s.changeOrders > 0 && <R k="Approved change orders" v={s.changeOrders} />}
          {s.minChargeAdj > 0 && <R k="Minimum job charge adjustment" v={s.minChargeAdj} />}
          <tr className="border-t text-base font-bold"><td className="pt-1">GRAND TOTAL</td><td className="pt-1 text-right">{money(s.grand)}</td></tr>
          <R k="Cost per sq ft" v={s.costPerSqft} muted />
          <R k="Materials net if buffer returned (incl. tax)" v={s.materialsNetIfReturned} muted />
          <R k="Home Depot / Lowe's materials (entered prices)" text={`${money(est.totals.hdTotal, 0)} / ${money(est.totals.lowesTotal, 0)}`} muted />
        </tbody></table>
      </Card>

      <Card title="Payment schedule">
        <ul className="text-sm">
          {s.schedule.map((x, k) => <li key={k} className="flex justify-between border-b border-stone-100 py-1 dark:border-stone-800"><span>{x.label} ({x.pct}%)</span><b>{money(x.amount)}</b></li>)}
        </ul>
        {Math.round(s.scheduleTotalPct) !== 100 && <p className="mt-1 text-xs text-red-600">Schedule totals {s.scheduleTotalPct}%, not 100%.</p>}
      </Card>

      <Card title="Assumptions & exclusions">
        <h4 className="text-xs font-semibold uppercase text-stone-500">Assumptions</h4>
        <ul className="mb-2 list-disc pl-5 text-sm">{est.assumptions.map((a, k) => <li key={k}>{a}</li>)}</ul>
        <h4 className="text-xs font-semibold uppercase text-stone-500">Exclusions</h4>
        <ul className="mb-2 list-disc pl-5 text-sm">{est.exclusions.map((a, k) => <li key={k}>{a}</li>)}</ul>
        <h4 className="text-xs font-semibold uppercase text-stone-500">Warnings</h4>
        <ul className="mb-2 list-disc pl-5 text-sm">{est.warnings.map((a, k) => <li key={k}>{a}</li>)}</ul>
        <h4 className="text-xs font-semibold uppercase text-stone-500">Ohio / local code notes (verify locally)</h4>
        <ul className="list-disc pl-5 text-sm">{est.codeNotes.map((a, k) => <li key={k}>{a}</li>)}</ul>
      </Card>

      <ChangeOrders project={project} update={update} />
      <Versions project={project} />
      <Photos projectId={project.id} />
      <p className="text-center text-xs text-stone-500">{num(est.lines.filter((l) => l.include).length)} material lines included.</p>
    </div>
  );
}

function R({ k, v, text, muted }: { k: string; v?: number; text?: string; muted?: boolean }) {
  return <tr className={muted ? 'text-stone-500' : ''}><td className="py-0.5">{k}</td><td className="text-right">{text ?? money(v ?? 0)}</td></tr>;
}

function ChangeOrders({ project, update }: Pick<TabProps, 'project' | 'update'>) {
  const add = () => update((p) => { p.changeOrders.push({ id: crypto.randomUUID(), description: '', hours: 0, materials: 0, price: 0, approved: false, date: new Date().toISOString().slice(0, 10) }); });
  const set = (id: string, patch: Partial<ChangeOrder>) => update((p) => { const c = p.changeOrders.find((x) => x.id === id); if (c) Object.assign(c, patch); });
  return (
    <Card title="Change orders" right={<button className="btn btn-sm" onClick={add}>+ Add</button>}>
      {project.changeOrders.length === 0 && <p className="text-sm text-stone-500">No change orders. Only approved ones are added to the total.</p>}
      <div className="space-y-3">
        {project.changeOrders.map((c) => (
          <div key={c.id} className="rounded-lg border border-stone-200 p-2 dark:border-stone-800">
            <TextField label="Description" value={c.description} onChange={(v) => set(c.id, { description: v })} />
            <div className="mt-2 grid grid-cols-3 gap-2">
              <NumField label="Hours" value={c.hours} onChange={(v) => set(c.id, { hours: v })} />
              <NumField label="Materials $" value={c.materials} onChange={(v) => set(c.id, { materials: v })} />
              <NumField label="Price $" value={c.price} onChange={(v) => set(c.id, { price: v })} />
            </div>
            <div className="flex items-center justify-between">
              <Toggle label="Approved" checked={c.approved} onChange={(b) => set(c.id, { approved: b })} />
              <button className="btn btn-sm btn-danger" onClick={() => update((p) => { p.changeOrders = p.changeOrders.filter((x) => x.id !== c.id); })}>Remove</button>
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
    <Card title="Versions" right={<button className="btn btn-sm" onClick={dup}>Duplicate as new version</button>}>
      <ul className="text-sm">
        {family.map((v) => (
          <li key={v.id} className="flex items-center justify-between border-b border-stone-100 py-1 dark:border-stone-800">
            {v.id === project.id ? <b>{v.versionLabel} (this one)</b> : <Link className="underline" to={`/project/${v.id}/summary`}>{v.versionLabel}</Link>}
            <span className="text-xs text-stone-500">{new Date(v.updatedAt).toLocaleDateString()}</span>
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
    <Card title="Photos (stored on this device)">
      <label className="btn btn-sm cursor-pointer">+ Add photos<input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { void onFiles(e.target.files); e.target.value = ''; }} /></label>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {photos.map((p) => (
          <figure key={p.id} className="relative">
            <img src={p.url} alt={p.caption || 'Project photo'} className="aspect-square w-full rounded-lg object-cover" />
            <button className="btn btn-sm absolute right-1 top-1 min-h-[28px] min-w-[28px] px-1" aria-label="Delete photo" onClick={async () => { await repo.deletePhoto(p.id); await load(); }}>✕</button>
          </figure>
        ))}
      </div>
    </Card>
  );
}

function ClientPortal({ project, est }: { project: Project; est: TabProps['est'] }) {
  const pin = pinFromPhone(project.clientPhone);
  const [link, setLink] = useState('');
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState('');
  const make = async () => {
    setMsg('');
    const payload = buildSharePayload(project, est, (n) => n.replace(/\(.*?\)/g, ' ').replace(/[,/]+/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 9).join(' '));
    const url = shareUrl(await encryptPayload(payload, pin));
    setLink(url);
    try { await navigator.clipboard.writeText(url); setMsg('Link copied.'); } catch { setMsg('Copy the link below.'); }
  };
  const text = encodeURIComponent(`Your basement project materials and checklist: ${link}\nI will send your PIN separately.`);
  return (
    <Card title="Client link (materials, labor cost & shopping checklist)">
      {!pin ? <Banner kind="warn">Add the client's phone number on the Inputs tab (at least 4 digits). The PIN is its last 4 digits.</Banner> : (
        <>
          <p className="text-sm">Client PIN: <b className="tracking-widest">{show ? pin : '••••'}</b> <button className="btn btn-sm ml-2" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button></p>
          <p className="mt-1 text-xs text-stone-500">The link holds an encrypted snapshot (materials to buy, estimated tax, labor cost) and needs no account. Send the PIN separately. Re-generate the link after you change the estimate. A 4-digit PIN is a convenience gate, not strong security.</p>
          <button className="btn btn-primary mt-2 w-full" onClick={make}>Create / refresh client link</button>
          {link && (
            <div className="mt-2 space-y-2">
              <input className="input input-sm" readOnly value={link} aria-label="Client link" onFocus={(e) => e.target.select()} />
              <div className="flex flex-wrap gap-2">
                <a className="btn btn-sm" href={`https://wa.me/?text=${text}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
                <a className="btn btn-sm" href={`sms:${project.clientPhone.replace(/[^\d+]/g, '')}?&body=${text}`}>SMS</a>
                <a className="btn btn-sm" href={`mailto:${project.clientEmail}?subject=${encodeURIComponent('Your basement project')}&body=${text}`}>Email</a>
                {'share' in navigator && <button className="btn btn-sm" onClick={() => navigator.share({ title: project.name, url: link }).catch(() => {})}>Share…</button>}
              </div>
            </div>
          )}
          {msg && <p className="mt-1 text-xs text-stone-500">{msg}</p>}
        </>
      )}
    </Card>
  );
}
