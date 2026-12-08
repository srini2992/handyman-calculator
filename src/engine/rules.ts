import { BAR_OPTIONS, CFG, EQUIPMENT } from './config';
import { cl, type Ctx } from './derive';

export interface RuleResult { qty: number; reason: string; price?: number; pack?: number }
export type Rule = (c: Ctx) => RuleResult | null;

const n = (x: number, d = 0) => x.toLocaleString('en-US', { maximumFractionDigits: d });
const r = (qty: number, reason: string, extra: Partial<RuleResult> = {}): RuleResult | null => (qty > 0 ? { qty, reason, ...extra } : null);

const R: Record<string, Rule> = {};
const def = (key: string, rule: Rule) => { R[key] = rule; };

/* ---------------- 1 FRAMING ---------------- */
for (const s of CFG.studLengths) {
  def(s.key, (c) => c.studKey === s.key
    ? r(c.studs, `Studs ${s.label} @ ${c.sp} in. OC: perimeter ${n(c.LbFrame)} ft + partitions ${n(c.Li)} ft, plus 4 per door (${c.doors} doors), corners/ends for ${c.roomCount} rooms, +6`)
    : null);
}
const plateLF = (c: Ctx) => c.LF - CFG.doorBlockingFt * c.doors;
def('pt_plate', (c) => r(c.LF > 0 ? cl(plateLF(c) / 8) + 1 : 0, `PT bottom plate: (${n(c.LF)} LF - ${CFG.doorBlockingFt} ft x ${c.doors} doors) / 8 ft + 1 (IRC R317.1)`));
def('top_plate', (c) => r(cl((2 * c.LF) / 16), `Double top plate: 2 x ${n(c.LF)} LF / 16 ft boards`));
def('header_2x6', (c) => r(c.doors, `One 2x6x8 per door opening: ${c.doors} doors`));
def('blocking', (c) => r(cl(c.LF / CFG.blockingFtSpacing), `Blocking/fireblock/cripples: ${n(c.LF)} LF / ${CFG.blockingFtSpacing} ft`));
def('nails_3in', (c) => r(cl((c.studs * CFG.nailsPerStud) / CFG.nailBox), `${c.studs} studs x ${CFG.nailsPerStud} nails / ${n(CFG.nailBox)} per box`));
const pinNeed = (c: Ctx) => cl(Math.max(0, cl(plateLF(c) * CFG.pinsPerFt)) / CFG.pinBox);
def('pins_22', (c) => r(pinNeed(c), `Slab anchors: ${n(plateLF(c))} ft x ${CFG.pinsPerFt} pins/ft / 100`));
def('loads_22', (c) => r(pinNeed(c), 'One powder load per pin'));
def('sill_seal', (c) => r(cl(c.LF / CFG.sillRollFt), `Sill sealer: ${n(c.LF)} ft / ${CFG.sillRollFt} ft roll`));
def('fireblock_foam', (c) => r(cl(c.LF / CFG.fireblockFtPerCan), `Fireblock foam: ${n(c.LF)} LF / ${CFG.fireblockFtPerCan} ft per can`));
def('acoustic_sealant', (c) => r(cl(c.Li / CFG.acousticFtPerTube), `Acoustical sealant: ${n(c.Li)} ft partitions / ${CFG.acousticFtPerTube} ft per tube`));
def('constr_adhesive', (c) => r(cl(c.S / CFG.adhesiveSqftPerTube), `Adhesive: ${n(c.S)} sq ft / ${CFG.adhesiveSqftPerTube}`));

