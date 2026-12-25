import { useMemo, useState } from 'react';
import { BadgeDollarSign, CalendarDays, ChevronDown, Clock, HardHat, ListChecks, Plus, RotateCcw, Save, SlidersHorizontal, Trash2, Users } from 'lucide-react';
import { ROLE_LABELS, type CustomTask, type RoleId } from '../engine';
import { useApp } from '../state';
import { Accordion, AnimatedMoney, Card, NumField, Segmented, Select, TextField, Toggle, money0, num, useToast } from '../ui/ui';
import RatesEditor, { type RoleUsage } from './RatesEditor';
import type { TabProps } from './types';

const CAT_COLOR: Record<string, string> = { prep: 'bg-sky-500', framing: 'bg-amber-500', drywall: 'bg-ink-500', paint: 'bg-pink-500', other: 'bg-brand-500' };

export default function LaborTab({ project, update, est }: TabProps) {
  const { laborSettings, setLaborSettings } = useApp();
  const toast = useToast();
  const lab = est.labor;
  const L = project.labor;
  const b = project.business;
  const [open, setOpen] = useState<string | null>(null);
  const setTask = (id: string, patch: Record<string, unknown> | null) =>
    update((p) => {
      if (patch === null) Reflect.deleteProperty(p.labor.taskOverrides, id);
      else p.labor.taskOverrides[id] = { ...p.labor.taskOverrides[id], ...patch };
    });
  const setCustom = (id: string, patch: Partial<CustomTask> | null) =>
    update((p) => {
      const list = (p.labor.customTasks ??= []);
      const k = list.findIndex((t) => t.id === id);
      if (k < 0) return;
      if (patch === null) list.splice(k, 1);
      else Object.assign(list[k], patch);
    });
  const addCustom = () => {
    const id = `custom:${crypto.randomUUID()}`;
    update((p) => { (p.labor.customTasks ??= []).push({ id, name: '', hours: 1, role: 'handyman', flat: null }); });
    setOpen(id);
  };
  const cats = [...new Set(lab.rows.map((r) => (r.category in CAT_COLOR ? r.category : 'other')))];
  const totalH = lab.rows.reduce((a, r) => a + r.hours, 0) || 1;
  const roles = Object.keys(ROLE_LABELS) as RoleId[];
  const rates = useMemo(() => Object.fromEntries(roles.map((r) => [r, L.rates?.[r] ?? laborSettings.rates[r] ?? 0])), [L.rates, laborSettings.rates]); // eslint-disable-line react-hooks/exhaustive-deps
  const custom = roles.some((r) => L.rates?.[r] !== undefined && L.rates[r] !== laborSettings.rates[r]);
  const usage = useMemo(() => {
    const u: Record<string, RoleUsage> = {};
    for (const r of lab.rows) {
      if (r.flat != null) continue;
      const x = (u[r.role] ??= { hours: 0, cost: 0, sub: true });
      x.hours += r.hours; x.cost += r.cost; x.sub = x.sub && r.sub;
    }
    return u;
  }, [lab.rows]);

  const setRate = (r: RoleId, v: number) => update((p) => { p.labor.rates = { ...(p.labor.rates ?? {}), [r]: v }; });
  const bumpAll = (d: number) => update((p) => { p.labor.rates = Object.fromEntries(roles.map((r) => [r, Math.max(0, (rates[r] ?? 0) + d)])); });
  const saveDefaults = async () => { await setLaborSettings({ ...laborSettings, rates: { ...laborSettings.rates, ...rates } }); toast('Saved as your default rates for new jobs'); };
  const resetRates = () => update((p) => { delete p.labor.rates; });

  return (
    <div className="stagger space-y-4">
      {/* hero */}
      <section className="card overflow-hidden p-0">
        <div className="grid gap-4 bg-gradient-to-br from-sky-50 to-white p-5 dark:from-sky-500/10 dark:to-transparent sm:grid-cols-[1fr_auto] sm:items-end">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300"><HardHat className="h-4 w-4" />Labor + subs</div>
            <AnimatedMoney value={lab.total} className="mt-1 block text-3xl font-extrabold tracking-tight" />
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-600 dark:text-ink-300">
              <span className="flex items-center gap-1"><Clock className="h-4 w-4 text-ink-400" />{num(lab.totalHours, 0)} h</span>
              <span className="flex items-center gap-1"><CalendarDays className="h-4 w-4 text-ink-400" />{num(lab.weeks, 1)} weeks</span>
              <span className="flex items-center gap-1"><Users className="h-4 w-4 text-ink-400" />crew of {L.crew}</span>
            </div>
          </div>
          <div>
            <span className="label">How fast is this job?</span>
            <Segmented value={L.scenario} onChange={(s) => update((p) => { p.labor.scenario = s; })}
              options={(['low', 'typical', 'high'] as const).map((s) => ({ value: s, label: { low: 'Easy', typical: 'Typical', high: 'Tricky' }[s] }))} />
          </div>
        </div>
      </section>

      <Card title="Your hourly rates" subtitle="Tap − / + or type. Changes only this job unless you save them as defaults." icon={BadgeDollarSign}
        right={custom ? <button className="btn btn-ghost btn-sm" onClick={resetRates}><RotateCcw className="h-3.5 w-3.5" />Use defaults</button> : undefined}>
        <RatesEditor rates={rates} base={laborSettings.rates} onChange={setRate} usage={usage} />
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-ink-100 pt-4 dark:border-ink-800">
          <span className="text-xs font-semibold text-ink-500">Adjust all:</span>
          {[-5, 5, 10].map((d) => <button key={d} className="chip" onClick={() => bumpAll(d)}>{d > 0 ? '+' : '−'}${Math.abs(d)}/h</button>)}
          <button className="btn btn-sm ml-auto" onClick={saveDefaults} disabled={!custom}><Save className="h-3.5 w-3.5" />Save as my defaults</button>
        </div>
      </Card>

      <Card title="Final approved labor cost" subtitle="Optional: a fixed labor price you agreed on" icon={ListChecks} tone="green">
        <NumField prefix="$" allowNull placeholder={String(Math.round(lab.total))} value={b.approvedLabor} onChange={(v) => update((p) => { p.business.approvedLabor = v == null || v <= 0 ? null : v; })}
          hint={`Estimated labor + subs: ${money0(lab.total)}. When set, it replaces the estimate in the totals.`} />
      </Card>

      <Card title="Tasks" subtitle="Tap a task to change hours, trade, or set a flat price" icon={ListChecks} tone="ink"
        right={<button className="btn btn-sm" onClick={addCustom}><Plus className="h-3.5 w-3.5" />Add task</button>}>
        {lab.rows.length === 0 && <p className="py-4 text-center text-sm text-ink-500">No tasks yet. Enter work items on the Inputs tab or add your own task.</p>}
        <ul className="-mx-1 divide-y divide-ink-100 dark:divide-ink-800">
          {lab.rows.map((r) => {
            const o = L.taskOverrides[r.id] ?? {};
            const isOpen = open === r.id;
            const edited = Object.keys(o).length > 0;
            return (
              <li key={r.id}>
                <button className="flex min-h-touch w-full items-center gap-3 rounded-xl px-1 py-2.5 text-left transition hover:bg-ink-50 dark:hover:bg-ink-800/50" onClick={() => setOpen(isOpen ? null : r.id)} aria-expanded={isOpen}>
                  <i className={`h-8 w-1 shrink-0 rounded-full ${CAT_COLOR[r.category] ?? CAT_COLOR.other}`} />
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="flex items-center gap-1.5 font-semibold">{r.name}
                      {r.sub && <span className="pill bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300">sub</span>}
                      {r.custom && <span className="pill bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">custom</span>}
                      {edited && <span className="h-1.5 w-1.5 rounded-full bg-brand-500" title="Edited" />}
                    </span>
                    <span className="block truncate text-xs text-ink-500 dark:text-ink-400">{r.driver}</span>
                  </span>
                  <span className="shrink-0 text-right text-sm">
                    <b className="tabular-nums">{money0(r.cost)}</b>
                    <span className="block text-xs text-ink-500">{r.flat != null ? 'flat price' : `${num(r.hours, 1)} h × $${r.rate}`}</span>
                  </span>
                  <ChevronDown className={`h-4 w-4 shrink-0 text-ink-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && r.custom && (() => {
                  const t = L.customTasks?.find((x) => x.id === r.id);
                  if (!t) return null;
                  return (
                    <div className="mb-3 grid animate-slide-down grid-cols-2 gap-3 rounded-2xl bg-ink-50 p-3 dark:bg-ink-800/50">
                      <TextField className="col-span-2" label="Task name" value={t.name} placeholder="e.g. Hang TV mount" onChange={(v) => setCustom(t.id, { name: v })} />
                      <NumField label="Hours" value={t.hours} step={0.5} onChange={(v) => setCustom(t.id, { hours: v })} />
                      <Select label="Trade" value={t.role} onChange={(v) => setCustom(t.id, { role: v })} options={roles.map((k) => ({ value: k as string, label: ROLE_LABELS[k] }))} />
                      <NumField className="col-span-2" label="Flat price (optional)" allowNull prefix="$" value={t.flat ?? null} onChange={(v) => setCustom(t.id, { flat: v == null || v <= 0 ? null : v })} hint="Replaces hours × rate" />
                      <button className="btn btn-sm col-span-2 text-red-600" onClick={() => { setCustom(t.id, null); setOpen(null); }}><Trash2 className="h-3.5 w-3.5" />Remove task</button>
                    </div>
                  );
                })()}
                {isOpen && !r.custom && (
                  <div className="mb-3 grid animate-slide-down grid-cols-2 gap-3 rounded-2xl bg-ink-50 p-3 dark:bg-ink-800/50">
                    <NumField label={`Hours (auto ${num(r.baseHours, 1)})`} value={o.hours ?? r.baseHours} onChange={(v) => setTask(r.id, { hours: v })} />
                    <Select label="Trade" value={r.role} onChange={(v) => setTask(r.id, { role: v })} options={roles.map((k) => ({ value: k as string, label: ROLE_LABELS[k] }))} />
                    <NumField className="col-span-2 sm:col-span-1" label="Flat price (optional)" allowNull prefix="$" value={o.flat ?? null} onChange={(v) => setTask(r.id, { flat: v ?? undefined })} hint="Replaces hours × rate" />
                    <div className="col-span-2 sm:col-span-1">
                      <Toggle label="Subcontracted" checked={r.sub} onChange={(x) => setTask(r.id, { sub: x })} />
                      <Toggle label="Include task" checked={o.enabled !== false} onChange={(x) => setTask(r.id, { enabled: x })} />
                    </div>
                    <button className="btn btn-sm col-span-2" onClick={() => setTask(r.id, null)}><RotateCcw className="h-3.5 w-3.5" />Reset task</button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <div className="mt-3 space-y-1.5 rounded-2xl bg-ink-50 p-3 text-sm dark:bg-ink-800/50">
          <Row k="Your crew's labor" v={money0(lab.labor)} />
          <Row k="Subcontractors" v={money0(lab.subs)} />
          <Row k="Labor + subs" v={money0(lab.total)} bold />
        </div>
      </Card>

      <Card title="Timeline" subtitle={`About ${num(lab.weeks, 1)} weeks (${num(lab.days, 1)} working days), excluding sub time`} icon={CalendarDays} tone="sky">
        <div className="flex h-4 w-full overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800" role="img" aria-label="Hours by task category">
          {lab.rows.map((r) => <div key={r.id} className={`${CAT_COLOR[r.category] ?? CAT_COLOR.other} transition-all duration-500 first:rounded-l-full last:rounded-r-full`} style={{ width: `${(r.hours / totalH) * 100}%` }} title={`${r.name}: ${num(r.hours, 1)} h`} />)}
        </div>
        <div className="mt-2 flex flex-wrap gap-3 text-xs text-ink-500">
          {cats.map((k) => <span key={k} className="flex items-center gap-1 capitalize"><i className={`h-2 w-2 rounded-full ${CAT_COLOR[k]}`} />{k}</span>)}
        </div>
      </Card>

      <Accordion title="Fine-tune crew & helpers" icon={SlidersHorizontal}>
        <label className="block">
          <span className="label">Helper / owner assist: {L.assistPct}%</span>
          <input type="range" className="h-8 w-full accent-brand-500" min={0} max={100} step={5} value={L.assistPct} onChange={(e) => update((p) => { p.labor.assistPct = Number(e.target.value); })} />
          <span className="text-xs text-ink-500">Cuts prep, framing, drywall and painting hours when someone helps.</span>
        </label>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <NumField label="Crew size" value={L.crew} onChange={(v) => update((p) => { p.labor.crew = Math.max(1, Math.round(v)); })} />
          <NumField label="Hours per day" value={L.hoursPerDay} onChange={(v) => update((p) => { p.labor.hoursPerDay = v; })} />
        </div>
      </Accordion>
    </div>
  );
}

const Row = ({ k, v, bold }: { k: string; v: string; bold?: boolean }) => (
  <div className={`flex justify-between ${bold ? 'border-t border-ink-200 pt-1.5 font-bold dark:border-ink-700' : 'text-ink-600 dark:text-ink-300'}`}><span>{k}</span><span className="tabular-nums">{v}</span></div>
);
