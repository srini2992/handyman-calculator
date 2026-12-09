import { ASSIST_REDUCTION, DEFAULT_RATES, LABOR_TASKS, ROLE_LABELS, SCENARIOS, DAYS_PER_WEEK, type RoleId } from './config';
import { cl, derive, type Ctx } from './derive';
import type { Inputs, LaborSettings, LaborState } from './types';

export function defaultLaborSettings(): LaborSettings {
  return { rates: { ...DEFAULT_RATES }, scenarios: { ...SCENARIOS }, assist: { ...ASSIST_REDUCTION }, tasks: {} };
}

type HoursFn = (c: Ctx, p: Record<string, number>) => { hours: number; driver: string } | null;
const insulOn = (c: Ctx) => c.i.adv.perimInsulation && c.i.perimTreatment !== 'none' && c.Lb > 0;
const paintCeilArea = (c: Ctx) => (c.i.ceilingNeedsPaint ? c.S : 0);

const FN: Record<string, HoursFn> = {
  planning: (c, p) => ({ hours: p.fixed + c.S / p.sqftDiv, driver: `${p.fixed} + ${c.S}/${p.sqftDiv}` }),
  demo: (c, p) => ({ hours: p.perSqft * c.S, driver: `${c.S} sq ft x ${p.perSqft}` }),
  framing: (c, p) => (c.LF > 0 ? { hours: p.perLf * c.LF, driver: `${c.LF} LF x ${p.perLf}` } : null),
  insulation: (c, p) => (insulOn(c) ? { hours: p.perFt * c.Lb, driver: `${c.Lb} ft x ${p.perFt}` } : null),
  soundproof: (c, p) => (c.mediaOn && c.i.media.soundproof ? { hours: p.perSqft * c.A, driver: `${c.A} sq ft x ${p.perSqft}` } : null),
  blocking: (c, p) => ({ hours: p.perLf * c.LF + (c.mediaOn ? p.mediaFixed : 0), driver: `${c.LF} LF x ${p.perLf}${c.mediaOn ? ` + ${p.mediaFixed}` : ''}` }),
  electrical: (c, p) => {
    const sets = cl((c.lightCircuits + c.recCircuits) / p.circuitsPerSet);
    return { hours: p.perLight * c.lights + p.perRec * c.receptacles + p.perSwitch * c.devices + p.perBreakerSet * sets, driver: `${c.lights} lights, ${c.receptacles} rec., ${c.devices} switches, ${sets} breaker sets` };
  },
  plumbing: (c, p) => (c.fixtures > 0 ? { hours: p.perFixture * c.fixtures + p.fixed, driver: `${c.fixtures} fixtures x ${p.perFixture} + ${p.fixed}` } : null),
  hvac: (c, p) => (c.i.scope.hvac ? { hours: p.fixed + c.S / p.sqftDiv, driver: `${p.fixed} + ${c.S}/${p.sqftDiv}` } : null),
  dwHang: (c, p) => (c.wallArea > 0 ? { hours: p.perSqft * c.wallArea, driver: `${Math.round(c.wallArea)} sq ft x ${p.perSqft}` } : null),
  dwMud: (c, p) => (c.wallArea > 0 ? { hours: p.perSqft * c.wallArea, driver: `${Math.round(c.wallArea)} sq ft x ${p.perSqft}` } : null),
  dwSand: (c, p) => (c.wallArea > 0 ? { hours: p.perSqft * c.wallArea, driver: `${Math.round(c.wallArea)} sq ft x ${p.perSqft}` } : null),
  ceiling: (c, p) => (c.hasCeiling ? { hours: p.perSqft * c.S, driver: `${c.S} sq ft x ${p.perSqft}` } : null),
  paint: (c, p) => (c.i.scope.paint ? { hours: p.perSqft * (c.wallArea + paintCeilArea(c)), driver: `${Math.round(c.wallArea + paintCeilArea(c))} sq ft x ${p.perSqft}` } : null),
  flooring: (c, p) => ({ hours: p.perSqft * (c.floorArea + c.carpetArea), driver: `${Math.round(c.floorArea + c.carpetArea)} sq ft x ${p.perSqft}` }),
  doors: (c, p) => (c.doors > 0 ? { hours: p.perDoor * c.doors, driver: `${c.doors} doors x ${p.perDoor}` } : null),
  trim: (c, p) => (c.i.scope.trim ? { hours: p.perLf * (c.LbElec + c.Li), driver: `${c.LbElec + c.Li} LF x ${p.perLf}` } : null),
  bath: (c, p) => (c.full + c.half > 0 ? { hours: p.full * c.full + p.half * c.half, driver: `${c.full} full x ${p.full} + ${c.half} half x ${p.half}` } : null),
  bar: (c, p) => (c.bar !== 'none' ? { hours: c.bar === 'wet' ? p.wet : p.dry, driver: `${c.bar} bar` } : null),
  media: (c, p) => (c.mediaOn ? { hours: p.fixed + p.perRow * c.rows, driver: `${p.fixed} + ${c.rows} rows x ${p.perRow}` } : null),
  trimout: (c, p) => ({ hours: p.perSqft * c.S, driver: `${c.S} sq ft x ${p.perSqft}` }),
  punch: (c, p) => ({ hours: p.perSqft * c.S, driver: `${c.S} sq ft x ${p.perSqft}` }),
  coord: (c, p) => ({ hours: p.perSqft * c.S, driver: `${c.S} sq ft x ${p.perSqft}` }),
};