/* ---------------- 2 DRYWALL WALLS ---------------- */
const wallSheetArea = (c: Ctx) => CFG.sheetSqft[c.i.wallSheetLen];
const wallSheets = (c: Ctx) => cl(c.wallArea / wallSheetArea(c));
const mrSheets = (c: Ctx) => Math.min(wallSheets(c), cl((CFG.sheetSqft[8] * (CFG.mrSheetsFull * c.full + CFG.mrSheetsHalf * c.half)) / wallSheetArea(c)));
const wallReason = (c: Ctx) => `Walls: ${c.furred ? `${n(c.Lb)} ft x ${c.Hb} ft + ` : ''}2 x ${n(c.Li)} ft x ${c.Hc} ft = ${n(c.wallArea)} sq ft / ${wallSheetArea(c)} = ${wallSheets(c)} sheets`;
for (const len of [8, 12]) {
  def(`dw_wall_${len}`, (c) => c.i.wallSheetLen === len ? r(wallSheets(c) - mrSheets(c), `${wallReason(c)} (minus ${mrSheets(c)} mold-tough)`) : null);
  def(`dw_mr_${len}`, (c) => c.i.wallSheetLen === len ? r(mrSheets(c), `Bath walls outside shower: 8 per full + 4 per half bath (${c.full} full, ${c.half} half)`) : null);
}
def('dw_screws', (c) => r(cl((wallSheets(c) * wallSheetArea(c)) / CFG.screwsPerBox), `~32 screws per 32 sq ft: ${wallSheets(c)} sheets (${n(wallSheets(c) * wallSheetArea(c))} sq ft) / 1,000 per box`));
def('dw_tape', (c) => r(cl((c.wallArea * CFG.tapeFtPerSqft) / CFG.tapeRollFt), `Tape: ${n(c.wallArea)} sq ft x ${CFG.tapeFtPerSqft} ft/sq ft / 500 ft roll`));
def('dw_mud', (c) => r(cl(c.wallArea / CFG.mudSqftPerGal / CFG.mudBucketGal), `Mud: ${n(c.wallArea)} sq ft / ${CFG.mudSqftPerGal} sq ft per gal / ${CFG.mudBucketGal} gal bucket`));
def('dw_setting', (c) => r(cl(c.wallArea / CFG.settingSqftPerBag), `Setting compound: ${n(c.wallArea)} sq ft / ${CFG.settingSqftPerBag}`));
def('corner_bead', (c) => c.wallArea > 0 ? r(CFG.cornerBead.perDoor * c.doors + CFG.cornerBead.perRoom * c.roomCount + CFG.cornerBead.base, `2 x ${c.doors} doors + 3 x ${c.roomCount} rooms + 5`) : null);

/* ---------------- 3 DRYWALL CEILING (skipped if builder finished) ---------------- */
const ceilSheetArea = (c: Ctx) => CFG.sheetSqft[c.i.ceilingSheetLen];
const ceilSheets = (c: Ctx) => cl(c.S / ceilSheetArea(c));
const ceil24 = (c: Ctx) => c.i.adv.joistSpacing === 24;
for (const len of [8, 12]) {
  def(`dw_ceil_${len}`, (c) => c.hasCeiling && !ceil24(c) && c.i.ceilingSheetLen === len ? r(ceilSheets(c), `Ceiling: ${n(c.S)} sq ft / ${ceilSheetArea(c)} = ${ceilSheets(c)} sheets (4x${len})`) : null);
  def(`dw_ceil58_${len}`, (c) => c.hasCeiling && ceil24(c) && c.i.ceilingSheetLen === len ? r(ceilSheets(c), `Ceiling 5/8 in. (24 in. OC joists): ${n(c.S)} sq ft / ${ceilSheetArea(c)} = ${ceilSheets(c)} sheets`) : null);
}
const ceilSheetsAny = (c: Ctx) => ceilSheets(c);
def('dwc_screws', (c) => c.hasCeiling ? r(cl((ceilSheetsAny(c) * CFG.ceiling.screwsPerSheet) / CFG.screwsPerBox), `${ceilSheetsAny(c)} sheets x ${CFG.ceiling.screwsPerSheet} screws / 1,000`) : null);
def('dwc_tape', (c) => c.hasCeiling ? r(cl((c.S * CFG.ceiling.tapeFtPerSqft) / CFG.tapeRollFt), `${n(c.S)} sq ft x ${CFG.ceiling.tapeFtPerSqft} ft / 500`) : null);
def('dwc_mud', (c) => c.hasCeiling ? r(cl(c.S / CFG.ceiling.mudSqftPerGal / CFG.mudBucketGal), `${n(c.S)} sq ft / ${CFG.ceiling.mudSqftPerGal} / ${CFG.mudBucketGal} gal`) : null);

