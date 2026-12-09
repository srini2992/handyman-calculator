import { BadgeDollarSign, Gauge, RotateCcw, Users, Wrench } from 'lucide-react';
import { DEFAULT_RATES, LABOR_TASKS, ROLE_LABELS, type RoleId } from '../engine';
import { defaultLaborSettings } from '../engine';
import { useApp } from '../state';
import Page from '../ui/Page';
import { Accordion, Card, NumField, Select, Toggle, useToast } from '../ui/ui';
import RatesEditor from './RatesEditor';

export default function LaborSettingsScreen() {
  const { laborSettings: s, setLaborSettings } = useApp();
  const toast = useToast();
  const roles = Object.keys(DEFAULT_RATES) as RoleId[];
  const save = (fn: (x: typeof s) => void) => { const n = structuredClone(s); fn(n); void setLaborSettings(n); };

  return (
    <Page title="Labor rates" subtitle="Your defaults for every new job"
      right={<button className="btn btn-ghost btn-sm text-red-600" onClick={() => { if (window.confirm('Reset all labor settings to defaults?')) { void setLaborSettings(defaultLaborSettings()); toast('Labor settings reset'); } }}><RotateCcw className="h-3.5 w-3.5" />Reset</button>}>
      <Card title="Hourly rates" subtitle="What you charge per hour for each trade. Each job can still use its own rates." icon={BadgeDollarSign}>
        <RatesEditor rates={s.rates} onChange={(r, v) => save((x) => { x.rates[r] = v; })} />
      </Card>
      <Accordion title="Advanced: speed & helpers" icon={Gauge}>
        <span className="label">Scenario multipliers (Easy / Typical / Tricky)</span>
        <div className="grid grid-cols-3 gap-3">
          {(['low', 'typical', 'high'] as const).map((k) => <NumField key={k} label={{ low: 'Easy', typical: 'Typical', high: 'Tricky' }[k]} suffix="×" value={s.scenarios[k]} onChange={(v) => save((x) => { x.scenarios[k] = v; })} />)}
        </div>
        <span className="label mt-4 flex items-center gap-1.5"><Users className="h-3.5 w-3.5" />Helper / owner assist: hour reduction (0–1)</span>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {(['prep', 'framing', 'drywall', 'paint', 'other'] as const).map((k) => <NumField key={k} label={k} value={s.assist[k] ?? 0} onChange={(v) => save((x) => { x.assist[k] = Math.min(1, v); })} />)}
        </div>
      </Accordion>
      <Accordion title="Advanced: task productivity" icon={Wrench}>
        <div className="space-y-3">
          {LABOR_TASKS.map((t) => {
            const ts = s.tasks[t.id] ?? {};
            return (
              <Accordion key={t.id} title={t.name} right={<span className="hidden text-xs text-ink-500 sm:inline">{t.note}</span>}>
                <div className="grid grid-cols-2 gap-3">
                  {Object.entries(t.params).map(([k, def]) => (
                    <NumField key={k} label={k} value={ts.params?.[k] ?? def} hint={`default ${def}`}
                      onChange={(v) => save((x) => { x.tasks[t.id] = { ...x.tasks[t.id], params: { ...(x.tasks[t.id]?.params ?? {}), [k]: v } }; })} />
                  ))}
                  <Select label="Default trade" value={ts.role ?? t.role} onChange={(v) => save((x) => { x.tasks[t.id] = { ...x.tasks[t.id], role: v }; })} options={roles.map((r) => ({ value: r as string, label: ROLE_LABELS[r] }))} />
                  <Toggle label="Subcontracted by default" checked={ts.sub ?? t.sub ?? false} onChange={(b) => save((x) => { x.tasks[t.id] = { ...x.tasks[t.id], sub: b }; })} />
                </div>
              </Accordion>
            );
          })}
        </div>
      </Accordion>
    </Page>
  );
}
