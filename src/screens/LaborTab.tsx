import { useState } from 'react';
import { ROLE_LABELS, type RoleId } from '../engine';
import { useApp } from '../state';
import { Accordion, Card, NumField, Select, Toggle, money, money0, num } from '../ui/ui';
import type { TabProps } from './types';

const CAT_COLOR: Record<string, string> = { prep: 'bg-sky-500', framing: 'bg-amber-500', drywall: 'bg-stone-500', paint: 'bg-pink-500', other: 'bg-brand-600' };

export default function LaborTab({ project, update, est }: TabProps) {
  const { laborSettings } = useApp();
  const lab = est.labor;
  const L = project.labor;
  const b = project.business;
  const [open, setOpen] = useState<string | null>(null);
  const setTask = (id: string, patch: Record<string, unknown> | null) =>
    update((p) => {
      if (patch === null) Reflect.deleteProperty(p.labor.taskOverrides, id);
      else p.labor.taskOverrides[id] = { ...p.labor.taskOverrides[id], ...patch };
    });
  const totalH = lab.rows.reduce((a, r) => a + r.hours, 0) || 1;
  const roles = Object.keys(ROLE_LABELS) as RoleId[];
  const sch = est.summary.scheduleTotalPct;

  return (
    <div className="space-y-3">
      <Card title="Scenario & crew">
        <div className="grid grid-cols-3 gap-2">
          {(['low', 'typical', 'high'] as const).map((s) => (
            <button key={s} className={`btn ${L.scenario === s ? 'btn-primary' : ''}`} onClick={() => update((p) => { p.labor.scenario = s; })}>
              {s[0].toUpperCase() + s.slice(1)} ×{laborSettings.scenarios[s]}
            </button>
          ))}
        </div>
        <label className="mt-3 block">
          <span className="label">Helper / owner assists: {L.assistPct}% of default hour reductions (prep 40%, framing 30%, drywall 25%, paint 35%)</span>
          <input type="range" className="h-8 w-full accent-brand-600" min={0} max={100} step={5} value={L.assistPct} onChange={(e) => update((p) => { p.labor.assistPct = Number(e.target.value); })} />
        </label>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <NumField label="Crew size" value={L.crew} onChange={(v) => update((p) => { p.labor.crew = Math.max(1, Math.round(v)); })} />
          <NumField label="Hours per day" value={L.hoursPerDay} onChange={(v) => update((p) => { p.labor.hoursPerDay = v; })} />
        </div>
      </Card>

      <Card title="Tasks">
        <ul className="divide-y divide-stone-100 dark:divide-stone-800">
          {lab.rows.map((r) => {
            const o = L.taskOverrides[r.id] ?? {};
            return (
              <li key={r.id} className="py-1">
                <button className="flex min-h-touch w-full items-center justify-between gap-2 text-left" onClick={() => setOpen(open === r.id ? null : r.id)} aria-expanded={open === r.id}>
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="font-medium">{r.name}</span>
                    {r.sub && <span className="pill ml-1 bg-violet-100 text-violet-800">sub</span>}
                    <span className="block truncate text-xs text-stone-500">{r.driver}</span>
                  </span>
                  <span className="shrink-0 text-right text-sm">
                    <b>{money0(r.cost)}</b>
                    <span className="block text-xs text-stone-500">{num(r.hours, 1)} h {r.flat != null ? '· flat' : `× $${r.rate}`}</span>
                  </span>
                </button>
                {open === r.id && (
                  <div className="mb-2 grid grid-cols-2 gap-3 rounded-lg bg-stone-50 p-2 dark:bg-stone-800/50">
                    <NumField label={`Base hours (auto ${num(r.baseHours, 1)})`} value={o.hours ?? r.baseHours} onChange={(v) => setTask(r.id, { hours: v })} />
                    <Select label="Role" value={r.role} onChange={(v) => setTask(r.id, { role: v })} options={roles.map((k) => ({ value: k as string, label: ROLE_LABELS[k] }))} />
                    <NumField label="Flat price (subcontract)" allowNull suffix="$" value={o.flat ?? null} onChange={(v) => setTask(r.id, { flat: v ?? undefined })} hint="Overrides hours × rate" />
                    <div>
                      <Toggle label="Subcontracted" checked={r.sub} onChange={(x) => setTask(r.id, { sub: x })} />
                      <Toggle label="Include task" checked={o.enabled !== false} onChange={(x) => setTask(r.id, { enabled: x })} />
                    </div>
                    <button className="btn btn-sm col-span-2" onClick={() => setTask(r.id, null)}>Reset task</button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <div className="mt-2 space-y-1 border-t pt-2 text-sm">
          <Row k={`Total hours (${L.scenario})`} v={`${num(lab.totalHours, 1)} h`} />
          <Row k="Labor (self-performed)" v={money(lab.labor)} />
          <Row k="Subcontractors" v={money(lab.subs)} />
          <Row k="Labor + subs subtotal" v={money(lab.total)} bold />
        </div>
      </Card>

      <Card title="Final approved labor cost">
        <NumField label="Final approved labor cost (agreed with client)" allowNull suffix="$" value={b.approvedLabor} onChange={(v) => update((p) => { p.business.approvedLabor = v == null || v <= 0 ? null : v; })}
          hint={`Estimated labor + subs: ${money0(lab.total)}. When set, it replaces the estimate in the totals, client share and tracking.`} />
      </Card>

      <Card title="Duration">
        <p className="text-sm">
          Estimated <b>{num(lab.weeks, 1)} weeks</b> ({num(lab.days, 1)} working days) for a crew of {L.crew} at {L.hoursPerDay} h/day (excludes subcontractor time).
        </p>
        <div className="mt-2 flex h-5 w-full overflow-hidden rounded bg-stone-200 dark:bg-stone-800" role="img" aria-label="Timeline by task category">
          {lab.rows.map((r) => <div key={r.id} className={CAT_COLOR[r.category]} style={{ width: `${(r.hours / totalH) * 100}%` }} title={`${r.name}: ${num(r.hours, 1)} h`} />)}
        </div>
        <div className="mt-1 flex flex-wrap gap-2 text-xs text-stone-500">
          {Object.entries(CAT_COLOR).map(([k, c]) => <span key={k} className="flex items-center gap-1"><i className={`inline-block h-2 w-2 rounded-full ${c}`} />{k}</span>)}
        </div>
      </Card>

      <Accordion title="Business inputs & payment schedule" defaultOpen>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <NumField label="Markup on materials" suffix="%" value={b.markupMaterials} onChange={(v) => update((p) => { p.business.markupMaterials = v; })} />
          <NumField label="Overhead" suffix="%" value={b.overhead} onChange={(v) => update((p) => { p.business.overhead = v; })} />
          <NumField label="Profit" suffix="%" value={b.profit} onChange={(v) => update((p) => { p.business.profit = v; })} />
          <NumField label="Contingency" suffix="%" value={b.contingency} onChange={(v) => update((p) => { p.business.contingency = v; })} />
          <NumField label="Minimum job charge" suffix="$" value={b.minCharge} onChange={(v) => update((p) => { p.business.minCharge = v; })} />
          <NumField label="Deposit" suffix="%" value={b.depositPct} onChange={(v) => update((p) => { p.business.depositPct = v; })} />
        </div>
        <h4 className="mb-1 mt-3 text-sm font-semibold">Progress payments after the deposit</h4>
        {b.schedule.map((s, k) => (
          <div key={k} className="mb-2 flex items-end gap-2">
            <label className="flex-1"><span className="label">Milestone</span><input className="input" value={s.label} onChange={(e) => update((p) => { p.business.schedule[k].label = e.target.value; })} /></label>
            <NumField className="w-24" label="%" value={s.pct} onChange={(v) => update((p) => { p.business.schedule[k].pct = v; })} />
            <button className="btn" aria-label="Remove milestone" onClick={() => update((p) => { p.business.schedule.splice(k, 1); })}>✕</button>
          </div>
        ))}
        <button className="btn btn-sm" onClick={() => update((p) => { p.business.schedule.push({ label: 'Milestone', pct: 0 }); })}>+ Milestone</button>
        <p className={`mt-1 text-xs ${Math.round(sch) === 100 ? 'text-stone-500' : 'text-red-600'}`}>
          Schedule totals {sch}% {Math.round(sch) === 100 ? '' : '(should be 100%)'}
        </p>
      </Accordion>
    </div>
  );
}

const Row = ({ k, v, bold }: { k: string; v: string; bold?: boolean }) => (
  <div className={`flex justify-between ${bold ? 'font-bold' : ''}`}><span>{k}</span><span>{v}</span></div>
);
