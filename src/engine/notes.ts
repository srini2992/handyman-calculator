import { derive } from './derive';
import { jobDef, JOB_LABELS } from './jobs';
import type { Inputs, Project } from './types';

export const OHIO_NOTES = [
  'Permits: Ohio requires a licensed plumber and permit for plumbing; ask your building department whether owner-performed electrical is allowed and whether a licensed electrician must pull the permit.',
  'Framing: wood bottom plates on a slab must be pressure-treated (IRC R317.1); fireblock at soffits and seal top-plate penetrations (R302.11).',
  'Drywall: 1/2 in. is the minimum on 16 in. OC walls; ceilings need 5/8 in. (or sag-resistant 1/2 in.) at 24 in. OC joists. Under-stair enclosures need 1/2 in. gypsum on the enclosed side (R302.7).',
  'Electrical: AFCI protection for habitable/recreation room circuits and GFCI for all basement 125 V receptacles (NEC 210.12, 210.8); tamper-resistant receptacles. Check the NEC edition your city enforces.',
  'Alarms: interconnected smoke alarm on the basement level and a CO alarm because of the furnace (IRC R314/R315).',
  'Bath: no window means a mechanical exhaust fan (50 CFM min) vented outdoors (R303.3). Shower walls need tile backer or a surround.',
  'Plumbing: tie into the existing stack/floor drain; if the drain is below the sewer line an ejector pump may be needed. Test drains before covering.',
  'Insulation: Ohio energy code may require insulation on exterior walls; ask the inspector which R-value is required.',
  'Returns: buy buffer quantities, keep receipts, and return unopened/uncut items. Cut cable, mixed mud, glued or cut pipe is usually non-returnable (buffer 0%).',
];

export function warnings(i: Inputs): string[] {
  const jd = jobDef(i.jobType);
  if (jd) return jd.items.filter((it) => it.hint?.startsWith('Licensed') && (i.job.items[it.key] ?? 0) > 0).map((it) => `${it.label}: ${it.hint}.`);
  const c = derive(i);
  const w: string[] = [];
  if (i.adv.joistSpacing === 24 && c.hasCeiling) w.push('Joists are 24 in. OC: ceiling uses 5/8 in. (sag-resistant) drywall.');
  if (i.ceilingHeight > 10) w.push('Ceiling height over 10 ft: 116-5/8 in. studs used; verify custom lengths.');
  if (i.adv.sumpFlag) w.push('Sump pump / waterproofing flagged: not auto-priced. Get a waterproofing quote before closing walls.');
  if (i.adv.bedroom && i.adv.egressWindows < 1) w.push('Bedroom included: an egress window is required. Set the egress window count on Inputs.');
  if (i.adv.newSubpanel) w.push('New subpanel included: confirm service capacity (load calc) with the electrician.');
  if (i.adv.radonFlag) w.push('Radon test flagged: test before finishing; add a passive mitigation rough-in if levels are high.');
  if (i.wallSheetLen === 12) w.push('12 ft wall sheets: fewer seams, but heavy; confirm they fit through the stairwell.');
  if (i.perimTreatment !== 'furred') w.push('Perimeter wall is not furred by this estimate: its framing and drywall are excluded from quantities.');
  if (i.adv.perimInsulation) w.push('Perimeter insulation: ask the inspector which R-value and vapor-barrier detail is required.');
  return w;
}

