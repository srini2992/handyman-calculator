import { generateMaterials, materialTotals, returnList } from './materials';
import { computeLabor, defaultLaborSettings } from './labor';
import { computeSummary } from './summary';
import { warnings, assumptions, exclusions, OHIO_NOTES } from './notes';
import type { CatalogItem, LaborSettings, Project } from './types';

export * from './types';
export * from './config';
export * from './materials';
export * from './labor';
export * from './summary';
export * from './notes';
export * from './links';
export * from './jobs';
export { derive, cl } from './derive';

export function estimate(p: Project, catalog: CatalogItem[], laborSettings: LaborSettings = defaultLaborSettings()) {
  const { lines, removed, ctx } = generateMaterials(p.inputs, catalog, p.overrides, p.customLines);
  const totals = materialTotals(lines, p.inputs.adv.taxRate);
  const labor = computeLabor(p.inputs, p.labor, laborSettings);
  const summary = computeSummary(p, totals, labor);
  return {
    ctx, lines, removed, totals, labor, summary, returns: returnList(lines),
    warnings: warnings(p.inputs), assumptions: assumptions(p.inputs), exclusions: exclusions(p), codeNotes: p.inputs.jobType === 'basement' ? OHIO_NOTES : [],
  };
}
export type Estimate = ReturnType<typeof estimate>;
