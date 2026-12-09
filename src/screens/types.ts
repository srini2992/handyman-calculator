import type { Estimate, Project } from '../engine';
export interface TabProps {
  project: Project; update: (fn: (p: Project) => void) => void; est: Estimate;
  /** Opens the "final agreed price" prompt. */
  askAgreed?: () => void;
}
