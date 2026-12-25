import type { RoleId } from './config';

/** Kinds of job a handyman can quote. 'basement' uses the full measurement-driven engine; the rest are item-based. */
export type JobType = 'basement' | 'painting' | 'plumbing' | 'electrical' | 'camera' | 'appliance' | 'general';
export const JOB_TYPES: JobType[] = ['basement', 'painting', 'plumbing', 'electrical', 'camera', 'appliance', 'general'];

/** One countable piece of work, e.g. "Toilet replace" x 2. Each unit adds labor hours and (optionally) materials. */
export interface JobItemDef {
  key: string; label: string; unit: string;
  /** Labor hours per unit (for painting items flagged perCoat: hours for 2 coats). */
  hours: number;
  role?: RoleId; sub?: boolean;
  /** Paint items scale hours and paint with the number of coats (baseline 2 coats). */
  perCoat?: boolean;
  /** Catalog material keys and quantity per unit of work. */
  mats?: { key: string; per: number }[];
  hint?: string;
}
export interface JobDef {
  id: JobType; label: string; tagline: string; section: number;
  setupHours: number; category: 'paint' | 'other';
  items: JobItemDef[];
  /** Consumables added once when any work item is entered. */
  sundries?: { key: string; qty: number }[];
  business: { minCharge: number; depositPct: number; schedule: { label: string; pct: number }[] };
}

const SMALL_JOB = { minCharge: 150, depositPct: 0, schedule: [{ label: 'On completion', pct: 100 }] };