/* ---------------- 4 ELECTRICAL ---------------- */
def('romex_14_2', (c) => r(cl(c.cable142 / CFG.cable.rollFt), `Lights ${c.lights} x ${CFG.cable.lightFt} ft + ${CFG.cable.bathFt} ft x ${c.full + c.half} baths = ${n(c.cable142)} ft / 250`));
def('romex_12_2', (c) => r(cl(c.cable122 / CFG.cable.rollFt), `${c.recCircuits} receptacle circuits x ${CFG.cable.recCircuitFt} ft = ${n(c.cable122)} ft / 250. Return an uncut roll`));
def('recessed_12pk', (c) => r(cl(c.lights / CFG.lights.packSize), `${c.lights} lights (media ${c.mediaLights}, baths ${3 * c.full + 2 * c.half}, rest ${c.otherLights - 3 * c.full - 2 * c.half}) / 12 per pack`));
const twoGang = (c: Ctx) => cl(c.devices / CFG.deviceBoxPackSize);
const oneGang = (c: Ctx) => c.receptacles + c.devices - 2 * twoGang(c);
def('box_1g', (c) => r(oneGang(c), `${c.receptacles} receptacles + ${c.devices} devices - ${2 * twoGang(c)} devices in two-gang boxes`));
def('box_2g', (c) => r(twoGang(c), `Switch banks: ${c.devices} devices / 10 (2 devices each)`));
def('box_4sq', () => r(CFG.junctionBoxes, 'Accessible junction boxes (no buried splices)'));
def('box_round', (c) => r(cl(c.S / CFG.smokeSqft) + c.full + c.half + 2, `Alarms ${cl(c.S / CFG.smokeSqft)} + fans ${c.full + c.half} + 2 spare`));
def('tr_recep_10pk', (c) => r(cl(Math.max(0, c.receptacles - c.recCircuits) / 10), `(${c.receptacles} receptacles - ${c.recCircuits} GFCI heads) / 10`));
def('gfci_20', (c) => r(c.recCircuits + 1, `First receptacle on each of ${c.recCircuits} circuits + 1 spare`));
def('sw_single', (c) => r(c.singlePole, `${c.full} + ${c.half} baths + ${c.stor > 0 ? 1 : 0} storage + 1`));
def('sw_3way', (c) => r(c.threeWay, 'Two 3-way pairs (stairs/hall)'));
def('dimmer', (c) => r(c.dimmers, `Media ${c.mediaOn ? CFG.dimmersMedia : 0} + other lights ${c.otherLights} / 8`));
def('plate_1g_10pk', (c) => r(cl(oneGang(c) / 10), `${oneGang(c)} single-gang plates / 10`));
def('plate_2g', (c) => r(twoGang(c), 'One per two-gang box'));
def('afci_15', (c) => r(c.lightCircuits, `One per lighting circuit: ${c.lightCircuits}`));
def('afci_20', (c) => r(Math.max(0, c.recCircuits - (c.full + c.half)), `${c.recCircuits} receptacle circuits - ${c.full + c.half} bath GFCI-only circuits`));
def('smoke_co', (c) => r(cl(c.S / CFG.smokeSqft), `${n(c.S)} sq ft / ${CFG.smokeSqft}`));
const fans = (c: Ctx) => c.full + c.half;
def('bath_fan', (c) => r(fans(c), 'One 80 CFM fan per bathroom'));
def('fan_duct', (c) => r(fans(c), 'Duct kit per fan'));
def('fan_cap', (c) => r(fans(c), 'Wall cap per fan'));
def('duct_clamps', (c) => r(fans(c), 'Clamps/tape per fan'));
const cableFt = (c: Ctx) => c.cable142 + c.cable122;
def('staples', (c) => r(cl((cableFt(c) * CFG.staples.perFt) / CFG.staples.pack), `${n(cableFt(c))} ft cable x ${CFG.staples.perFt} staples/ft / 50`));
def('nail_plates', (c) => r(cl(c.S / CFG.nailPlateSqft), `${n(c.S)} sq ft / ${CFG.nailPlateSqft}`));
def('nm_connectors', (c) => r(cl(c.S / CFG.wireNutSqft), 'Cable clamps at metal boxes and panel'));
def('wire_nuts', (c) => r(cl(c.S / CFG.wireNutSqft), `${n(c.S)} sq ft / ${CFG.wireNutSqft}`));
def('tape_ties', () => r(1, 'Tape and ties'));
def('subpanel_100', (c) => c.i.adv.newSubpanel ? r(1, 'Subpanel flagged on Inputs') : null);
def('feeder_allow', (c) => c.i.adv.newSubpanel ? r(CFG.subpanelFeederFt, `Feeder allowance ${CFG.subpanelFeederFt} ft`) : null);

