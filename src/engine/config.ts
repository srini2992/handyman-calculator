/** Every tunable constant of the estimating engine lives here. No magic numbers in rules.ts. */

export const SECTIONS: Record<number, string> = {
  1: 'Framing',
  2: 'Drywall-Walls',
  3: 'Drywall-Ceiling',
  4: 'Electrical-Line Voltage',
  5: 'Electrical-Theater/Low Voltage',
  6: 'Plumbing-PEX-B Supply',
  7: 'Plumbing-Drain/Vent & Fixture Kits',
  8: 'Doors',
  9: 'Flooring',
  10: 'Insulation & Vapor',
  11: 'Bar',
  12: 'Media Room Build',
  13: 'Site Consumables',
  14: 'Permits & Disposal',
  15: 'HVAC',
  16: 'Paint, Trim & Finish',
  17: 'Tile & Wet Areas',
  18: 'Owner-Supplied Fixtures',
  19: 'Media Equipment (optional)',
  20: 'Painting',
  21: 'Plumbing',
  22: 'Electrical',
  23: 'Cameras & Security',
  24: 'Appliances',
  25: 'General Handyman',
};
/** Section name without a numeric index (index removed per request). */
export const sectionLabel = (n: number) => SECTIONS[n] ?? `Section ${n}`;
/** Sections whose lines are allowances/fees: not taxed, not marked up as materials. */
export const NON_TAXABLE_SECTIONS = [14];

/** Buffer policy: catalog buffers are capped, and tiny quantities get no buffer (a % of 3 boxes would round up a whole extra unit). */
export const BUFFER_MAX = 0.15;
export const BUFFER_MIN_QTY = 10;

export const BAR_OPTIONS: { key: string; label: string; lenFt: number; store: string }[] = [
  { key: 'custom', label: 'Custom-built (cabinets + countertop)', lenFt: 0, store: '' },
  { key: 'bar_rm_hd', label: 'Ready-made bar, Home Depot (5 ft)', lenFt: 5, store: 'Home Depot' },
  { key: 'bar_rm_lowes', label: "Ready-made bar, Lowe's (5 ft)", lenFt: 5, store: "Lowe's" },
  { key: 'bar_rm_costco', label: 'Ready-made bar, Costco (6 ft)', lenFt: 6, store: 'Costco' },
  { key: 'bar_rm_wayfair', label: 'Ready-made bar, Wayfair (5 ft)', lenFt: 5, store: 'Wayfair' },
  { key: 'bar_rm_ikea', label: 'Ready-made bar, IKEA (5 ft)', lenFt: 5, store: 'IKEA' },
  { key: 'bar_rm_amazon', label: 'Ready-made bar, Amazon (5 ft)', lenFt: 5, store: 'Amazon' },
];
export const FLOOR_SOURCES = [
  { key: 'homedepot', label: 'Home Depot' }, { key: 'lowes', label: "Lowe's" },
  { key: 'costco', label: 'Costco' }, { key: 'bestlaminate', label: 'BestLaminate' },
];
export const EQUIPMENT: { key: string; label: string; qty: number }[] = [
  { key: 'projector', label: 'Projector', qty: 1 }, { key: 'screen', label: 'Projector screen', qty: 1 },
  { key: 'mount', label: 'Projector mount', qty: 1 }, { key: 'receiver', label: 'AV receiver', qty: 1 },
  { key: 'speakers', label: 'In-wall / in-ceiling speakers', qty: 7 }, { key: 'subwoofer', label: 'Subwoofer', qty: 1 },
  { key: 'soundbar', label: 'Soundbar', qty: 1 }, { key: 'tv', label: 'TV', qty: 1 },
  { key: 'streamer', label: 'Streaming box', qty: 1 }, { key: 'panels', label: 'Acoustic panels', qty: 8 },
];

