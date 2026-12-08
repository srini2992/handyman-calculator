import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { STATUSES } from '../engine';
import { useProject } from '../state';
import { money0, statusColor } from '../ui/ui';
import InputsTab from './InputsTab';
import MaterialsTab from './MaterialsTab';
import LaborTab from './LaborTab';
import SummaryTab from './SummaryTab';
import TrackingTab from './TrackingTab';
import PrintView from './PrintView';
import type { ExportMode } from '../export/excel';

const TABS = [['inputs', 'Inputs'], ['materials', 'Materials'], ['labor', 'Labor'], ['summary', 'Summary'], ['tracking', 'Tracking']] as const;

export default function ProjectPage() {
  const { id = '', tab = 'inputs' } = useParams();
  const nav = useNavigate();
  const { project, update, est, saved } = useProject(id);
  const [printMode, setPrintMode] = useState<ExportMode>('internal');

  if (project === undefined) return <div className="p-6 text-center text-stone-500">Loading…</div>;
  if (project === null || !est) return <div className="p-6 text-center">Project not found. <Link className="underline" to="/">Back</Link></div>;
  const props = { project, update, est };
  const print = (mode: ExportMode) => { setPrintMode(mode); setTimeout(() => window.print(), 80); };

  return (
    <div className="mx-auto max-w-5xl pb-28">
      <div className="no-print">
        <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur dark:border-stone-800 dark:bg-stone-900/95">
          <div className="flex items-center gap-2 px-2 py-1.5">
            <button className="btn btn-sm" onClick={() => nav('/')} aria-label="Back to projects">←</button>
            <input className="min-w-0 flex-1 truncate bg-transparent text-base font-semibold outline-none" value={project.name} aria-label="Project name"
              onChange={(e) => update((p) => { p.name = e.target.value; })} />
            <select className={`pill ${statusColor[project.status]} min-h-[32px]`} value={project.status} aria-label="Status"
              onChange={(e) => update((p) => { p.status = e.target.value as typeof p.status; })}>
              {STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <nav className="flex" role="tablist">
            {TABS.map(([k, label]) => (
              <Link key={k} to={`/project/${id}/${k}`} role="tab" aria-selected={tab === k}
                className={`min-h-touch flex-1 border-b-2 px-1 py-3 text-center text-xs font-medium sm:text-sm ${tab === k ? 'border-brand-600 text-brand-700 dark:text-brand-500' : 'border-transparent text-stone-500'}`}>{label}</Link>
            ))}
          </nav>
        </header>
        <main className="p-3">
          {tab === 'inputs' && <InputsTab {...props} />}
          {tab === 'materials' && <MaterialsTab {...props} />}
          {tab === 'labor' && <LaborTab {...props} />}
          {tab === 'tracking' && <TrackingTab {...props} />}
          {tab === 'summary' && <SummaryTab {...props} onPrint={print} />}
        </main>
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_8px_rgba(0,0,0,.08)] dark:border-stone-800 dark:bg-stone-900" aria-live="polite">
          <div className="mx-auto grid max-w-5xl grid-cols-4 gap-1 px-3 py-2 text-center">
            <Stat label="Materials" v={money0(est.totals.grandBuy)} />
            <Stat label="Labor + subs" v={money0(est.labor.total)} />
            <Stat label="$/sq ft" v={`$${est.summary.costPerSqft.toFixed(0)}`} />
            <Stat label={saved ? 'TOTAL' : 'TOTAL · saving…'} v={money0(est.summary.grand)} strong />
          </div>
        </div>
      </div>
      <PrintView project={project} est={est} mode={printMode} />
    </div>
  );
}

function Stat({ label, v, strong }: { label: string; v: string; strong?: boolean }) {
  return <div><div className="text-[10px] uppercase tracking-wide text-stone-500">{label}</div><div className={strong ? 'text-base font-bold text-brand-700 dark:text-brand-500' : 'text-sm font-semibold'}>{v}</div></div>;
}
