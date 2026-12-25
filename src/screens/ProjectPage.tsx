import { useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Calculator, ChevronDown, ClipboardList, Handshake, HardHat, Package, Pencil, Ruler, Wallet, CloudCheck, Loader2 } from 'lucide-react';
import { STATUSES, type Estimate, type Project, type Status } from '../engine';
import { useProject } from '../state';
import { AnimatedMoney, Donut, money0, statusDot, useMedia, type Slice } from '../ui/ui';
import InputsTab from './InputsTab';
import MaterialsTab from './MaterialsTab';
import LaborTab from './LaborTab';
import SummaryTab from './SummaryTab';
import TrackingTab from './TrackingTab';
import PrintView from './PrintView';
import AgreedPriceModal from './AgreedPriceModal';
import { Splash } from '../ui/GateShell';
import type { ExportMode } from '../export/excel';

const TABS = [
  { k: 'inputs', label: 'Inputs', icon: Ruler },
  { k: 'materials', label: 'Materials', icon: Package },
  { k: 'labor', label: 'Labor', icon: HardHat },
  { k: 'summary', label: 'Summary', icon: Calculator },
  { k: 'tracking', label: 'Payments', icon: Wallet },
] as const;

export default function ProjectPage() {
  const { id = '', tab = 'inputs' } = useParams();
  const nav = useNavigate();
  const { project, update, est, saved } = useProject(id);
  const [printMode, setPrintMode] = useState<ExportMode>('internal');
  const [agreeOpen, setAgreeOpen] = useState<string | null>(null);
  const wide = useMedia('(min-width: 1024px)');

  if (project === undefined) return <Splash />;
  if (project === null || !est) return <div className="p-10 text-center">Project not found. <Link className="font-semibold text-brand-600 underline" to="/">Back to projects</Link></div>;
  const askAgreed = () => setAgreeOpen('');
  const props = { project, update, est, askAgreed };
  const print = (mode: ExportMode) => { setPrintMode(mode); setTimeout(() => window.print(), 80); };
  const s = est.summary;

  const setStatus = (st: Status) => {
    update((p) => { p.status = st; });
    if ((st === 'Won' || st === 'In progress') && !s.agreed)
      setAgreeOpen(`Nice, the job is ${st === 'Won' ? 'won' : 'starting'}! What final price did the client agree to?`);
  };

  return (
    <div className="pb-28 lg:pb-10">
      <div className="no-print">
        <header className="sticky top-0 z-30 border-b border-ink-100 bg-white/80 pt-[env(safe-area-inset-top)] backdrop-blur-xl dark:border-ink-800 dark:bg-ink-950/80">
          <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-2 lg:px-6">
            <button className="btn btn-ghost btn-icon" onClick={() => nav('/')} aria-label="Back to projects"><ArrowLeft className="h-5 w-5" /></button>
            <label className="group relative flex min-w-0 flex-1 items-center gap-1.5">
              <input className="min-w-0 flex-1 truncate rounded-lg bg-transparent px-1 py-1 text-base font-extrabold tracking-tight outline-none transition focus:bg-ink-100 dark:focus:bg-ink-800 sm:text-lg"
                value={project.name} aria-label="Project name" onChange={(e) => update((p) => { p.name = e.target.value; })} />
              <Pencil className="h-3.5 w-3.5 shrink-0 text-ink-300 opacity-0 transition group-hover:opacity-100" />
            </label>
            <StatusSelect value={project.status} onChange={setStatus} />
            <div className="hidden text-right sm:block lg:hidden">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-ink-400">{s.agreed ? 'Agreed' : 'Total'}</div>
              <AnimatedMoney value={s.grand} className="text-base font-extrabold" />
            </div>
          </div>
          {wide && <DesktopTabs id={id} tab={tab} />}
          {!wide && (
            <div className="flex items-center justify-between border-t border-ink-100 px-4 py-1.5 text-xs sm:hidden dark:border-ink-800">
              <span className="flex items-center gap-1 text-ink-500">{saved ? <CloudCheck className="h-3.5 w-3.5 text-emerald-500" /> : <Loader2 className="h-3.5 w-3.5 animate-spin" />}{saved ? 'Saved' : 'Saving…'}</span>
              <button className="flex items-center gap-1.5" onClick={askAgreed}>
                <span className="font-semibold uppercase tracking-wide text-ink-400">{s.agreed ? 'Agreed' : 'Total'}</span>
                <AnimatedMoney value={s.grand} className="text-base font-extrabold text-ink-900 dark:text-white" />
              </button>
            </div>
          )}
        </header>

        <div className="mx-auto grid max-w-6xl gap-6 px-3 pt-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:px-6">
          <main key={tab} className="min-w-0 animate-fade-up">
            {tab === 'inputs' && <InputsTab {...props} />}
            {tab === 'materials' && <MaterialsTab {...props} />}
            {tab === 'labor' && <LaborTab {...props} />}
            {tab === 'tracking' && <TrackingTab {...props} />}
            {tab === 'summary' && <SummaryTab {...props} onPrint={print} />}
          </main>
          {wide && <TotalsPanel {...props} saved={saved} />}
        </div>

        {!wide && (
          <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-ink-100 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl dark:border-ink-800 dark:bg-ink-950/90" role="tablist" aria-label="Project sections">
            <div className="mx-auto grid max-w-xl grid-cols-5">
              {TABS.map(({ k, label, icon: Icon }) => {
                const on = tab === k;
                return (
                  <Link key={k} to={`/project/${id}/${k}`} role="tab" aria-selected={on} replace
                    className={`relative flex min-h-[60px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${on ? 'text-brand-600 dark:text-brand-400' : 'text-ink-400'}`}>
                    <span className={`grid h-8 w-14 place-items-center rounded-full transition-all duration-300 ${on ? 'bg-brand-100 dark:bg-brand-500/15' : ''}`}>
                      <Icon className={`h-5 w-5 transition-transform duration-300 ${on ? 'scale-110' : ''}`} />
                    </span>
                    {label}
                  </Link>
                );
              })}
            </div>
          </nav>
        )}
      </div>
      <PrintView project={project} est={est} mode={printMode} />
      {agreeOpen !== null && (
        <AgreedPriceModal est={est} reason={agreeOpen || undefined}
          current={{ labor: s.agreed ? Math.round(s.laborFinal) : null, materials: s.agreed && s.materialsIncluded ? Math.round(s.materialsFinal) : null }}
          onSave={(v) => update((p) => { p.business.agreedLabor = v?.labor ?? null; p.business.agreedMaterials = v?.materials ?? null; p.business.agreedTotal = null; })}
          onClose={() => setAgreeOpen(null)} />
      )}
    </div>
  );
}