export const CFG = {
  carpetGlueSqftPerGal: 300,
  studLengths: [
    { maxH: 8, key: 'stud_92', label: '92-5/8 in.' },
    { maxH: 9, key: 'stud_104', label: '104-5/8 in.' },
    { maxH: 10, key: 'stud_116', label: '116-5/8 in.' },
  ],
  sheetSqft: { 8: 32, 12: 48 } as Record<number, number>,
  bathAreaFull: 48,
  bathAreaHalf: 25,
  doorBlockingFt: 3, // door width subtracted from plates
  pinsPerFt: 0.65,
  nailsPerStud: 8,
  nailBox: 2500,
  pinBox: 100,
  sillRollFt: 50,
  fireblockFtPerCan: 45,
  acousticFtPerTube: 14,
  adhesiveSqftPerTube: 350,
  blockingFtSpacing: 6,
  mrSheetsFull: 8,
  mrSheetsHalf: 4,
  screwsPerBox: 1000,
  tapeFtPerSqft: 0.58,
  tapeRollFt: 500,
  mudSqftPerGal: 100,
  mudBucketGal: 4.5,
  settingSqftPerBag: 900,
  cornerBead: { perDoor: 2, perRoom: 3, base: 5 },
  ceiling: { screwsPerSheet: 48, tapeFtPerSqft: 0.6, mudSqftPerGal: 85 },
  lights: { mediaSqftPerLight: 25, perFull: 3, perHalf: 2, otherSqftPerLight: 42, perCircuit: 12, packSize: 12 },
  receptacleFtSpacing: 8,
  recCircuitSqft: 700,
  dimmersMedia: 4,
  dimmersOtherPer: 8,
  threeWayDefault: 4,
  deviceBoxPackSize: 10,
  cable: { lightFt: 18, bathFt: 40, recCircuitFt: 80, rollFt: 250 },
  smokeSqft: 350,
  staples: { perFt: 0.27, pack: 50 },
  nailPlateSqft: 450,
  wireNutSqft: 700,
  junctionBoxes: 8,
  subpanelFeederFt: 40,
  pex: {
    redShower: 40, redLav: 25, redBar: 35, redWaste: 1.15,
    blueShower: 40, blueLav: 25, blueToilet: 25, blueBar: 35, blueWaste: 1.1,
    coilFt: 100, trunkWaste: 1.15, clipSpacingFt: 32 / 12, ringsPerFitting: 2,
  },
  dwv: { stick: 10, toilet3: 10, base3: 5, shower2: 12, lav2: 8, bar2: 10, base2: 8, lav15: 8, bar15: 8, base15: 4 },
  floor: { wastePct: 10, polyExtraRolls: 1, polyRollSqft: 1000, underlaymentRollSqft: 200, carpetWaste: 1.1, defaultCartonSqft: 20 },
  insulation: { waste: 1.05, sealantFtPerCan: 60, battsPerRollSqft: 1 },
  bar: { cabinetFt: 2, counterSqftPerFt: 2.2, backsplashSqftPerFt: 1.5, bracketFt: 2 },
  media: { speakerRowsForExtraRoll: 2, riserDepthFt: 4, joistSpacingIn: 16, plyCoverSqft: 32, joistsPerBoard: 2, blocking: 4, barBlocking: 4, clipSqft: 12, channelSqftPerFt: 2, channelFt: 12 },
  site: { dustSqft: 1500, bagSqft: 700 },
  permitPerSqft: 1.5,
  dumpsterAllowance: 450,
  moistureAllowance: 350,
  radonKit: 25,
  egressAllowance: 2800,
  hvac: { supplySqft: 150, returnSqft: 450 },
  paint: { wallCoats: 2, ceilCoats: 2, wallSqftPerGal: 350, ceilSqftPerGal: 400, primerSqftPerGal: 300, caulkFtPerTube: 40 },
  trim: { doorCasingPiecesPerDoor: 6, stickFt: 8, waste: 1.1, nailFtPerBox: 150 },
  tile: { showerWallSqft: 72, showerFloorSqft: 13, waste: 1.12, backerSheetSqft: 15, thinsetSqft: 80, groutSqft: 100 },
  handrailDefaultFt: 12,
  defaultDoorWidth: 3,
  defaults: { taxRate: 8, studSpacing: 16, plumbingRunFt: 40, barLength: 10, wastePct: 10 },
};

/** Labor productivity defaults (all editable in Labor Settings). */
export interface LaborTaskDef {
  id: string; name: string; role: RoleId; category: 'prep' | 'framing' | 'drywall' | 'paint' | 'other';
  sub?: boolean; // treated as subcontract by default
  params: Record<string, number>;
  note: string;
}
export type RoleId = 'handyman' | 'helper' | 'electrician' | 'plumber' | 'hvac';
export const ROLE_LABELS: Record<RoleId, string> = {
  handyman: 'Handyman', helper: 'Helper', electrician: 'Licensed electrician', plumber: 'Licensed plumber', hvac: 'HVAC',
};
export const DEFAULT_RATES: Record<RoleId, number> = { handyman: 55, helper: 30, electrician: 95, plumber: 95, hvac: 90 };
export const SCENARIOS = { low: 0.85, typical: 1, high: 1.25 };
export const ASSIST_REDUCTION = { prep: 0.4, framing: 0.3, drywall: 0.25, paint: 0.35, other: 0 };

