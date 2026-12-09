import { Droplets, Fan, Hammer, UserRound, Zap, type LucideIcon } from 'lucide-react';
import { ROLE_LABELS, type RoleId } from '../engine';
import { Stepper, money0, num } from '../ui/ui';

const ROLE_ICON: Record<string, LucideIcon> = { handyman: Hammer, helper: UserRound, electrician: Zap, plumber: Droplets, hvac: Fan };
const ROLE_TINT: Record<string, string> = {
  handyman: 'bg-brand-100 text-brand-600 dark:bg-brand-500/15', helper: 'bg-sky-100 text-sky-600 dark:bg-sky-500/15',
  electrician: 'bg-amber-100 text-amber-600 dark:bg-amber-500/15', plumber: 'bg-cyan-100 text-cyan-600 dark:bg-cyan-500/15', hvac: 'bg-violet-100 text-violet-600 dark:bg-violet-500/15',
};

export interface RoleUsage { hours: number; cost: number; sub: boolean }

/** One clean row per trade: icon, name, what it's used for, and a big −/+ rate stepper. */
export default function RatesEditor({ rates, base, onChange, usage }: {
  rates: Record<string, number>; base?: Record<string, number>; onChange: (role: RoleId, v: number) => void; usage?: Record<string, RoleUsage>;
}) {
  const roles = (Object.keys(ROLE_LABELS) as RoleId[]).sort((a, b) => rank(usage?.[a]) - rank(usage?.[b]));
  return (
    <ul className="divide-y divide-ink-100 dark:divide-ink-800">
      {roles.map((r) => {
        const Icon = ROLE_ICON[r] ?? Hammer;
        const u = usage?.[r];
        const changed = base && base[r] !== undefined && base[r] !== rates[r];
        return (
          <li key={r} className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3 first:pt-0 last:pb-0 ${usage && !u ? 'opacity-60' : ''}`}>
            <div className="flex min-w-0 items-center gap-3">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${ROLE_TINT[r] ?? ROLE_TINT.handyman}`}><Icon className="h-5 w-5" /></span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-sm font-bold">
                  {ROLE_LABELS[r]}
                  {changed && <span className="pill bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" title={`Your default: $${base![r]}/h`}>this job</span>}
                </div>
                <div className="text-xs text-ink-500 dark:text-ink-400">
                  {u ? <>{num(u.hours, 1)} h · {money0(u.cost)}{u.sub && ' · sub'}</> : usage ? 'Not used on this job' : '$ per hour'}
                </div>
              </div>
            </div>
            <Stepper label={`${ROLE_LABELS[r]} rate`} value={rates[r] ?? 0} onChange={(v) => onChange(r, v)} prefix="$" suffix="/h" />
          </li>
        );
      })}
    </ul>
  );
}
const rank = (u?: RoleUsage) => (!u ? 2 : u.sub ? 1 : 0);
