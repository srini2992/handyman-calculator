import { CFG } from './config';
import type { Inputs } from './types';

export const cl = (x: number) => Math.ceil(x - 1e-9);

/** Derived quantities shared by materials, labor and notes. */
export interface Ctx {
  i: Inputs;
  S: number; Lb: number; Hb: number; Li: number; Hc: number;
  full: number; half: number; mediaOn: boolean; W: number; L: number; A: number; rows: number; stor: number; sp: number;
  bar: Inputs['bar']; barLen: number;
  furred: boolean; LbFrame: number; LbElec: number;
  roomCount: number; doors30: number; doors36: number; doors: number;
  LF: number; wallArea: number; bathArea: number; fin: number; ceilingArea: number; hasCeiling: boolean;
  studKey: string; studLabel: string;
  floorArea: number; carpet: boolean; carpetArea: number;
  // electrical
  lights: number; mediaLights: number; otherLights: number; receptacles: number; lightCircuits: number; recCircuits: number;
  dimmers: number; singlePole: number; threeWay: number; devices: number;
  cable142: number; cable122: number;
  // plumbing
  shower: number; lav: number; toilet: number; barSink: number; fixtures: number;
  studs: number;
}

export function derive(i: Inputs): Ctx {
  const S = i.sqft, Lb = i.perimLen, Hb = i.perimHeight, Li = i.interiorLen, Hc = i.ceilingHeight;
  const full = i.fullBaths, half = i.halfBaths;
  const mediaOn = i.media.enabled;
  const W = mediaOn ? i.media.width : 0, L = mediaOn ? i.media.length : 0, A = W * L;
  const rows = i.media.rows, stor = i.storageSqft, sp = i.adv.studSpacing;
  const bar = i.bar;
  const furred = i.perimTreatment === 'furred';
  const LbFrame = furred ? Lb : 0;
  const LbElec = i.perimTreatment === 'none' ? 0 : Lb;
  const roomCount = full + half + (mediaOn ? 1 : 0) + (stor > 0 ? 1 : 0);
  // Assumption: a bar adds one more 30 in. door (matches the sheet's 4x30 in. + 1x36 in. for the sample).
  const doors30 = i.adv.doors30Override ?? full + half + (stor > 0 ? 1 : 0) + 1 + (bar !== 'none' ? 1 : 0);
  const doors36 = i.adv.doors36Override ?? (mediaOn ? 1 : 0);
  const doors = doors30 + doors36;
  const LF = LbFrame + Li;
  const wallArea = (furred ? Lb * Hb : 0) + 2 * Li * Hc;
  const bathArea = CFG.bathAreaFull * full + CFG.bathAreaHalf * half;
  const fin = Math.max(0, S - stor);
  const hasCeiling = !i.builderCeilingFinished;

  const stud = CFG.studLengths.find((s) => Hc <= s.maxH) ?? CFG.studLengths[CFG.studLengths.length - 1];
  const studs = cl((LbFrame * 12) / sp) + cl((Li * 12) / sp) + 4 * doors + 2 * (4 + 2 * roomCount) + 6;

  const carpet = mediaOn && i.media.floor === 'carpet';
  const floorArea = Math.max(0, S - bathArea - stor - (carpet ? A : 0));

  const mediaLights = mediaOn ? cl(A / CFG.lights.mediaSqftPerLight) : 0;
  const otherArea = Math.max(0, fin - (mediaOn ? A : 0) - bathArea);
  const lights = mediaLights + CFG.lights.perFull * full + CFG.lights.perHalf * half + cl(otherArea / CFG.lights.otherSqftPerLight);
  const otherLights = lights - mediaLights;
  const receptacles = cl((LbElec + 2 * Li) / CFG.receptacleFtSpacing);
  const lightCircuits = cl(lights / CFG.lights.perCircuit);
  const recCircuits = cl(S / CFG.recCircuitSqft) + (mediaOn ? 1 : 0) + (bar !== 'none' ? 1 : 0) + full + half;
  const dimmers = (mediaOn ? CFG.dimmersMedia : 0) + cl(otherLights / CFG.dimmersOtherPer);
  const singlePole = full + half + (stor > 0 ? 1 : 0) + 1;
  const threeWay = CFG.threeWayDefault;
  const devices = dimmers + singlePole + threeWay;
  const cable142 = lights * CFG.cable.lightFt + CFG.cable.bathFt * (full + half);
  const cable122 = recCircuits * CFG.cable.recCircuitFt;

  const shower = full;
  const wetBar = bar === 'wet' ? 1 : 0;
  const lav = full + half + wetBar;
  const toilet = full + half;
  const barSink = wetBar;
  const fixtures = shower + lav + toilet + barSink;

  return {
    i, S, Lb, Hb, Li, Hc, full, half, mediaOn, W, L, A, rows, stor, sp, bar, barLen: i.barLength,
    furred, LbFrame, LbElec, roomCount, doors30, doors36, doors, LF, wallArea, bathArea, fin,
    ceilingArea: S, hasCeiling, studKey: stud.key, studLabel: stud.label, floorArea, carpet, carpetArea: carpet ? A : 0,
    lights, mediaLights, otherLights, receptacles, lightCircuits, recCircuits, dimmers, singlePole, threeWay, devices,
    cable142, cable122, shower, lav, toilet, barSink, fixtures, studs,
  };
}