export const LABOR_TASKS: LaborTaskDef[] = [
  { id: 'planning', name: 'Planning / measuring / permits', role: 'handyman', category: 'prep', params: { fixed: 16, sqftDiv: 150 }, note: 'fixed h + sq ft / divisor' },
  { id: 'demo', name: 'Demo / prep / hauling', role: 'handyman', category: 'prep', params: { perSqft: 0.015 }, note: 'h per sq ft' },
  { id: 'framing', name: 'Framing', role: 'handyman', category: 'framing', params: { perLf: 0.26 }, note: 'h per LF of wall' },
  { id: 'insulation', name: 'Perimeter insulation', role: 'handyman', category: 'other', params: { perFt: 0.2 }, note: 'h per ft of perimeter' },
  { id: 'soundproof', name: 'Theater soundproofing', role: 'handyman', category: 'other', params: { perSqft: 0.065 }, note: 'h per sq ft of media room' },
  { id: 'blocking', name: 'Blocking + low-voltage prewire', role: 'handyman', category: 'framing', params: { perLf: 0.04, mediaFixed: 8 }, note: 'h per LF + fixed if media' },
  { id: 'electrical', name: 'Electrical rough + trim', role: 'electrician', category: 'other', sub: true, params: { perLight: 0.35, perRec: 0.3, perSwitch: 0.4, perBreakerSet: 3, circuitsPerSet: 4 }, note: 'per light / receptacle / switch / breaker set' },
  { id: 'plumbing', name: 'Plumbing rough + finish', role: 'plumber', category: 'other', sub: true, params: { perFixture: 8, fixed: 4 }, note: 'h per fixture + fixed' },
  { id: 'hvac', name: 'HVAC trim / registers', role: 'hvac', category: 'other', sub: true, params: { fixed: 8, sqftDiv: 200 }, note: 'fixed + sq ft / divisor' },
  { id: 'dwHang', name: 'Drywall hang (walls)', role: 'handyman', category: 'drywall', params: { perSqft: 0.018 }, note: 'h per wall sq ft' },
  { id: 'dwMud', name: 'Mudding 3 coats (walls)', role: 'handyman', category: 'drywall', params: { perSqft: 0.03 }, note: 'h per wall sq ft' },
  { id: 'dwSand', name: 'Sanding (walls)', role: 'handyman', category: 'drywall', params: { perSqft: 0.012 }, note: 'h per wall sq ft' },
  { id: 'ceiling', name: 'Ceiling drywall / mud / sand', role: 'handyman', category: 'drywall', params: { perSqft: 0.07 }, note: 'h per ceiling sq ft (skipped if builder-finished)' },
  { id: 'paint', name: 'Priming + paint', role: 'handyman', category: 'paint', params: { perSqft: 0.015 }, note: 'h per sq ft wall + ceiling' },
  { id: 'flooring', name: 'Flooring', role: 'handyman', category: 'other', params: { perSqft: 0.03 }, note: 'h per sq ft' },
  { id: 'doors', name: 'Doors', role: 'handyman', category: 'other', params: { perDoor: 5 }, note: 'h per door' },
  { id: 'trim', name: 'Trim / baseboard', role: 'handyman', category: 'other', params: { perLf: 0.05 }, note: 'h per LF' },
  { id: 'bath', name: 'Bath finish', role: 'handyman', category: 'other', params: { full: 60, half: 20 }, note: 'h per full / half bath' },
  { id: 'bar', name: 'Bar', role: 'handyman', category: 'other', params: { dry: 16, wet: 28 }, note: 'h dry / wet' },
  { id: 'media', name: 'Media room finish', role: 'handyman', category: 'other', params: { fixed: 30, perRow: 5 }, note: 'fixed + h per row' },
  { id: 'trimout', name: 'Fixture trim-out', role: 'handyman', category: 'other', params: { perSqft: 0.008 }, note: 'h per sq ft' },
  { id: 'punch', name: 'Punch list + cleanup', role: 'handyman', category: 'other', params: { perSqft: 0.015 }, note: 'h per sq ft' },
  { id: 'coord', name: 'Supply runs + coordination', role: 'handyman', category: 'other', params: { perSqft: 0.025 }, note: 'h per sq ft' },
];

export const DEFAULT_BUSINESS = {
  approvedLabor: null as number | null,
  agreedTotal: null as number | null,
  agreedLabor: null as number | null,
  agreedMaterials: null as number | null,
  markupMaterials: 10, overhead: 10, profit: 10, contingency: 5, minCharge: 2500, depositPct: 30,
  schedule: [
    { label: 'Rough-ins passed', pct: 30 },
    { label: 'Drywall hung & taped', pct: 30 },
    { label: 'Final completion', pct: 10 },
  ],
};
export const DEFAULT_HOURS_PER_DAY = 8;
export const DEFAULT_CREW = 2;
export const DAYS_PER_WEEK = 5;
