import { useMemo, useState } from 'react';
import { Banner, Card, NumField, Select, TextField, money, money0, num } from '../ui/ui';
import type { TabProps } from './types';

const today = () => new Date().toISOString().slice(0, 10);

/** Hours + payments tracking for won / in-progress jobs. Job sections = the labor tasks of the estimate. */
export default function TrackingTab({ project, update, est }: TabProps) {
  const s = est.summary;
  const rows = est.labor.rows;
  const [log, setLog] = useState({ date: today(), task: rows[0]?.id ?? '', hours: 0, note: '' });
  const [pay, setPay] = useState({ date: today(), amount: 0, method: 'Check', note: '' });

  const logged = useMemo(() => {
    const m = new Map<string, number>();
    project.timeLogs.forEach((t) => m.set(t.task, (m.get(t.task) ?? 0) + t.hours));
    return m;
  }, [project.timeLogs]);
  const totalLogged = project.timeLogs.reduce((a, t) => a + t.hours, 0);
  const paid = project.payments.reduce((a, p) => a + p.amount, 0);
  const remaining = s.grand - paid;
  const handymanRate = 0; // earnings shown from payments, not hours x rate
  void handymanRate;
  const estHours = rows.filter((r) => !r.sub).reduce((a, r) => a + r.hours, 0);
  const active = project.status === 'Won' || project.status === 'In progress' || project.status === 'Done';
  const taskName = (id: string) => rows.find((r) => r.id === id)?.name ?? id;

  let cum = 0;
  const milestones = s.schedule.map((m) => { cum += m.amount; return { ...m, due: cum, done: paid + 0.005 >= cum }; });

  return (
    <div className="space-y-3">
      {!active && (
        <Banner kind="info">
          Tracking is meant for won jobs. <button className="btn btn-sm ml-2" onClick={() => update((p) => { p.status = 'Won'; })}>Mark as Won</button>
        </Banner>
      )}

      <Card title="Payments overview">
        <div className="grid grid-cols-3 gap-2 text-center">
          <Big label="Contract total" v={money0(s.grand)} />
          <Big label="Client paid" v={money0(paid)} good />
          <Big label="Remaining" v={money0(Math.max(0, remaining))} warn={remaining > 0.5} />
        </div>
        <div className="mt-2 h-3 overflow-hidden rounded bg-stone-200 dark:bg-stone-800" role="img" aria-label="Paid percentage">
          <div className="h-full bg-green-600" style={{ width: `${Math.min(100, s.grand > 0 ? (paid / s.grand) * 100 : 0)}%` }} />
        </div>
        {remaining < -0.5 && <p className="mt-1 text-xs text-amber-700">Client has paid {money(-remaining)} more than the contract total.</p>}
        <h4 className="mb-1 mt-3 text-xs font-semibold uppercase text-stone-500">Milestones</h4>
        <ul className="text-sm">
          {milestones.map((m, k) => (
            <li key={k} className="flex justify-between border-b border-stone-100 py-1 dark:border-stone-800">
              <span>{m.done ? '✅' : '⬜'} {m.label} ({m.pct}%)</span><span>{money0(m.amount)} <span className="text-xs text-stone-500">(cum. {money0(m.due)})</span></span>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Record a payment received">
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Date" type="date" value={pay.date} onChange={(v) => setPay({ ...pay, date: v })} />
          <NumField label="Amount" suffix="$" value={pay.amount} onChange={(v) => setPay({ ...pay, amount: v })} />
          <Select label="Method" value={pay.method} onChange={(v) => setPay({ ...pay, method: v })} options={['Check', 'Cash', 'Zelle', 'Card', 'Bank transfer', 'Other'].map((m) => ({ value: m, label: m }))} />
          <TextField label="Note" value={pay.note} onChange={(v) => setPay({ ...pay, note: v })} placeholder="e.g. deposit" />
        </div>
        <button className="btn btn-primary mt-2 w-full" disabled={pay.amount <= 0} onClick={() => { update((p) => { p.payments.push({ id: crypto.randomUUID(), ...pay }); }); setPay({ ...pay, amount: 0, note: '' }); }}>Add payment</button>
        <ul className="mt-2 text-sm">
          {[...project.payments].sort((a, b) => b.date.localeCompare(a.date)).map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-2 border-b border-stone-100 py-1 dark:border-stone-800">
              <span>{p.date} · {p.method}{p.note && ` · ${p.note}`}</span>
              <span className="flex items-center gap-2"><b>{money(p.amount)}</b><button className="btn btn-sm min-h-[32px]" aria-label="Remove payment" onClick={() => update((pr) => { pr.payments = pr.payments.filter((x) => x.id !== p.id); })}>✕</button></span>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Hours by job section">
        <div className="grid grid-cols-3 gap-2 text-center">
          <Big label="Hours logged" v={num(totalLogged, 1)} />
          <Big label="Estimated (self)" v={num(estHours, 1)} />
          <Big label="Hours left" v={num(Math.max(0, estHours - totalLogged), 1)} />
        </div>
        <ul className="mt-3 space-y-2">
          {rows.filter((r) => !r.sub).map((r) => {
            const l = logged.get(r.id) ?? 0;
            const pct = r.hours > 0 ? Math.min(100, (l / r.hours) * 100) : 0;
            return (
              <li key={r.id}>
                <div className="flex justify-between text-sm"><span>{r.name}</span><span className={l > r.hours ? 'font-semibold text-red-600' : ''}>{num(l, 1)} / {num(r.hours, 1)} h</span></div>
                <div className="h-2 overflow-hidden rounded bg-stone-200 dark:bg-stone-800"><div className={`h-full ${l > r.hours ? 'bg-red-500' : 'bg-brand-600'}`} style={{ width: `${pct}%` }} /></div>
              </li>
            );
          })}
        </ul>
        {est.labor.rows.some((r) => r.sub) && <p className="mt-2 text-xs text-stone-500">Subcontracted sections (electrical, plumbing, HVAC) are not hour-tracked here.</p>}
      </Card>

      <Card title="Log hours">
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Date" type="date" value={log.date} onChange={(v) => setLog({ ...log, date: v })} />
          <NumField label="Hours" value={log.hours} onChange={(v) => setLog({ ...log, hours: v })} />
          <Select className="col-span-2" label="Job section" value={log.task} onChange={(v) => setLog({ ...log, task: v })} options={rows.map((r) => ({ value: r.id, label: r.name }))} />
          <TextField className="col-span-2" label="Note" value={log.note} onChange={(v) => setLog({ ...log, note: v })} />
        </div>
        <button className="btn btn-primary mt-2 w-full" disabled={log.hours <= 0 || !log.task} onClick={() => { update((p) => { p.timeLogs.push({ id: crypto.randomUUID(), ...log }); }); setLog({ ...log, hours: 0, note: '' }); }}>Add hours</button>
        <ul className="mt-2 text-sm">
          {[...project.timeLogs].sort((a, b) => b.date.localeCompare(a.date)).map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-2 border-b border-stone-100 py-1 dark:border-stone-800">
              <span className="min-w-0">{t.date} · {taskName(t.task)}{t.note && <span className="block truncate text-xs text-stone-500">{t.note}</span>}</span>
              <span className="flex shrink-0 items-center gap-2"><b>{num(t.hours, 2)} h</b><button className="btn btn-sm min-h-[32px]" aria-label="Remove entry" onClick={() => update((pr) => { pr.timeLogs = pr.timeLogs.filter((x) => x.id !== t.id); })}>✕</button></span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function Big({ label, v, good, warn }: { label: string; v: string; good?: boolean; warn?: boolean }) {
  return <div><div className="text-[10px] uppercase tracking-wide text-stone-500">{label}</div><div className={`text-lg font-bold ${good ? 'text-green-700 dark:text-green-500' : warn ? 'text-brand-700 dark:text-brand-500' : ''}`}>{v}</div></div>;
}