/* ---------------- 5 LOW VOLTAGE ---------------- */
const mediaOnly = (reason: string, q = () => 1): Rule => (c) => c.mediaOn ? r(q(), reason) : null;
def('cat6', mediaOnly('Network/projector control runs'));
def('spk_wire', (c) => c.mediaOn ? r(c.rows <= CFG.media.speakerRowsForExtraRoll ? 1 : 2, `Speaker wire: ${c.rows} seating row(s)`) : null);
def('hdmi', mediaOnly('Receiver to projector'));
def('ent', mediaOnly('Future-proof raceway'));
def('lv_brackets', mediaOnly('LV mounting brackets'));
def('keystone', mediaOnly('Keystone jacks'));
def('sub_cable', mediaOnly('Subwoofer cable'));

/* ---------------- 6 PEX ---------------- */
const P = CFG.pex;
const redFt = (c: Ctx) => (P.redShower * c.shower + P.redLav * c.lav + P.redBar * c.barSink) * P.redWaste;
const blueFt = (c: Ctx) => (P.blueShower * c.shower + P.blueLav * c.lav + P.blueToilet * c.toilet + P.blueBar * c.barSink) * P.blueWaste;
const coils = (ft: number) => Math.max(1, cl(ft / P.coilFt));
const hasPl = (c: Ctx) => c.fixtures > 0;
const x2 = (c: Ctx) => (c.barSink ? 2 : 1);
const f = (c: Ctx) => c.fixtures;
const run = (c: Ctx) => c.i.adv.plumbingRunFt;
def('pex_half_red', (c) => hasPl(c) ? r(coils(redFt(c)), `Hot branches: (${P.redShower}x${c.shower} + ${P.redLav}x${c.lav} + ${P.redBar}x${c.barSink}) x ${P.redWaste} = ${n(redFt(c))} ft`) : null);
def('pex_half_blue', (c) => hasPl(c) ? r(coils(blueFt(c)), `Cold branches: ${n(blueFt(c))} ft / 100`) : null);
def('pex_3q_red', (c) => hasPl(c) ? r(cl((run(c) * P.trunkWaste) / P.coilFt), `Trunk: ${run(c)} ft x ${P.trunkWaste} / 100`) : null);
def('pex_3q_blue', (c) => hasPl(c) ? r(cl((run(c) * P.trunkWaste) / P.coilFt), `Trunk: ${run(c)} ft x ${P.trunkWaste} / 100`) : null);
def('pex_elbow_half', (c) => hasPl(c) ? r(2 * f(c) + 4, `2 x ${f(c)} fixtures + 4`) : null);
def('pex_coupling_half', (c) => hasPl(c) ? r(2 * f(c), `2 x ${f(c)} fixtures`) : null);
def('pex_tee_half', (c) => hasPl(c) ? r(2 * f(c) + 2, `2 x ${f(c)} fixtures + 2`) : null);
def('pex_red_tee', (c) => hasPl(c) ? r(f(c) + 1, `${f(c)} fixtures + 1`) : null);
def('pex_mip_half', (c) => hasPl(c) ? r(2 * f(c), `2 x ${f(c)} fixtures`) : null);
def('pex_dropear', (c) => hasPl(c) ? r(2 * c.shower + 2 * c.lav + c.toilet + 2 * c.barSink + 3, 'Drop-ear elbows at stub-outs and valve') : null);
def('angle_stop', (c) => hasPl(c) ? r(2 * c.lav + c.toilet, `2 x ${c.lav} lavs + ${c.toilet} toilets`) : null);
const trunkItem = (base: number, label: string): Rule => (c) => hasPl(c) ? r(base * x2(c), `${label}${c.barSink ? ' (x2 for bar sink)' : ''}`) : null;
def('pex_elbow_3q', trunkItem(4, '3/4 in. trunk elbows'));
def('pex_coupling_3q', trunkItem(4, '3/4 in. couplings'));
def('pex_red_coupling', trunkItem(4, '3/4 x 1/2 reducing couplings'));
def('pex_mip_3q', trunkItem(4, '3/4 in. MIP adapters'));
def('ball_valve_3q', trunkItem(2, 'Isolation valves'));
def('pushfit_3q', trunkItem(4, 'Push-fit tie-ins'));
const halfFittings = (c: Ctx) => (2 * f(c) + 4) + 2 * f(c) + (2 * f(c) + 2) + (f(c) + 1) + 2 * f(c) + (2 * c.shower + 2 * c.lav + c.toilet + 2 * c.barSink + 3);
def('rings_half', (c) => hasPl(c) ? r(cl((halfFittings(c) * P.ringsPerFitting) / 100), `${halfFittings(c)} fittings x ${P.ringsPerFitting} rings / 100`) : null);
def('rings_3q', (c) => hasPl(c) ? r(cl((20 * x2(c)) / 50), '~20 trunk connections / 50') : null);
def('clips_half', (c) => hasPl(c) ? r(cl((redFt(c) + blueFt(c)) / P.clipSpacingFt / 50), `${n(redFt(c) + blueFt(c))} ft / ${P.clipSpacingFt.toFixed(2)} ft clip spacing / 50`) : null);
def('clips_3q', (c) => hasPl(c) ? r(cl((run(c) * 2 * P.trunkWaste) / P.clipSpacingFt / 25), 'Trunk supports / 25') : null);
def('shower_valve', (c) => r(c.full, 'One per full bath'));
def('shower_head', (c) => r(c.full, 'One per full bath'));
def('ptfe', (c) => hasPl(c) ? r(1, 'Threaded joints') : null);