export const JOBS: Record<Exclude<JobType, 'basement'>, JobDef> = {
  painting: {
    id: 'painting', label: 'Painting', tagline: 'Walls, ceilings, trim and doors', section: 20, setupHours: 2, category: 'paint',
    business: { minCharge: 300, depositPct: 30, schedule: [{ label: 'On completion', pct: 70 }] },
    items: [
      { key: 'walls', label: 'Walls', unit: 'sq ft', hours: 0.012, perCoat: true, mats: [{ key: 'pn_wall', per: 1 / 350 }], hint: 'Room perimeter × wall height' },
      { key: 'ceilings', label: 'Ceilings', unit: 'sq ft', hours: 0.016, perCoat: true, mats: [{ key: 'pn_ceiling', per: 1 / 350 }] },
      { key: 'primer', label: 'Primer coat', unit: 'sq ft', hours: 0.006, mats: [{ key: 'pn_primer', per: 1 / 300 }], hint: 'New drywall, stains or big color change' },
      { key: 'trim', label: 'Baseboard & trim', unit: 'ft', hours: 0.03, perCoat: true, mats: [{ key: 'pn_trim', per: 1 / 400 }] },
      { key: 'doors', label: 'Doors (both sides)', unit: 'door', hours: 1.25, perCoat: true, mats: [{ key: 'pn_trim', per: 0.1 }] },
      { key: 'patches', label: 'Drywall patches', unit: 'patch', hours: 0.5, mats: [{ key: 'pn_spackle', per: 0.25 }] },
    ],
    sundries: [{ key: 'pn_tape', qty: 2 }, { key: 'pn_plastic', qty: 1 }, { key: 'pn_roller', qty: 1 }, { key: 'pn_caulk', qty: 2 }],
  },
  plumbing: {
    id: 'plumbing', label: 'Plumbing', tagline: 'Faucets, toilets, drains, valves', section: 21, setupHours: 1, category: 'other', business: SMALL_JOB,
    items: [
      { key: 'faucet', label: 'Faucet replace', unit: 'each', hours: 1.5, mats: [{ key: 'pl_supply', per: 2 }] },
      { key: 'toilet', label: 'Toilet replace / reset', unit: 'each', hours: 2, mats: [{ key: 'pl_wax', per: 1 }, { key: 'pl_supply_toilet', per: 1 }] },
      { key: 'toiletRepair', label: 'Toilet repair (fill valve / flapper)', unit: 'each', hours: 0.75, mats: [{ key: 'pl_fillvalve', per: 1 }] },
      { key: 'disposal', label: 'Garbage disposal install', unit: 'each', hours: 1.5, mats: [{ key: 'pl_disposal_cord', per: 1 }] },
      { key: 'shutoff', label: 'Shut-off valve replace', unit: 'each', hours: 0.75, mats: [{ key: 'pl_shutoff', per: 1 }] },
      { key: 'drain', label: 'Drain clog / P-trap', unit: 'each', hours: 1, mats: [{ key: 'pl_ptrap', per: 1 }] },
      { key: 'waterHeater', label: 'Water heater swap (tank)', unit: 'each', hours: 4, role: 'plumber', sub: true, mats: [{ key: 'pl_wh_kit', per: 1 }], hint: 'Licensed plumber + permit in most areas' },
    ],
    sundries: [{ key: 'pl_tape', qty: 1 }, { key: 'pl_putty', qty: 1 }],
  },
  electrical: {
    id: 'electrical', label: 'Electrical', tagline: 'Outlets, switches, lights, fans', section: 22, setupHours: 1, category: 'other', business: SMALL_JOB,
    items: [
      { key: 'outlet', label: 'Outlet replace', unit: 'each', hours: 0.4, mats: [{ key: 'el_rec', per: 1 }, { key: 'el_plate', per: 1 }] },
      { key: 'gfci', label: 'GFCI outlet', unit: 'each', hours: 0.6, mats: [{ key: 'el_gfci', per: 1 }, { key: 'el_plate', per: 1 }] },
      { key: 'switch', label: 'Switch / dimmer', unit: 'each', hours: 0.5, mats: [{ key: 'el_switch', per: 1 }, { key: 'el_plate', per: 1 }] },
      { key: 'light', label: 'Light fixture replace', unit: 'each', hours: 1 },
      { key: 'recessed', label: 'Recessed LED light', unit: 'each', hours: 1, mats: [{ key: 'el_led', per: 1 }] },
      { key: 'fan', label: 'Ceiling fan install', unit: 'each', hours: 2, mats: [{ key: 'el_fanbox', per: 1 }] },
      { key: 'circuit', label: 'New circuit run', unit: 'circuit', hours: 5, role: 'electrician', sub: true, mats: [{ key: 'el_wire', per: 1 }, { key: 'el_breaker', per: 1 }, { key: 'el_box', per: 2 }], hint: 'Licensed electrician + permit in most areas' },
    ],
    sundries: [{ key: 'el_wirenut', qty: 1 }],
  },
  camera: {
    id: 'camera', label: 'Cameras & security', tagline: 'Cameras, doorbells, NVR', section: 23, setupHours: 1, category: 'other', business: SMALL_JOB,
    items: [
      { key: 'poe', label: 'Wired PoE camera', unit: 'camera', hours: 2, mats: [{ key: 'cam_camera', per: 1 }, { key: 'cam_cat6', per: 75 }, { key: 'cam_rj45', per: 2 }, { key: 'cam_jbox', per: 1 }], hint: 'Mount, ~75 ft cable run, terminate' },
      { key: 'wifi', label: 'Wi-Fi / battery camera', unit: 'camera', hours: 0.75, mats: [{ key: 'cam_wifi', per: 1 }] },
      { key: 'doorbell', label: 'Video doorbell', unit: 'each', hours: 1, mats: [{ key: 'cam_doorbell', per: 1 }] },
      { key: 'flood', label: 'Floodlight camera', unit: 'each', hours: 1.5, mats: [{ key: 'cam_flood', per: 1 }] },
      { key: 'nvr', label: 'NVR setup + app config', unit: 'each', hours: 2, mats: [{ key: 'cam_nvr', per: 1 }] },
    ],
    sundries: [{ key: 'cam_sealant', qty: 1 }],
  },
  appliance: {
    id: 'appliance', label: 'Appliance install', tagline: 'Dishwasher, washer, range, TV mount', section: 24, setupHours: 0.5, category: 'other', business: SMALL_JOB,
    items: [
      { key: 'dishwasher', label: 'Dishwasher install', unit: 'each', hours: 2.5, mats: [{ key: 'ap_dw_kit', per: 1 }] },
      { key: 'washer', label: 'Washer hookup', unit: 'each', hours: 1, mats: [{ key: 'ap_washer_hoses', per: 1 }] },
      { key: 'dryer', label: 'Dryer hookup + vent', unit: 'each', hours: 1.25, mats: [{ key: 'ap_dryer_vent', per: 1 }, { key: 'ap_dryer_cord', per: 1 }] },
      { key: 'range', label: 'Range / cooktop install', unit: 'each', hours: 1.5, mats: [{ key: 'ap_range_cord', per: 1 }] },
      { key: 'microwave', label: 'Over-the-range microwave', unit: 'each', hours: 2 },
      { key: 'fridge', label: 'Fridge water line', unit: 'each', hours: 1, mats: [{ key: 'ap_icemaker', per: 1 }] },
      { key: 'hood', label: 'Range hood', unit: 'each', hours: 2.5, mats: [{ key: 'ap_hood_duct', per: 1 }] },
      { key: 'tv', label: 'TV wall mount', unit: 'each', hours: 1.5, mats: [{ key: 'ap_tvmount', per: 1 }] },
      { key: 'haul', label: 'Haul away old appliance', unit: 'each', hours: 0.5, mats: [{ key: 'ap_disposal', per: 1 }] },
    ],
  },
  general: {
    id: 'general', label: 'Other / general', tagline: 'Mounting, assembly, repairs, anything', section: 25, setupHours: 0.5, category: 'other', business: SMALL_JOB,
    items: [
      { key: 'hours', label: 'General work', unit: 'hour', hours: 1, hint: 'Hourly work not listed below' },
      { key: 'mount', label: 'Shelves / pictures / mirrors', unit: 'each', hours: 0.5, mats: [{ key: 'gn_anchors', per: 0.25 }] },
      { key: 'furniture', label: 'Furniture assembly', unit: 'each', hours: 1.5 },
      { key: 'blinds', label: 'Blinds / curtain rods', unit: 'window', hours: 0.5 },
      { key: 'door', label: 'Door repair / adjust', unit: 'door', hours: 1 },
      { key: 'drywall', label: 'Drywall patch', unit: 'patch', hours: 1, mats: [{ key: 'gn_patch', per: 1 }] },
      { key: 'caulk', label: 'Re-caulk tub / sink', unit: 'each', hours: 1, mats: [{ key: 'gn_caulk', per: 1 }] },
    ],
  },
};

