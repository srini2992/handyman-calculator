import { useMemo, useState } from 'react';
import { CalendarPlus, Clock, HandCoins, Timer, Trash2, Trophy } from 'lucide-react';
import { buildSharePayments } from '../share/shareLink';
import { Banner, Bar, Card, NumField, Select, TextField, money0, num, useToast } from '../ui/ui';
import ClientLinkCard from './ClientLinkCard';
import { PaymentHistory, PaymentsHero } from './PaymentsOverview';
import type { TabProps } from './types';

const today = () => new Date().toISOString().slice(0, 10);
const METHODS = ['Check', 'Cash', 'Zelle', 'Card', 'Bank transfer', 'Other'];

/** Payments + hours tracking for won / in-progress jobs. Job sections = the labor tasks of the estimate. */
export default function TrackingTab({ project, update, est, askAgreed }: TabProps) {
  const toast = useToast();
  const s = est.summary;
  const rows = est.labor.rows;
  const [log, setLog] = useState({ date: today(), task: rows.find((r) => !r.sub)?.id ?? rows[0]?.id ?? '', hours: 0, note: '' });
  const [pay, setPay] = useState({ date: today(), amount: 0, method: 'Check', note: '' });

  const pays = useMemo(() => buildSharePayments(project, est), [project, est]);
  const logged = useMemo(() => {
    const m = new Map<string, number>();
    project.timeLogs.forEach((t) => m.set(t.task, (m.get(t.task) ?? 0) + t.hours));
    return m;
  }, [project.timeLogs]);
  const totalLogged = project.timeLogs.reduce((a, t) => a + t.hours, 0);
  const estHours = rows.filter((r) => !r.sub).reduce((a, r) => a + r.hours, 0);
  const active = project.status === 'Won' || project.status === 'In progress' || project.status === 'Done';
  const taskName = (id: string) => rows.find((r) => r.id === id)?.name ?? id;

  // suggest the next unpaid milestone amount
  let cum = 0;
  const nextDue = s.schedule.map((m) => { const start = cum; cum += m.amount; return { label: m.label, amt: Math.max(0, Math.min(m.amount, cum - pays.paid)), start }; }).find((m) => m.amt > 0.5);
  const remaining = Math.max(0, s.grand - pays.paid);

  const addPayment = () => {
    update((p) => { p.payments.push({ id: crypto.randomUUID(), ...pay }); });
    toast(`Payment of ${money0(pay.amount)} recorded`);
    setPay({ ...pay, amount: 0, note: '' });
  };

  return (
    <div className="stagger space-y-4">
      {!active && (
        <Banner kind="info">
          <span className="flex flex-wrap items-center gap-2">Payments are tracked once the job is won.
            <button className="btn btn-sm" onClick={() => { update((p) => { p.status = 'Won'; }); if (project.business.agreedTotal == null) askAgreed?.(); }}><Trophy className="h-3.5 w-3.5" />Mark as Won</button>
          </span>
        </Banner>
      )}
      {active && !s.agreed && (
        <Banner kind="warn">
          <span className="flex flex-wrap items-center gap-2">No final agreed price yet; tracking against the quote ({money0(s.quoted)}).
            <button className="btn btn-sm" onClick={askAgreed}>Set agreed price</button>
          </span>
        </Banner>
      )}

      <PaymentsHero pay={pays} />

      <Card title="Record a payment" subtitle="Money received from the client" icon={HandCoins} tone="green">
        <div className="mb-3 flex flex-wrap gap-2">
          {nextDue && <button className={`chip ${pay.amount === Math.round(nextDue.amt) ? 'chip-on' : ''}`} onClick={() => setPay({ ...pay, amount: Math.round(nextDue.amt), note: pay.note || nextDue.label })}>{nextDue.label}: {money0(nextDue.amt)}</button>}
          {remaining > 0.5 && <button className={`chip ${pay.amount === Math.round(remaining) ? 'chip-on' : ''}`} onClick={() => setPay({ ...pay, amount: Math.round(remaining) })}>Full balance: {money0(remaining)}</button>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <NumField label="Amount" prefix="$" value={pay.amount} onChange={(v) => setPay({ ...pay, amount: v })} />
          <TextField label="Date" type="date" value={pay.date} onChange={(v) => setPay({ ...pay, date: v })} />
          <Select label="Method" value={pay.method} onChange={(v) => setPay({ ...pay, method: v })} options={METHODS.map((m) => ({ value: m, label: m }))} />
          <TextField label="Note" value={pay.note} onChange={(v) => setPay({ ...pay, note: v })} placeholder="e.g. deposit" />
        </div>
        <button className="btn btn-primary mt-3 w-full" disabled={pay.amount <= 0} onClick={addPayment}><HandCoins className="h-4 w-4" />Add payment</button>
      </Card>

      <PaymentHistory list={project.payments.map((p) => ({ id: p.id, d: p.date, a: p.amount, m: p.method, n: p.note }))}
        onRemove={(id) => {
          const removed = project.payments.find((x) => x.id === id);
          update((pr) => { pr.payments = pr.payments.filter((x) => x.id !== id); });
          if (removed) toast('Payment removed', { label: 'Undo', onClick: () => update((pr) => { pr.payments.push(removed); }) });
        }} />

      <ClientLinkCard project={project} est={est} kind="payments" />

      <Card title="Hours by job section" subtitle={`${num(totalLogged, 1)} of ${num(estHours, 1)} estimated hours logged`} icon={Timer} tone="sky">
        <div className="mb-4 grid grid-cols-3 gap-2 text-center">
          <Stat label="Logged" v={`${num(totalLogged, 1)} h`} />
          <Stat label="Estimated" v={`${num(estHours, 1)} h`} />
          <Stat label="Left" v={`${num(Math.max(0, estHours - totalLogged), 1)} h`} warn={totalLogged > estHours} />
        </div>
        <ul className="space-y-3">
          {rows.filter((r) => !r.sub).map((r) => {
            const l = logged.get(r.id) ?? 0;
            const over = l > r.hours;
            return (
              <li key={r.id}>
                <div className="mb-1 flex justify-between text-sm"><span className="font-medium">{r.name}</span><span className={`tabular-nums ${over ? 'font-semibold text-red-600' : 'text-ink-500'}`}>{num(l, 1)} / {num(r.hours, 1)} h</span></div>
                <Bar pct={r.hours > 0 ? (l / r.hours) * 100 : 0} className={over ? 'bg-red-500' : 'bg-gradient-to-r from-sky-500 to-sky-400'} />
              </li>
            );
          })}
        </ul>
        {rows.some((r) => r.sub) && <p className="mt-3 text-xs text-ink-500">Subcontracted sections (electrical, plumbing, HVAC) are not hour-tracked here.</p>}
      </Card>

      <Card title="Log hours" icon={CalendarPlus} tone="ink">
        <div className="grid grid-cols-2 gap-3">
          <NumField label="Hours" value={log.hours} onChange={(v) => setLog({ ...log, hours: v })} />
          <TextField label="Date" type="date" value={log.date} onChange={(v) => setLog({ ...log, date: v })} />
          <Select className="col-span-2" label="Job section" value={log.task} onChange={(v) => setLog({ ...log, task: v })} options={rows.map((r) => ({ value: r.id, label: r.name }))} />
          <TextField className="col-span-2" label="Note" value={log.note} onChange={(v) => setLog({ ...log, note: v })} />
        </div>
        <button className="btn btn-dark mt-3 w-full" disabled={log.hours <= 0 || !log.task} onClick={() => { update((p) => { p.timeLogs.push({ id: crypto.randomUUID(), ...log }); }); toast(`${num(log.hours, 2)} h logged`); setLog({ ...log, hours: 0, note: '' }); }}><Clock className="h-4 w-4" />Add hours</button>
        {project.timeLogs.length > 0 && (
          <ul className="mt-3 divide-y divide-ink-100 text-sm dark:divide-ink-800">
            {[...project.timeLogs].sort((a, b) => b.date.localeCompare(a.date)).map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-2 py-2">
                <span className="min-w-0"><span className="font-medium">{taskName(t.task)}</span><span className="block truncate text-xs text-ink-500">{t.date}{t.note && ` · ${t.note}`}</span></span>
                <span className="flex shrink-0 items-center gap-1"><b className="tabular-nums">{num(t.hours, 2)} h</b>
                  <button className="btn btn-ghost btn-icon btn-sm text-ink-400 hover:text-red-600" aria-label="Remove entry" onClick={() => update((pr) => { pr.timeLogs = pr.timeLogs.filter((x) => x.id !== t.id); })}><Trash2 className="h-4 w-4" /></button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

const Stat = ({ label, v, warn }: { label: string; v: string; warn?: boolean }) => (
  <div className="rounded-2xl bg-ink-50 py-2 dark:bg-ink-800/60"><div className="text-[10px] font-semibold uppercase tracking-wide text-ink-500">{label}</div><div className={`text-base font-bold tabular-nums ${warn ? 'text-red-600' : ''}`}>{v}</div></div>
);