/* ---------------- 7 DWV ---------------- */
const D = CFG.dwv;
def('dwv_3', (c) => hasPl(c) ? r(cl((D.toilet3 * c.toilet + D.base3) / D.stick), `(10 x ${c.toilet} toilets + 5) / 10 ft`) : null);
def('dwv_2', (c) => hasPl(c) ? r(cl((D.shower2 * c.shower + D.lav2 * c.lav + D.bar2 * c.barSink + D.base2) / D.stick), `(12 x ${c.shower} + 8 x ${c.lav} + 10 x ${c.barSink} + 8) / 10 ft`) : null);
def('dwv_15', (c) => hasPl(c) ? r(cl((D.lav15 * c.lav + D.bar15 * c.barSink + D.base15) / D.stick), `(8 x ${c.lav} + 8 x ${c.barSink} + 4) / 10 ft`) : null);
for (const k of ['fit_3', 'fit_2', 'fit_15']) def(k, (c) => hasPl(c) ? r(cl(f(c) / 3), `${f(c)} fixtures / 3`) : null);
def('pvc_cement', (c) => hasPl(c) ? r(cl(f(c) / 2), `${f(c)} fixtures / 2`) : null);
def('cleanout', (c) => hasPl(c) ? r(1, 'Accessible cleanout') : null);
def('shielded', (c) => hasPl(c) ? r(2, 'Tie-ins to existing drain') : null);
def('test_plugs', (c) => hasPl(c) ? r(2, 'Test before covering') : null);
def('hangers', (c) => hasPl(c) ? r(1, 'Hanger set') : null);
def('flange', (c) => r(c.toilet, 'One per toilet'));
def('shower_drain', (c) => r(c.full, 'One per full bath'));
def('ptrap_kit', (c) => r(c.full + c.half, 'P-trap + pop-up per bath lavatory (bar trap listed under Bar)'));
def('faucet_supply', (c) => r(c.full + c.half, 'Supply lines per bath lavatory'));
def('toilet_kit', (c) => r(c.toilet, 'Supply line + wax ring per toilet'));

/* ---------------- 8 DOORS ---------------- */
def('door_30', (c) => r(c.doors30, `30 in. hollow-core: ${c.doors30}`));
def('door_36', (c) => r(c.doors36, 'Solid-core 36 in. (media room)'));
def('shims', (c) => c.doors > 0 ? r(3, 'Plumb the jambs') : null);

/* ---------------- 9 FLOORING ---------------- */
const FL = (c: Ctx) => c.i.flooring;
const floorReason = (c: Ctx) => `${n(c.S)} - bath ${n(c.bathArea)} - storage ${n(c.stor)}${c.carpet ? ` - carpet ${n(c.A)}` : ''} = ${n(c.floorArea)} sq ft + ${c.i.adv.wastePct}% waste; sold by ${c.i.adv.laminateCartonSqft} sq ft carton`;
const floorQty = (c: Ctx) => c.floorArea * (1 + c.i.adv.wastePct / 100);
def('laminate', (c) => FL(c).type === 'laminate' ? r(floorQty(c), floorReason(c), { pack: c.i.adv.laminateCartonSqft }) : null);
for (const src of ['homedepot', 'lowes', 'costco', 'bestlaminate']) {
  for (const w of [9, 13]) {
    def(`lvp_${src}_${w}`, (c) => FL(c).type === 'lvp' && FL(c).source === src && FL(c).width === w ? r(floorQty(c), `LVP ${w} in. planks: ${floorReason(c)}`, { pack: c.i.adv.laminateCartonSqft }) : null);
  }
}
def('poly_6mil', (c) => c.floorArea > 0 ? r(cl(c.floorArea / CFG.floor.polyRollSqft) + CFG.floor.polyExtraRolls, `${n(c.floorArea)} sq ft / 1,000 + ${CFG.floor.polyExtraRolls} (slab vapor barrier, 6 in. laps)`) : null);
def('underlayment', (c) => !c.i.adv.laminateAttachedPad ? r(cl(c.floorArea / CFG.floor.underlaymentRollSqft), `No attached pad: ${n(c.floorArea)} / 200 sq ft roll`) : null);
def('transition', (c) => r(c.doors, 'One per doorway'));
def('floor_kit', (c) => c.floorArea > 0 ? r(1, 'Install kit') : null);
def('carpet_tile', (c) => c.carpet ? r(c.A * CFG.floor.carpetWaste, `Media room ${n(c.A)} sq ft + 10% waste; commercial glue-down carpet tiles, sold by carton`, { pack: 20 }) : null);
def('carpet_glue', (c) => c.carpet ? r(cl(c.A / CFG.carpetGlueSqftPerGal), `${n(c.A)} sq ft / ${CFG.carpetGlueSqftPerGal} sq ft per gal`) : null);

