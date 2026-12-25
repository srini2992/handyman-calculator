import { Cctv, Droplets, Home, PaintRoller, WashingMachine, Wrench, Zap, type LucideIcon } from 'lucide-react';
import type { JobType } from '../engine';

export const JOB_ICON: Record<JobType, LucideIcon> = {
  basement: Home, painting: PaintRoller, plumbing: Droplets, electrical: Zap, camera: Cctv, appliance: WashingMachine, general: Wrench,
};
/** Tailwind classes for the icon tile of each job type. */
export const JOB_TINT: Record<JobType, string> = {
  basement: 'bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300',
  painting: 'bg-pink-100 text-pink-700 dark:bg-pink-500/15 dark:text-pink-300',
  plumbing: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  electrical: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  camera: 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
  appliance: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  general: 'bg-ink-100 text-ink-700 dark:bg-ink-800 dark:text-ink-200',
};
