import { describe, expect, it } from 'vitest';
import seed from '../data/catalog.seed.json';
import { estimate, jobInputs, newProject, sampleInputs, defaultInputs, qtyToBuy, type CatalogItem, type Inputs, type JobType, type Project } from './index';

const catalog = seed as CatalogItem[];
const mk = (patch: (i: Inputs) => void, p?: (p: Project) => void) => {
  const i = sampleInputs();
  patch(i);
  const proj = newProject({}, i);
  p?.(proj);
  return estimate(proj, catalog);
};
const line = (e: ReturnType<typeof estimate>, key: string) => e.lines.find((l) => l.id === key);
const within = (actual: number, expected: number, tol = 0.05) => expect(Math.abs(actual - expected) / expected).toBeLessThanOrEqual(tol);

describe('golden: 1,350 sq ft sample from Basement_Material_List.xlsx', () => {
  const e = estimate(newProject({}, sampleInputs()), catalog);
  it('framing', () => {
    within(line(e, 'stud_92')!.qtyNeeded, 235);
    within(line(e, 'pt_plate')!.qtyNeeded, 30);
    expect(line(e, 'top_plate')!.qtyNeeded).toBe(31);
    expect(line(e, 'header_2x6')!.qtyNeeded).toBe(5);
    expect(line(e, 'nails_3in')!.qtyToBuy).toBe(1);
    expect(line(e, 'pins_22')!.qtyToBuy).toBe(2);
  });
  it('drywall', () => {
    expect(line(e, 'dw_wall_8')!.qtyNeeded + line(e, 'dw_mr_8')!.qtyNeeded).toBe(82);
    expect(line(e, 'dw_wall_8')!.qtyNeeded).toBe(74);
    expect(line(e, 'dw_mr_8')!.qtyNeeded).toBe(8);
    expect(line(e, 'dw_ceil_12')!.qtyNeeded).toBe(29);
    expect(line(e, 'corner_bead')!.qtyNeeded).toBe(24);
  });
  it('electrical', () => {
    within(e.ctx.lights, 36);
    within(e.ctx.receptacles, 40);
    expect(line(e, 'recessed_12pk')!.qtyNeeded).toBe(3);
    expect(line(e, 'romex_14_2')!.qtyNeeded).toBe(3);
    expect(line(e, 'romex_14_3')).toBeUndefined();
  });
  it('flooring and doors', () => {
    const fl = e.lines.find((l) => l.id.startsWith('lvp_'))!;
    within(fl.qtyNeeded, 1250);
    within(fl.qtyToBuy, 1250);
    expect(e.ctx.doors).toBe(5);
    expect(line(e, 'door_30')!.qtyNeeded).toBe(4);
    expect(line(e, 'door_36')!.qtyNeeded).toBe(1);
  });
  it('has no tools, rentals or PPE lines', () => {
    expect(e.lines.some((l) => /screw gun|respirator|glasses|knee pads|panel lift/i.test(l.name))).toBe(false);
  });
  it('every line has a reason and search links', () => {
    for (const l of e.lines) {
      expect(l.reason.length).toBeGreaterThan(3);
      expect(l.hdUrl).toMatch(/^https:\/\/www\.homedepot\.com\/s\//);
      expect(l.lowesUrl).toMatch(/^https:\/\/www\.lowes\.com\/search\?searchTerm=/);
    }
  });
});

describe('engine behaviours', () => {
  it('builder-finished ceiling removes ALL ceiling lines and ceiling labor', () => {
    const e = mk((i) => { i.builderCeilingFinished = true; });
    expect(e.lines.filter((l) => l.section === 3)).toHaveLength(0);
    expect(e.labor.rows.find((r) => r.id === 'ceiling')).toBeUndefined();
    const withCeil = mk(() => {});
    expect(withCeil.lines.filter((l) => l.section === 3).length).toBeGreaterThan(0);
    // paint labor stays unless ceiling-needs-paint is unticked
    const p1 = e.labor.rows.find((r) => r.id === 'paint')!.baseHours;
    const p2 = mk((i) => { i.builderCeilingFinished = true; i.ceilingNeedsPaint = false; }).labor.rows.find((r) => r.id === 'paint')!.baseHours;
    expect(p1).toBeGreaterThan(p2);
  });
  it('half bath vs full bath', () => {
    const full = mk((i) => { i.fullBaths = 1; i.halfBaths = 0; });
    const half = mk((i) => { i.fullBaths = 0; i.halfBaths = 1; });
    expect(line(full, 'dw_mr_8')!.qtyNeeded).toBe(8);
    expect(line(half, 'dw_mr_8')!.qtyNeeded).toBe(4);
    expect(line(full, 'shower_valve')).toBeDefined();
    expect(line(half, 'shower_valve')).toBeUndefined();
    expect(line(half, 'bath_fan')!.qtyNeeded).toBe(1);
  });
  it('no media room removes media lines and the 36 in. door', () => {
    const e = mk((i) => { i.media.enabled = false; });
    expect(line(e, 'cat6')).toBeUndefined();
    expect(line(e, 'door_36')).toBeUndefined();
    expect(e.lines.filter((l) => l.section === 12)).toHaveLength(0);
    expect(e.ctx.doors36).toBe(0);
  });
  it('no bar removes bar lines and the bar circuit', () => {
    const bar = mk(() => {});
    const none = mk((i) => { i.bar = 'none'; });
    expect(none.lines.filter((l) => l.section === 11)).toHaveLength(0);
    expect(none.ctx.recCircuits).toBe(bar.ctx.recCircuits - 1);
    expect(line(none, 'pex_half_red')!.qtyNeeded).toBeLessThanOrEqual(line(bar, 'pex_half_red')!.qtyNeeded);
  });
  it('dry bar has no sink; wet bar does', () => {
    expect(line(mk((i) => { i.bar = 'dry'; }), 'bar_sink')).toBeUndefined();
    expect(line(mk((i) => { i.bar = 'wet'; }), 'bar_sink')).toBeDefined();
  });
  it('12 ft wall sheets use fewer sheets; stud length follows ceiling height', () => {
    const e12 = mk((i) => { i.wallSheetLen = 12; });
    expect(line(e12, 'dw_wall_8')).toBeUndefined();
    expect(line(e12, 'dw_wall_12')!.qtyNeeded + line(e12, 'dw_mr_12')!.qtyNeeded).toBe(55);
    expect(line(mk((i) => { i.ceilingHeight = 9; }), 'stud_104')).toBeDefined();
    expect(line(mk((i) => { i.ceilingHeight = 10; }), 'stud_116')).toBeDefined();
    expect(line(mk((i) => { i.ceilingHeight = 8; }), 'stud_92')).toBeDefined();
  });
  it('24 in. joists switch to 5/8 in. ceiling board', () => {
    const e = mk((i) => { i.adv.joistSpacing = 24; });
    expect(line(e, 'dw_ceil_12')).toBeUndefined();
    expect(line(e, 'dw_ceil58_12')).toBeDefined();
  });
  it('rounding: Qty to Buy = ROUNDUP(needed x (1+buffer))', () => {
    expect(qtyToBuy(10, 0.15)).toBe(12);
    expect(qtyToBuy(10, 0)).toBe(10);
    expect(qtyToBuy(1, 1)).toBe(2);
    expect(qtyToBuy(1239.7, 0, 20)).toBe(1240);
    const e = mk(() => {});
    for (const l of e.lines) {
      if (!l.pack) expect(l.qtyToBuy).toBe(Math.ceil(l.qtyNeeded * (1 + l.buffer) - 1e-9));
      expect(Number.isInteger(l.qtyToBuy) || !!l.pack).toBe(true);
      expect(l.costToBuy).toBeCloseTo(l.qtyToBuy * l.price, 6);
      expect(l.costIfReturned).toBeCloseTo(l.qtyNeeded * l.price, 6);
    }
  });
  it('Include = N excludes the line from totals', () => {
    const base = mk(() => {});
    const l = line(base, 'door_30')!;
    const e = mk(() => {}, (p) => { p.overrides.door_30 = { include: false }; });
    expect(line(e, 'door_30')!.include).toBe(false);
    expect(base.totals.taxableBuy - e.totals.taxableBuy).toBeCloseTo(l.costToBuy, 6);
  });
  it('permits/dumpster are non-taxable', () => {
    const e = mk(() => {});
    expect(line(e, 'permit_allow')!.taxable).toBe(false);
    expect(line(e, 'permit_allow')!.costToBuy).toBeCloseTo(1350 * 1.5, 6);
    expect(e.totals.tax).toBeCloseTo(e.totals.taxableBuy * 0.08, 6);
  });
  it('perimeter treatment none/framed zeroes perimeter framing and wall drywall term', () => {
    const e = mk((i) => { i.perimTreatment = 'none'; });
    expect(e.ctx.wallArea).toBe(2 * 80 * 8);
    expect(e.ctx.LF).toBe(80);
    expect(line(e, 'insul_batts')).toBeUndefined();
  });
  it('flooring options: LVP width/source, laminate fallback', () => {
    const a = mk((i) => { i.flooring = { type: 'lvp', width: 13, source: 'bestlaminate' }; });
    expect(line(a, 'lvp_bestlaminate_13')).toBeDefined();
    expect(a.lines.filter((l) => l.id.startsWith('lvp_'))).toHaveLength(1);
    expect(line(a, 'lvp_bestlaminate_13')!.storeUrl).toMatch(/bestlaminate/);
    expect(line(mk((i) => { i.flooring = { type: 'laminate', width: 9, source: 'costco' }; }), 'laminate')).toBeDefined();
  });
  it('ready-made bar options replace custom cabinets', () => {
    const e = mk((i) => { i.barSource = 'bar_rm_costco'; });
    expect(line(e, 'bar_rm_costco')!.qtyNeeded).toBe(2);
    expect(line(e, 'bar_cabinet')).toBeUndefined();
    expect(line(e, 'bar_rm_costco')!.storeUrl).toMatch(/costco\.com/);
  });
  it('optional media equipment only when media on and switched on', () => {
    expect(mk(() => {}).lines.some((l) => l.id.startsWith('eq_'))).toBe(false);
    const e = mk((i) => { i.equipment.projector.on = true; i.equipment.speakers.on = true; });
    expect(line(e, 'eq_projector')!.qtyNeeded).toBe(1);
    expect(line(e, 'eq_speakers')!.qtyNeeded).toBe(7);
    expect(mk((i) => { i.media.enabled = false; i.equipment.projector.on = true; }).lines.some((l) => l.id.startsWith('eq_'))).toBe(false);
  });
  it('buffer policy: capped, none on small quantities, no 50% anywhere; no double-counted boxes', () => {
    const e = mk(() => {});
    for (const l of e.lines) { expect(l.buffer).toBeLessThanOrEqual(0.15); if (l.qtyNeeded < 10) expect(l.buffer).toBe(0); }
    expect(line(e, 'box_1g')!.qtyNeeded + 2 * line(e, 'box_2g')!.qtyNeeded).toBe(e.ctx.receptacles + e.ctx.devices);
  });
  it('approved labor replaces estimated labor and subs', () => {
    const e = mk(() => {}, (p) => { p.business.approvedLabor = 20000; });
    expect(e.summary.labor).toBe(20000);
    expect(e.summary.subs).toBe(0);
  });
  it('legacy agreed total: materials stay as quoted, the rest becomes the agreed labor price', () => {
    const q = mk(() => {}).summary;
    const e = mk(() => {}, (p) => {
      p.business.agreedTotal = 50000;
      p.changeOrders.push({ id: 'c', description: 'x', hours: 0, materials: 0, price: 1000, approved: true, date: '' });
    }).summary;
    expect(e.agreed).toBe(true);
    expect(e.grand).toBe(51000);
    expect(e.discount).toBeCloseTo(e.quoted - 51000, 6);
    expect(e.quoted).toBeCloseTo(q.quoted + 1000, 6);
    expect(e.schedule[0].amount).toBeCloseTo(51000 * 0.3, 6);
    expect(e.client.materials + e.client.labor + e.client.changeOrders).toBeCloseTo(51000, 4);
    expect(e.materialsFinal).toBeCloseTo(e.materialsPrice, 6);
    expect(e.laborFinal).toBeCloseTo(50000 - e.materialsPrice, 6);
    expect(e.netProfit).toBeCloseTo(e.profit + e.materialsMarkup + e.minChargeAdj - e.discount, 6);
  });
  it('labor and materials are priced separately and can be agreed separately', () => {
    const q = mk(() => {}).summary;
    // overhead / profit / contingency apply to the labor side only; materials carry tax + markup
    expect(q.laborPrice).toBeCloseTo(Math.max(q.laborBase + q.overhead + q.profit + q.contingency, 2500), 6);
    expect(q.overhead).toBeCloseTo((q.labor + q.subs + q.permits) * 0.1, 6);
    expect(q.materialsPrice).toBeCloseTo(q.materialsBuy + q.tax + q.materialsMarkup, 6);
    expect(q.grand).toBeCloseTo(q.laborPrice + q.materialsPrice, 6);
    const e = mk(() => {}, (p) => { p.business.agreedLabor = 30000; p.business.agreedMaterials = 15000; }).summary;
    expect(e.grand).toBe(45000);
    expect(e.laborDiscount).toBeCloseTo(q.laborPrice - 30000, 6);
    expect(e.materialsDiscount).toBeCloseTo(q.materialsPrice - 15000, 6);
    // agreed materials are ignored when the homeowner buys them
    const lo = mk((i) => { i.materialsIncluded = false; }, (p) => { p.business.agreedLabor = 30000; p.business.agreedMaterials = 15000; }).summary;
    expect(lo.grand).toBe(30000);
  });
  it('project labor rates override the global rate for that role only', () => {
    const t = mk(() => {});
    const r = mk(() => {}, (p) => { p.labor.rates = { handyman: 80 }; });
    const fr = r.labor.rows.find((x) => x.id === 'framing')!;
    expect(fr.rate).toBe(80);
    expect(fr.cost).toBeCloseTo(t.labor.rows.find((x) => x.id === 'framing')!.hours * 80, 6);
    expect(r.labor.subs).toBeCloseTo(t.labor.subs, 6);
  });
  it('removed auto lines disappear from totals and are listed for restore', () => {
    const t = mk(() => {});
    const stud = line(t, 'stud_92')!;
    const r = mk(() => {}, (p) => { p.overrides.stud_92 = { removed: true }; });
    expect(line(r, 'stud_92')).toBeUndefined();
    expect(r.removed.map((x) => x.id)).toEqual(['stud_92']);
    expect(r.totals.taxableBuy).toBeCloseTo(t.totals.taxableBuy - stud.costToBuy, 6);
  });
  it('section names have no numeric index', () => {
    expect(mk(() => {}).lines.every((l) => !/^\d/.test(l.sectionLabel))).toBe(true);
  });
  it('laminate with no attached pad adds underlayment; carpet media swaps flooring', () => {
    expect(line(mk((i) => { i.adv.laminateAttachedPad = false; }), 'underlayment')).toBeDefined();
    expect(line(mk(() => {}), 'underlayment')).toBeUndefined();
    const c = mk((i) => { i.media.floor = 'carpet'; });
    expect(line(c, 'carpet_tile')!.qtyNeeded).toBeCloseTo(330, 6);
    expect(line(c, 'carpet_glue')!.qtyNeeded).toBe(1);
    expect(c.ctx.floorArea).toBe(1350 - 48 - 175 - 300);
  });
  it('soundproofing and risers', () => {
    const e = mk((i) => { i.media.soundproof = true; i.media.rows = 3; });
    expect(line(e, 'snd_drywall')!.qtyNeeded).toBe(Math.ceil((2 * 35 * 8) / 32));
    expect(line(e, 'riser_ply')!.qtyNeeded).toBe(2 * Math.ceil((15 * 4) / 32));
    expect(line(mk((i) => { i.media.rows = 1; }), 'riser_joist')).toBeUndefined();
  });
  it('labor scenarios and assist reduce/scale hours; flat price overrides cost', () => {
    const t = mk(() => {});
    const hi = mk(() => {}, (p) => { p.labor.scenario = 'high'; });
    expect(hi.labor.totalHours).toBeCloseTo(t.labor.totalHours * 1.25, 6);
    const assist = mk(() => {}, (p) => { p.labor.assistPct = 100; });
    expect(assist.labor.rows.find((r) => r.id === 'framing')!.hours).toBeCloseTo(t.labor.rows.find((r) => r.id === 'framing')!.hours * 0.7, 6);
    const flat = mk(() => {}, (p) => { p.labor.taskOverrides.electrical = { flat: 5000 }; });
    expect(flat.labor.subs).toBeGreaterThan(5000 - 1);
  });
  it('summary adds up and respects minimum charge', () => {
    const e = mk(() => {});
    const s = e.summary;
    expect(s.grand).toBeCloseTo(s.subtotal + s.minChargeAdj, 6);
    expect(s.client.materials + s.client.labor + s.client.changeOrders).toBeCloseTo(s.grand, 4);
    const tiny = estimate(newProject({ business: { ...newProject().business, minCharge: 1e9 } }, { ...defaultInputs(), sqft: 100 }), catalog);
    expect(tiny.summary.laborPrice).toBe(1e9);
    expect(tiny.summary.grand).toBeCloseTo(1e9 + tiny.summary.materialsPrice, 4);
  });
  it('labor-only quote excludes materials from the price but keeps the list for the client', () => {
    const full = mk(() => {});
    const lo = mk((i) => { i.materialsIncluded = false; });
    const s = lo.summary;
    expect(s.materialsIncluded).toBe(false);
    expect(s.materialsBuy + s.tax + s.materialsMarkup + s.client.materials).toBe(0);
    expect(s.clientMaterials).toBeCloseTo(full.totals.taxableBuy + full.totals.tax, 6);
    expect(s.permits).toBeCloseTo(full.summary.permits, 6);
    expect(s.labor).toBeCloseTo(full.summary.labor, 6);
    expect(s.grand).toBeLessThan(full.summary.grand);
    expect(s.client.labor + s.client.changeOrders).toBeCloseTo(s.grand, 4);
    expect(lo.lines.filter((l) => l.include).length).toBe(full.lines.filter((l) => l.include).length);
    expect(full.summary.clientMaterials).toBe(0);
  });
});

describe('item-based jobs', () => {
  const job = (t: JobType, items: Record<string, number>, included = true, p?: (p: Project) => void) => {
    const i = jobInputs(t, included);
    i.job.items = items;
    const proj = newProject({}, i);
    p?.(proj);
    return estimate(proj, catalog);
  };
  it('painting: paint gallons and hours scale with area and coats; no basement lines', () => {
    const e = job('painting', { walls: 700, ceilings: 350 });
    expect(line(e, 'pn_wall')!.qtyNeeded).toBe(4); // 700 sf x 2 coats / 350
    expect(line(e, 'pn_ceiling')!.qtyNeeded).toBe(2);
    expect(line(e, 'stud_92')).toBeUndefined();
    expect(e.lines.every((l) => l.section === 20)).toBe(true);
    expect(e.labor.rows.find((r) => r.id === 'job:walls')!.hours).toBeCloseTo(700 * 0.012, 6);
    const three = job('painting', { walls: 700 }, true, (p) => { p.inputs.job.coats = 3; });
    expect(line(three, 'pn_wall')!.qtyNeeded).toBe(6);
    expect(three.labor.rows.find((r) => r.id === 'job:walls')!.hours).toBeCloseTo(700 * 0.012 * 1.5, 6);
  });
  it('plumbing: labor per item plus setup, materials per item, small-job business defaults', () => {
    const e = job('plumbing', { toilet: 2, faucet: 1 });
    expect(e.labor.rows.map((r) => r.id)).toEqual(['job:setup', 'job:faucet', 'job:toilet']);
    expect(e.labor.totalHours).toBeCloseTo(1 + 1.5 + 4, 6);
    expect(line(e, 'pl_wax')!.qtyNeeded).toBe(2);
    expect(line(e, 'pl_supply')!.qtyNeeded).toBe(2);
    expect(line(e, 'pl_putty')!.qtyNeeded).toBe(1);
    expect(e.summary.laborPrice).toBeGreaterThanOrEqual(150);
    expect(e.summary.costPerSqft).toBe(0);
    expect(e.codeNotes).toEqual([]);
  });
  it('homeowner-supplied materials: list kept, materials price 0, labor unchanged', () => {
    const sup = job('camera', { poe: 4, nvr: 1 });
    const own = job('camera', { poe: 4, nvr: 1 }, false);
    expect(line(own, 'cam_cat6')!.qtyNeeded).toBe(300);
    expect(own.summary.materialsPrice).toBe(0);
    expect(own.summary.clientMaterials).toBeCloseTo(sup.totals.taxableBuy + sup.totals.tax, 6);
    expect(own.summary.laborPrice).toBeCloseTo(sup.summary.laborPrice, 6);
    expect(sup.summary.grand).toBeCloseTo(sup.summary.laborPrice + sup.summary.materialsPrice, 6);
  });
  it('empty job only charges the minimum; custom labor tasks add to any job', () => {
    const e = job('general', {});
    expect(e.labor.rows).toEqual([]);
    expect(e.summary.grand).toBe(150);
    const c = job('general', {}, true, (p) => { p.labor.customTasks = [{ id: 'x', name: 'Fence repair', hours: 4, role: 'handyman' }, { id: 'y', name: 'Haul', hours: 0, role: 'helper', flat: 80 }]; });
    expect(c.labor.labor).toBeCloseTo(4 * 55 + 80, 6);
    expect(c.labor.rows.every((r) => r.custom)).toBe(true);
  });
});