/* ---------------- 10 INSULATION ---------------- */
const insul = (c: Ctx) => c.i.adv.perimInsulation && c.i.perimTreatment !== 'none' && c.Lb > 0;
def('insul_batts', (c) => insul(c) ? r(c.Lb * c.Hb * CFG.insulation.waste, `${n(c.Lb)} ft x ${c.Hb} ft x 1.05. Ask inspector for the required R-value; add a vapor-barrier detail per local code`) : null);
def('insul_sealant', (c) => insul(c) ? r(cl(c.Lb / CFG.insulation.sealantFtPerCan), `${n(c.Lb)} ft / ${CFG.insulation.sealantFtPerCan}`) : null);

/* ---------------- 11 BAR ---------------- */
const barOn = (c: Ctx) => c.bar !== 'none' && c.barLen > 0;
const barCustom = (c: Ctx) => barOn(c) && c.i.barSource === 'custom';
def('bar_cabinet', (c) => barCustom(c) ? r(cl(c.barLen / CFG.bar.cabinetFt), `${c.barLen} ft / 2 ft cabinets`) : null);
def('bar_counter', (c) => barCustom(c) ? r(c.barLen * CFG.bar.counterSqftPerFt, `${c.barLen} ft x 2.2 sq ft/ft`) : null);
def('bar_backsplash', (c) => barCustom(c) ? r(c.barLen * CFG.bar.backsplashSqftPerFt, `${c.barLen} ft x 1.5 ft high`) : null);
def('bar_brackets', (c) => barCustom(c) ? r(cl(c.barLen / CFG.bar.bracketFt), 'Support brackets') : null);
def('bar_pulls', (c) => barCustom(c) ? r(cl(c.barLen / CFG.bar.cabinetFt), 'One per cabinet') : null);
for (const o of BAR_OPTIONS.filter((x) => x.key !== 'custom')) {
  def(o.key, (c) => barOn(c) && c.i.barSource === o.key ? r(cl(c.barLen / o.lenFt), `Ready-made bar (${o.store}): ${c.barLen} ft / ${o.lenFt} ft units`) : null);
}
def('bar_blocking', (c) => barOn(c) ? r(CFG.media.barBlocking, 'Backing for bar fixtures') : null);
for (const k of ['bar_sink', 'bar_faucet', 'bar_trap', 'bar_supply']) def(k, (c) => c.bar === 'wet' ? r(1, 'Wet bar') : null);

