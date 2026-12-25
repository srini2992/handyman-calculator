import { z } from 'zod';
import { CFG, EQUIPMENT, DEFAULT_BUSINESS, DEFAULT_CREW, DEFAULT_HOURS_PER_DAY } from './config';
import { JOB_TYPES, jobDef, type JobType } from './jobs';

export type Status = 'Lead' | 'Quoted' | 'Won' | 'In progress' | 'Done';
export const STATUSES: Status[] = ['Lead', 'Quoted', 'Won', 'In progress', 'Done'];

const num = z.number().finite().min(0);
export const inputsSchema = z.object({
  /** Kind of job. 'basement' uses the measurement fields below; other jobs are priced from `job.items`. */
  jobType: z.enum(JOB_TYPES as [JobType, ...JobType[]]),
  /** Item-based jobs: work item key -> quantity, plus paint coats. */
  job: z.object({ items: z.record(num), coats: z.number().int().min(1).max(4) }),
  sqft: num,
  perimLen: num, perimHeight: num,
  perimTreatment: z.enum(['furred', 'framed', 'none']),
  interiorLen: num,
  ceilingHeight: num.min(6),
  fullBaths: num.int(), halfBaths: num.int(),
  media: z.object({
    enabled: z.boolean(), width: num, length: num,
    rows: z.number().int().min(1).max(3),
    floor: z.enum(['laminate', 'carpet']), soundproof: z.boolean(),
  }),
  storageSqft: num,
  /** false = labor-only quote: the client buys materials themselves from the handyman's list. */
  materialsIncluded: z.boolean(),
  builderCeilingFinished: z.boolean(),
  ceilingNeedsPaint: z.boolean(),
  bar: z.enum(['none', 'dry', 'wet']), barLength: num,
  wallSheetLen: z.union([z.literal(8), z.literal(12)]),
  ceilingSheetLen: z.union([z.literal(8), z.literal(12)]),
  scope: z.object({
    paint: z.boolean(), trim: z.boolean(), tile: z.boolean(), hvac: z.boolean(),
    dehumidifier: z.boolean(), stairRailFt: num,
  }),
  fixtures: z.record(z.object({ on: z.boolean(), price: num })),
  equipment: z.record(z.object({ on: z.boolean(), qty: num, price: num })),
  flooring: z.object({ type: z.enum(['lvp', 'laminate']), width: z.union([z.literal(9), z.literal(13)]), source: z.enum(['homedepot', 'lowes', 'costco', 'bestlaminate']) }),
  barSource: z.string(),
  adv: z.object({
    studSpacing: z.number().min(8).max(24),
    joistSpacing: z.union([z.literal(16), z.literal(24)]),
    doors30Override: z.number().int().min(0).nullable(),
    doors36Override: z.number().int().min(0).nullable(),
    plumbingRunFt: num,
    perimInsulation: z.boolean(),
    taxRate: num.max(30),
    wastePct: num.max(50),
    bufferOverridePct: num.max(200).nullable(),
    laminateCartonSqft: z.number().positive(),
    laminateAttachedPad: z.boolean(),
    sumpFlag: z.boolean(),
    moistureFlag: z.boolean(),
    radonFlag: z.boolean(),
    egressWindows: num.int(),
    newSubpanel: z.boolean(),
    bedroom: z.boolean(),
    permitPerSqft: num,
    dumpster: num,
  }),
});
export type Inputs = z.infer<typeof inputsSchema>;

export const FIXTURE_KEYS = ['showerBase', 'vanity', 'toilet', 'faucet', 'countertop'] as const;

export function defaultInputs(): Inputs {
  return {
    jobType: 'basement', job: { items: {}, coats: 2 },
    sqft: 1000, perimLen: 130, perimHeight: 8, perimTreatment: 'furred', interiorLen: 60, ceilingHeight: 8,
    fullBaths: 1, halfBaths: 0,
    media: { enabled: false, width: 15, length: 20, rows: 2, floor: 'laminate', soundproof: false },
    storageSqft: 100, materialsIncluded: true, builderCeilingFinished: false, ceilingNeedsPaint: true,
    bar: 'none', barLength: CFG.defaults.barLength, barSource: 'custom',
    flooring: { type: 'lvp', width: 9, source: 'costco' },
    equipment: Object.fromEntries(EQUIPMENT.map((e) => [e.key, { on: false, qty: e.qty, price: { projector: 900, screen: 450, mount: 60, receiver: 500, speakers: 120, subwoofer: 400, soundbar: 300, tv: 800, streamer: 60, panels: 45 }[e.key] ?? 0 }])),
    wallSheetLen: 8, ceilingSheetLen: 12,
    scope: { paint: true, trim: true, tile: false, hvac: true, dehumidifier: false, stairRailFt: 0 },
    fixtures: {
      showerBase: { on: false, price: 350 }, vanity: { on: false, price: 450 }, toilet: { on: false, price: 220 },
      faucet: { on: false, price: 120 }, countertop: { on: false, price: 200 },
    },
    adv: {
      studSpacing: CFG.defaults.studSpacing, joistSpacing: 16, doors30Override: null, doors36Override: null,
      plumbingRunFt: CFG.defaults.plumbingRunFt, perimInsulation: true, taxRate: CFG.defaults.taxRate,
      wastePct: CFG.defaults.wastePct, bufferOverridePct: null, laminateCartonSqft: CFG.floor.defaultCartonSqft,
      laminateAttachedPad: true, sumpFlag: false, moistureFlag: false, radonFlag: false, egressWindows: 0,
      newSubpanel: false, bedroom: false, permitPerSqft: CFG.permitPerSqft, dumpster: CFG.dumpsterAllowance,
    },
  };
}