function StatusSelect({ value, onChange }: { value: Status; onChange: (s: Status) => void }) {
  return (
    <label className="relative flex shrink-0 items-center">
      <i className={`pointer-events-none absolute left-3 h-2 w-2 rounded-full ${statusDot[value]}`} />
      <select className="min-h-[36px] cursor-pointer appearance-none rounded-full border border-ink-200 bg-white py-1 pl-7 pr-7 text-xs font-bold text-ink-700 outline-none transition hover:border-ink-300 focus:ring-2 focus:ring-brand-500/40 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-200"
        value={value} aria-label="Status" onChange={(e) => onChange(e.target.value as Status)}>
        {STATUSES.map((s) => <option key={s}>{s}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-ink-400" />
    </label>
  );
}

function DesktopTabs({ id, tab }: { id: string; tab: string }) {
  const refs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [ind, setInd] = useState({ left: 0, width: 0 });
  useLayoutEffect(() => {
    const el = refs.current[tab];
    if (el) setInd({ left: el.offsetLeft, width: el.offsetWidth });
  }, [tab]);
  return (
    <nav className="relative mx-auto flex max-w-6xl gap-1 px-6" role="tablist" aria-label="Project sections">
      {TABS.map(({ k, label, icon: Icon }) => (
        <Link key={k} ref={(el) => { refs.current[k] = el; }} to={`/project/${id}/${k}`} role="tab" aria-selected={tab === k} replace
          className={`flex min-h-touch items-center gap-2 rounded-t-lg px-4 text-sm font-semibold transition-colors ${tab === k ? 'text-ink-900 dark:text-white' : 'text-ink-400 hover:text-ink-700 dark:hover:text-ink-200'}`}>
          <Icon className={`h-4 w-4 ${tab === k ? 'text-brand-500' : ''}`} />{label}
        </Link>
      ))}
      <span aria-hidden className="absolute bottom-0 h-[3px] rounded-full bg-gradient-to-r from-brand-500 to-amber-400 transition-all duration-300 ease-out" style={{ left: ind.left, width: ind.width }} />
    </nav>
  );
}

function TotalsPanel({ est, project, askAgreed, saved }: { est: Estimate; project: Project; askAgreed: () => void; saved: boolean }) {
  const s = est.summary;
  const c = s.client;
  const slices: Slice[] = [
    { label: 'Labor', value: c.labor, color: '#0ea5e9' },
    { label: 'Materials', value: c.materials, color: '#f97316' },
    { label: 'Change orders', value: c.changeOrders, color: '#f59e0b' },
  ].filter((x) => x.value > 0.5);
  const paid = project.payments.reduce((a, p) => a + p.amount, 0);
  return (
    <aside className="no-print">
      <div className="sticky top-[132px] space-y-4">
        <div className="card animate-fade-in overflow-hidden p-0">
          <div className="bg-gradient-to-br from-ink-900 to-ink-800 p-5 text-white">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-ink-300">
              <span>{s.agreed ? 'Final agreed price' : 'Quoted price'}</span>
              <span className="flex items-center gap-1 normal-case tracking-normal">{saved ? <><CloudCheck className="h-3.5 w-3.5 text-emerald-400" />Saved</> : <><Loader2 className="h-3.5 w-3.5 animate-spin" />Saving</>}</span>
            </div>
            <AnimatedMoney value={s.grand} className="mt-1 block text-4xl font-extrabold tracking-tight" />
            {s.agreed && s.discount > 0.5 && <div className="mt-1 text-sm text-ink-300"><span className="line-through">{money0(s.quoted)}</span> · −{money0(s.discount)} ({s.discountPct.toFixed(1)}%)</div>}
            <button className="btn mt-4 w-full border-white/15 bg-white/10 text-white hover:bg-white/20" onClick={askAgreed}>
              <Handshake className="h-4 w-4" />{s.agreed ? 'Change agreed price' : 'Set final agreed price'}
            </button>
          </div>
          <div className="p-5">
            <div className="flex justify-center">
              <Donut data={slices}>
                {s.costPerSqft > 0 ? <>
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-ink-400">per sq ft</div>
                  <div className="text-xl font-extrabold">${s.costPerSqft.toFixed(0)}</div>
                </> : <>
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-ink-400">labor hrs</div>
                  <div className="text-xl font-extrabold">{est.labor.totalHours.toFixed(1)}</div>
                </>}
              </Donut>
            </div>
            <ul className="mt-4 space-y-1.5 text-sm">
              {slices.map((x) => (
                <li key={x.label} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-ink-600 dark:text-ink-300"><i className="h-2.5 w-2.5 rounded-full" style={{ background: x.color }} />{x.label}</span>
                  <span className="font-semibold tabular-nums">{money0(x.value)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="card grid grid-cols-2 gap-3 text-sm">
          <div><div className="label mb-0">Your profit</div><div className={`text-lg font-bold ${s.netProfit < 0 ? 'text-red-600' : 'text-emerald-600'}`}>{money0(s.netProfit)}</div></div>
          <div><div className="label mb-0">Collected</div><div className="text-lg font-bold">{money0(paid)}</div></div>
          <div className="col-span-2 flex items-center gap-1.5 text-xs text-ink-500"><ClipboardList className="h-3.5 w-3.5" />{s.materialsIncluded ? `Materials cost ${money0(est.totals.grandBuy)}` : `Client buys ~${money0(s.clientMaterials)} materials`} · Labor cost {money0(est.labor.total)}</div>
        </div>
      </div>
    </aside>
  );
}