export interface LaborRow {
  id: string; name: string; role: string; roleLabel: string; category: string; sub: boolean;
  driver: string; baseHours: number; hours: number; rate: number; flat?: number; cost: number; reduction: number;
}
export interface LaborResult { rows: LaborRow[]; totalHours: number; labor: number; subs: number; total: number; weeks: number; days: number }

export function computeLabor(inputs: Inputs, state: LaborState, settings: LaborSettings): LaborResult {
  const c = derive(inputs);
  const mult = settings.scenarios[state.scenario] ?? 1;
  const rows: LaborRow[] = [];
  for (const t of LABOR_TASKS) {
    const o = state.taskOverrides[t.id] ?? {};
    if (o.enabled === false) continue;
    const ts = settings.tasks[t.id] ?? {};
    const p = { ...t.params, ...(ts.params ?? {}) };
    const res = FN[t.id](c, p);
    if (!res && o.hours == null && o.flat == null) continue;
    const base = o.hours ?? res?.hours ?? 0;
    const reduction = (settings.assist[t.category] ?? 0) * (state.assistPct / 100);
    const hours = base * mult * (1 - reduction);
    const role = o.role ?? ts.role ?? t.role;
    const rate = state.rates?.[role] ?? settings.rates[role] ?? 0;
    const sub = o.sub ?? ts.sub ?? t.sub ?? false;
    rows.push({
      id: t.id, name: t.name, role, roleLabel: ROLE_LABELS[role as RoleId] ?? role, category: t.category, sub,
      driver: o.hours != null ? 'manual hours' : res?.driver ?? '', baseHours: base, hours, rate, flat: o.flat,
      cost: o.flat != null ? o.flat : hours * rate, reduction,
    });
  }
  const totalHours = rows.reduce((a, r) => a + r.hours, 0);
  const labor = rows.filter((r) => !r.sub && r.flat == null).reduce((a, r) => a + r.cost, 0) + rows.filter((r) => !r.sub && r.flat != null).reduce((a, r) => a + r.cost, 0);
  const subs = rows.filter((r) => r.sub).reduce((a, r) => a + r.cost, 0);
  const crewHours = rows.filter((r) => !r.sub).reduce((a, r) => a + r.hours, 0);
  const days = state.crew > 0 && state.hoursPerDay > 0 ? crewHours / (state.crew * state.hoursPerDay) : 0;
  return { rows, totalHours, labor, subs, total: labor + subs, days, weeks: days / DAYS_PER_WEEK };
}