/* ---------------- 12 MEDIA BUILD ---------------- */
const risers = (c: Ctx) => (c.mediaOn ? Math.max(0, c.rows - 1) : 0);
const M = CFG.media;
const soundWall = (c: Ctx) => 2 * (c.W + c.L) * c.Hc;
const snd = (c: Ctx) => c.mediaOn && c.i.media.soundproof;
def('media_blocking', (c) => c.mediaOn ? r(M.blocking, 'Backing for screen, speakers, mounts') : null);
def('riser_joist', (c) => risers(c) ? r(risers(c) * cl((cl((c.W * 12) / M.joistSpacingIn) + 1) / M.joistsPerBoard), `${risers(c)} riser(s): (${n(c.W)} ft x 12 / 16 + 1) joists, 2 per 8 ft board`) : null);
def('riser_ply', (c) => risers(c) ? r(risers(c) * cl((c.W * M.riserDepthFt) / M.plyCoverSqft), `${risers(c)} riser(s) x ${n(c.W)} ft x 4 ft / 32`) : null);
def('riser_screws', (c) => risers(c) ? r(1, 'Riser fasteners') : null);
def('riser_glue', (c) => risers(c) ? r(risers(c), 'Deck glue per riser') : null);
def('snd_drywall', (c) => snd(c) ? r(cl(soundWall(c) / 32), `Media walls: 2 x (${c.W}+${c.L}) x ${c.Hc} = ${n(soundWall(c))} sq ft / 32`) : null);
def('snd_batts', (c) => snd(c) ? r(soundWall(c), 'Sound batts fill media wall cavities') : null);
def('snd_clips', (c) => snd(c) ? r(cl(soundWall(c) / M.clipSqft / 25), `1 clip per ${M.clipSqft} sq ft / 25 per pack`) : null);
def('snd_channel', (c) => snd(c) ? r(cl(soundWall(c) / M.channelSqftPerFt / M.channelFt), 'Hat channel at 24 in. OC') : null);
def('snd_sealant', (c) => snd(c) ? r(cl((2 * (c.W + c.L)) / CFG.acousticFtPerTube), 'Extra acoustical sealant at media perimeter') : null);

/* ---------------- 13 SITE ---------------- */
def('poly_4mil', (c) => r(cl(c.S / CFG.site.dustSqft), `Dust containment: ${n(c.S)} / ${CFG.site.dustSqft}`));
def('trash_bags', (c) => r(cl(c.S / CFG.site.bagSqft), `${n(c.S)} sq ft / ${CFG.site.bagSqft}`));
def('zip_door', () => r(1, 'Dust barrier door'));

/* ---------------- 14 ALLOWANCES ---------------- */
def('permit_allow', (c) => r(c.S, `${n(c.S)} sq ft x $${c.i.adv.permitPerSqft}/sq ft`, { price: c.i.adv.permitPerSqft }));
def('dumpster', (c) => r(1, 'Dumpster / haul-away allowance', { price: c.i.adv.dumpster }));
def('moisture_allow', (c) => c.i.adv.moistureFlag ? r(1, 'Moisture/waterproofing checklist flagged (plastic-sheet test, sump, drain tile)') : null);
def('radon_kit', (c) => c.i.adv.radonFlag ? r(1, 'Radon test flagged') : null);
def('egress_allow', (c) => c.i.adv.egressWindows > 0 ? r(c.i.adv.egressWindows, `${c.i.adv.egressWindows} egress window(s)`) : null);

/* ---------------- 15 HVAC ---------------- */
const regs = (c: Ctx) => cl(c.fin / CFG.hvac.supplySqft);
const hv = (c: Ctx) => c.i.scope.hvac;
def('hvac_supply_reg', (c) => hv(c) ? r(regs(c), `${n(c.fin)} finished sq ft / ${CFG.hvac.supplySqft}`) : null);
def('hvac_return', (c) => hv(c) ? r(Math.max(1, cl(c.fin / CFG.hvac.returnSqft)), `${n(c.fin)} / ${CFG.hvac.returnSqft}`) : null);
def('hvac_boot', (c) => hv(c) ? r(regs(c) + Math.max(1, cl(c.fin / CFG.hvac.returnSqft)), 'One boot per register/grille') : null);
def('hvac_duct', (c) => hv(c) ? r(regs(c), 'One 25 ft branch per supply register') : null);
def('hvac_foil', (c) => hv(c) ? r(1, 'Seal duct joints') : null);
def('hvac_dehu', (c) => c.i.scope.dehumidifier ? r(1, 'Dehumidifier allowance') : null);