export const JOB_LABELS: Record<JobType, string> = {
  basement: 'Basement finish', ...Object.fromEntries(Object.values(JOBS).map((j) => [j.id, j.label])),
} as Record<JobType, string>;
export const JOB_TAGLINES: Record<JobType, string> = {
  basement: 'Framing, drywall, baths, flooring', ...Object.fromEntries(Object.values(JOBS).map((j) => [j.id, j.tagline])),
} as Record<JobType, string>;

export const jobDef = (t: JobType | undefined): JobDef | null => (t && t !== 'basement' ? JOBS[t] : null);

export interface JobInputs { items: Record<string, number>; coats: number }

/** Hours for one work item, scaled for coats on paint items. */
export function itemHours(it: JobItemDef, qty: number, coats: number) {
  return qty * it.hours * (it.perCoat ? coats / 2 : 1);
}

/** Material quantities needed for an item-based job: catalog key -> { qty, reason }. */
export function jobMaterials(t: JobType, j: JobInputs): Record<string, { qty: number; reason: string }> {
  const def = jobDef(t);
  const out: Record<string, { qty: number; reason: string[] }> = {};
  if (!def) return {};
  let any = false;
  for (const it of def.items) {
    const q = j.items[it.key] ?? 0;
    if (!(q > 0)) continue;
    any = true;
    for (const m of it.mats ?? []) {
      const add = q * m.per * (it.perCoat ? j.coats : 1);
      const x = (out[m.key] ??= { qty: 0, reason: [] });
      x.qty += add;
      x.reason.push(`${it.label}: ${fmtQty(q)} ${it.unit}${it.perCoat ? ` × ${j.coats} coats` : ''}`);
    }
  }
  if (any) for (const s of def.sundries ?? []) {
    const x = (out[s.key] ??= { qty: 0, reason: [] });
    x.qty += s.qty; x.reason.push('Job consumables');
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, { qty: Math.ceil(v.qty - 1e-9), reason: v.reason.join('; ') }]));
}

const fmtQty = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