/** The worked example from Basement_Material_List.xlsx (also the golden-test fixture). */
export function sampleInputs(): Inputs {
  const d = defaultInputs();
  return {
    ...d, sqft: 1350, perimLen: 165, perimHeight: 8, interiorLen: 80, ceilingHeight: 8, fullBaths: 1, halfBaths: 0,
    media: { enabled: true, width: 15, length: 20, rows: 2, floor: 'laminate', soundproof: false },
    storageSqft: 175, builderCeilingFinished: false, bar: 'wet', barLength: 10,
    adv: { ...d.adv, plumbingRunFt: 40 },
  };
}

export interface LineOverride {
  qty?: number; buffer?: number; price?: number; include?: boolean;
  hdUrl?: string; lowesUrl?: string; hdPrice?: number; lowesPrice?: number;
  priceBasis?: string; bought?: boolean;
  removed?: boolean; // handyman removed this auto-generated line from the project
}
export interface TimeLog { id: string; date: string; task: string; hours: number; note: string }
export interface Payment { id: string; date: string; amount: number; method: string; note: string }
export interface CustomLine {
  id: string; section: number; name: string; qty: number; unit: string; price: number; buffer: number; reason: string; include: boolean;
}
export interface ChangeOrder { id: string; description: string; hours: number; materials: number; price: number; approved: boolean; date: string }
export interface TaskOverride { hours?: number; role?: string; flat?: number; enabled?: boolean; sub?: boolean }
/** A labor line the handyman adds by hand (any job type). `flat` replaces hours x rate when set. */
export interface CustomTask { id: string; name: string; hours: number; role: string; flat?: number | null }
export interface LaborState {
  scenario: 'low' | 'typical' | 'high';
  assistPct: number; // 0..100: how much of the default helper/owner reductions to apply
  taskOverrides: Record<string, TaskOverride>;
  crew: number; hoursPerDay: number;
  rates?: Record<string, number>; // per-project hourly rates by role (fall back to Labor settings)
  customTasks?: CustomTask[];
}
export interface Business {
  approvedLabor: number | null; // final approved labor cost (replaces estimated labor + subs when set)
  /** Legacy single agreed total (older projects). New projects store labor and materials separately below. */
  agreedTotal: number | null;
  /** Final labor price agreed with the client after bargaining (null = use the quoted labor price). */
  agreedLabor: number | null;
  /** Final materials price agreed with the client (only when the handyman supplies materials). */
  agreedMaterials: number | null;
  markupMaterials: number; overhead: number; profit: number; contingency: number; minCharge: number; depositPct: number;
  schedule: { label: string; pct: number }[];
}
export interface Project {
  id: string; familyId: string; versionLabel: string;
  name: string; clientName: string; clientPhone: string; clientEmail: string; address: string;
  status: Status; notes: string; exclusions: string; archived: boolean;
  createdAt: number; updatedAt: number;
  inputs: Inputs; overrides: Record<string, LineOverride>; customLines: CustomLine[];
  labor: LaborState; business: Business; changeOrders: ChangeOrder[];
  timeLogs: TimeLog[]; payments: Payment[];
}

export function newProject(partial: Partial<Project> = {}, inputs: Inputs = defaultInputs()): Project {
  const id = crypto.randomUUID();
  const now = Date.now();
  const jd = jobDef(inputs.jobType);
  const business = structuredClone(DEFAULT_BUSINESS);
  if (jd) Object.assign(business, structuredClone(jd.business));
  return {
    id, familyId: id, versionLabel: 'Quote v1', name: 'New project', clientName: '', clientPhone: '', clientEmail: '', address: '',
    status: 'Lead', notes: '', exclusions: '', archived: false, createdAt: now, updatedAt: now,
    inputs, overrides: {}, customLines: [],
    labor: { scenario: 'typical', assistPct: 0, taskOverrides: {}, crew: DEFAULT_CREW, hoursPerDay: DEFAULT_HOURS_PER_DAY },
    business, changeOrders: [], timeLogs: [], payments: [],
    ...partial,
  };
}

/** Fresh inputs for an item-based job (painting, plumbing, ...). */
export function jobInputs(t: JobType, materialsIncluded: boolean): Inputs {
  return { ...defaultInputs(), jobType: t, materialsIncluded };
}

export interface CatalogItem {
  key: string; section: number; name: string; unit: string; price: number; buffer: number; returnable: boolean;
  query: string; priceBasis: string; priceDate: string; note: string; hdUrl?: string; lowesUrl?: string;
}

export interface LaborSettings {
  rates: Record<string, number>;
  scenarios: { low: number; typical: number; high: number };
  assist: Record<string, number>;
  tasks: Record<string, { params?: Record<string, number>; role?: string; sub?: boolean }>;
}
