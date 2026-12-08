import { DEFAULT_RATES, LABOR_TASKS, ROLE_LABELS, type RoleId } from '../engine';
import { defaultLaborSettings } from '../engine';
import { useApp } from '../state';
import Page from '../ui/Page';
import { Accordion, Banner, Card, NumField, Select, Toggle } from '../ui/ui';

export default function LaborSettingsScreen() {
  const { laborSettings: s, setLaborSettings } = useApp();
  const roles = Object.keys(DEFAULT_RATES) as RoleId[];
  const save = (fn: (x: typeof s) => void) => { const n = structuredClone(s); fn(n); void setLaborSettings(n); };

  return (
    <Page title="Labor settings" right={<button className="btn btn-sm btn-danger" onClick={() => { if (window.confirm('Reset all labor settings to defaults?')) void setLaborSettings(defaultLaborSettings()); }}>Reset</button>}>
      <Banner kind="info">Defaults used by every project. Individual projects can still override hours, role or a flat price per task.</Banner>
      <Card title="Hourly rates">
        <div className="grid grid-cols-2 gap-3">
          {roles.map((r) => <NumField key={r} label={ROLE_LABELS[r]} suffix="$/h" value={s.rates[r] ?? 0} onChange={(v) => save((x) => { x.rates[r] = v; })} />)}
        </div>
      </Card>
      <Card title="Scenario multipliers">
        <div className="grid grid-cols-3 gap-3">
          {(['low', 'typical', 'high'] as const).map((k) => <NumField key={k} label={k} value={s.scenarios[k]} onChange={(v) => save((x) => { x.scenarios[k] = v; })} />)}
        </div>
      </Card>
      <Card title="Helper / owner assist: hour reduction by category (0–1)">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {(['prep', 'framing', 'drywall', 'paint', 'other'] as const).map((k) => <NumField key={k} label={k} value={s.assist[k] ?? 0} onChange={(v) => save((x) => { x.assist[k] = Math.min(1, v); })} />)}
        </div>
      </Card>
      <h2 className="text-sm font-semibold">Task productivity</h2>
      {LABOR_TASKS.map((t) => {
        const ts = s.tasks[t.id] ?? {};
        return (
          <Accordion key={t.id} title={t.name} right={<span className="text-xs text-stone-500">{t.note}</span>}>
            <div className="grid grid-cols-2 gap-3">
              {Object.entries(t.params).map(([k, def]) => (
                <NumField key={k} label={k} value={ts.params?.[k] ?? def} hint={`default ${def}`}
                  onChange={(v) => save((x) => { x.tasks[t.id] = { ...x.tasks[t.id], params: { ...(x.tasks[t.id]?.params ?? {}), [k]: v } }; })} />
              ))}
              <Select label="Default role" value={ts.role ?? t.role} onChange={(v) => save((x) => { x.tasks[t.id] = { ...x.tasks[t.id], role: v }; })} options={roles.map((r) => ({ value: r as string, label: ROLE_LABELS[r] }))} />
              <Toggle label="Subcontracted by default" checked={ts.sub ?? t.sub ?? false} onChange={(b) => save((x) => { x.tasks[t.id] = { ...x.tasks[t.id], sub: b }; })} />
            </div>
          </Accordion>
        );
      })}
    </Page>
  );
}