export function assumptions(i: Inputs): string[] {
  const jd = jobDef(i.jobType);
  if (jd) {
    const work = jd.items.filter((it) => (i.job.items[it.key] ?? 0) > 0).map((it) => `${i.job.items[it.key]} ${it.unit} ${it.label.toLowerCase()}`);
    return [
      `${JOB_LABELS[i.jobType]}: ${work.length ? work.join(', ') : 'no work items entered yet'}.`,
      ...(jd.items.some((it) => it.perCoat && (i.job.items[it.key] ?? 0) > 0) ? [`${i.job.coats} coat(s) of paint; about 350 sq ft per gallon per coat.`] : []),
      i.materialsIncluded ? `Materials supplied by the contractor; sales tax ${i.adv.taxRate}%.` : 'Homeowner buys the materials from the list provided; labor is priced separately.',
      'Prices are estimates and must be confirmed at checkout.',
    ];
  }
  const c = derive(i);
  const a: string[] = [
    `${i.sqft.toLocaleString()} sq ft basement; ${i.perimLen} ft perimeter x ${i.perimHeight} ft (${i.perimTreatment === 'furred' ? 'furred 2x4 walls' : i.perimTreatment === 'framed' ? 'already framed' : 'no perimeter treatment'}), ${i.interiorLen} ft of partitions drywalled both sides.`,
    `${i.adv.studSpacing} in. OC stud spacing; ${c.studLabel} studs for a ${i.ceilingHeight} ft ceiling; 4x${i.wallSheetLen} wall sheets.`,
    `${c.doors} doors (${c.doors30} x 30 in., ${c.doors36} x 36 in.); about ${c.lights} recessed lights and ${c.receptacles} receptacles; ${c.recCircuits} receptacle and ${c.lightCircuits} lighting circuits.`,
    `${i.fullBaths} full and ${i.halfBaths} half bath(s)${i.bar === 'wet' ? ', wet bar' : i.bar === 'dry' ? ', dry bar' : ''}${i.media.enabled ? `, ${i.media.width}x${i.media.length} ft media room with ${i.media.rows} row(s)` : ''}.`,
    i.storageSqft > 0 ? `${i.storageSqft} sq ft storage/mechanical area stays unfinished and walled off.` : 'No separate storage room.',
    i.builderCeilingFinished ? 'Builder-finished ceiling drywall: no ceiling drywall materials or ceiling taping labor.' : `Ceiling drywall on joists at ${i.adv.joistSpacing} in. OC, 4x${i.ceilingSheetLen} sheets.`,
    `Sales tax ${i.adv.taxRate}% on materials; permit allowance $${i.adv.permitPerSqft}/sq ft; prices are estimates and must be confirmed at checkout.`,
  ];
  return a;
}

export function exclusions(p: Project): string[] {
  const i = p.inputs;
  const e: string[] = [];
  if (jobDef(i.jobType)) {
    if (!i.materialsIncluded) e.push('Materials are not included; the homeowner buys them from the list provided.');
    e.push('Hidden damage, code corrections and permits are not included unless listed.');
    if (p.exclusions.trim()) e.push(p.exclusions.trim());
    return e;
  }
  const fx = i.fixtures;
  const names: Record<string, string> = { showerBase: 'shower base', vanity: 'vanity', toilet: 'toilet', faucet: 'faucet', countertop: 'countertop' };
  const missing = Object.keys(names).filter((k) => !fx[k]?.on).map((k) => names[k]);
  if (missing.length) e.push(`Not included unless added: ${missing.join(', ')}.`);
  if (!i.scope.tile) e.push('Tile, backer board and waterproofing membrane are not included.');
  if (!i.scope.paint) e.push('Paint and primer are not included.');
  if (!i.scope.trim) e.push('Trim, baseboard and casing are not included.');
  if (!i.scope.hvac) e.push('HVAC registers and ducting are not included.');
  if (!i.adv.perimInsulation) e.push('Perimeter wall insulation is not included.');
  if (i.scope.stairRailFt <= 0) e.push('Stair handrail/guard is not included.');
  const eqOn = Object.values(i.equipment ?? {}).some((x) => x.on) && i.media.enabled;
  e.push(`${eqOn ? 'Media equipment not switched on, ' : 'AV equipment, '}furniture, appliances, tools, rentals and PPE are not included.`);
  e.push('Sump pump, waterproofing, radon mitigation, ejector pump and service-panel upgrades are not included unless listed.');
  e.push('Hidden conditions (asbestos, mold, structural repairs, code corrections required by the inspector) are not included.');
  if (p.exclusions.trim()) e.push(p.exclusions.trim());
  return e;
}