/* ---------------- 16 PAINT / TRIM ---------------- */
const paintCeil = (c: Ctx) => (c.i.ceilingNeedsPaint ? c.S : 0);
const pt = (c: Ctx) => c.i.scope.paint;
const baseLF = (c: Ctx) => Math.max(0, (c.LbElec + 2 * c.Li) - CFG.defaultDoorWidth * c.doors);
const tr = (c: Ctx) => c.i.scope.trim;
const casingPcs = (c: Ctx) => c.doors * CFG.trim.doorCasingPiecesPerDoor;
def('primer', (c) => pt(c) ? r(cl((c.wallArea + paintCeil(c)) / CFG.paint.primerSqftPerGal), `Walls ${n(c.wallArea)} + ceiling ${n(paintCeil(c))} sq ft / ${CFG.paint.primerSqftPerGal} per gal`) : null);
def('paint_wall', (c) => pt(c) ? r(cl((c.wallArea * CFG.paint.wallCoats) / CFG.paint.wallSqftPerGal), `${n(c.wallArea)} sq ft x ${CFG.paint.wallCoats} coats / ${CFG.paint.wallSqftPerGal}`) : null);
def('paint_ceil', (c) => pt(c) && paintCeil(c) > 0 ? r(cl((paintCeil(c) * CFG.paint.ceilCoats) / CFG.paint.ceilSqftPerGal), `${n(paintCeil(c))} sq ft x ${CFG.paint.ceilCoats} coats / ${CFG.paint.ceilSqftPerGal}`) : null);
def('paint_caulk', (c) => (pt(c) || tr(c)) ? r(cl((baseLF(c) + casingPcs(c) * 3.5) / CFG.paint.caulkFtPerTube), 'Trim and corner caulk') : null);
def('base_stick', (c) => tr(c) ? r(cl((baseLF(c) * CFG.trim.waste) / CFG.trim.stickFt), `Baseboard: (${n(c.LbElec)} + 2 x ${n(c.Li)} - doors) = ${n(baseLF(c))} LF x 1.1 / 8 ft`) : null);
def('casing', (c) => tr(c) ? r(casingPcs(c), `${c.doors} doors x ${CFG.trim.doorCasingPiecesPerDoor} pieces (both sides)`) : null);
def('trim_nails', (c) => tr(c) ? r(cl((baseLF(c) + casingPcs(c) * 7) / CFG.trim.nailFtPerBox), 'Trim fasteners') : null);
def('handrail', (c) => c.i.scope.stairRailFt > 0 ? r(c.i.scope.stairRailFt, `${c.i.scope.stairRailFt} ft stair handrail/guard allowance`) : null);

/* ---------------- 17 TILE ---------------- */
const T = CFG.tile;
const tl = (c: Ctx) => c.i.scope.tile && c.full > 0;
const tileSf = (c: Ctx) => (c.full * (T.showerWallSqft) + c.bathArea) * T.waste;
def('backer', (c) => tl(c) ? r(cl((c.full * T.showerWallSqft * 1.1) / T.backerSheetSqft), `${c.full} shower(s) x ${T.showerWallSqft} sq ft / 15`) : null);
def('tile', (c) => c.i.scope.tile && c.bathArea > 0 ? r(tileSf(c), `Shower walls ${c.full} x ${T.showerWallSqft} + bath floors ${n(c.bathArea)} sq ft, +12% waste`) : null);
def('thinset', (c) => c.i.scope.tile && c.bathArea > 0 ? r(cl(tileSf(c) / T.thinsetSqft), 'Thinset / 80 sq ft per bag') : null);
def('grout', (c) => c.i.scope.tile && c.bathArea > 0 ? r(cl(tileSf(c) / T.groutSqft), 'Grout / 100 sq ft per bag') : null);
def('membrane', (c) => tl(c) ? r(c.full, 'Waterproofing membrane per shower (walls + floor)') : null);
def('backer_screws', (c) => tl(c) ? r(c.full, 'Backer fasteners') : null);
def('backer_tape', (c) => tl(c) ? r(c.full, 'Backer seams') : null);

/* ---------------- 18 OWNER FIXTURES ---------------- */
const fx = (key: string, count: (c: Ctx) => number, label: string): void => def(`fx_${key}`, (c) => {
  const o = c.i.fixtures[key];
  return o?.on ? r(count(c), `${label}; price entered by contractor`, { price: o.price }) : null;
});
fx('showerBase', (c) => c.full, 'One per full bath');
fx('vanity', (c) => c.full + c.half, 'One per bathroom');
fx('toilet', (c) => c.full + c.half, 'One per bathroom');
fx('faucet', (c) => c.full + c.half, 'One per bathroom lavatory');
fx('countertop', (c) => c.full + c.half, 'Vanity top per bathroom');


/* ---------------- 19 OPTIONAL MEDIA EQUIPMENT ---------------- */
for (const e of EQUIPMENT) {
  def(`eq_${e.key}`, (c) => {
    const o = c.i.equipment?.[e.key];
    return c.mediaOn && o?.on && o.qty > 0 ? r(o.qty, `Optional equipment: ${e.label}; qty and price entered by contractor`, { price: o.price }) : null;
  });
}

export const RULES = R;
