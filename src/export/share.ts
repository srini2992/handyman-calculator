import { JOB_LABELS, type Estimate, type Project } from '../engine';
import { exportFileName, workbookBlob, type ExportMode } from './excel';

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function downloadExcel(p: Project, e: Estimate, mode: ExportMode) {
  downloadBlob(await workbookBlob(p, e, mode), exportFileName(p, mode));
}

export const summaryText = (p: Project, e: Estimate, mode: ExportMode) =>
  `${p.name} (${p.versionLabel})\n${p.inputs.jobType === 'basement' ? `${p.inputs.sqft.toLocaleString()} sq ft basement finish` : JOB_LABELS[p.inputs.jobType]}\nLabor: ${money(e.summary.laborFinal)}\n${e.summary.materialsIncluded ? `Materials: ${money(e.summary.materialsFinal)}` : `Materials: bought by you (~${money(e.summary.clientMaterials)})`}\nTotal: ${money(e.summary.grand)}`;

export const money = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

/** Web Share API with the .xlsx attached; returns 'shared' | 'downloaded' (fallback links are built by the caller). */
export async function shareExcel(p: Project, e: Estimate, mode: ExportMode): Promise<'shared' | 'downloaded'> {
  const blob = await workbookBlob(p, e, mode);
  const name = exportFileName(p, mode);
  const file = new File([blob], name, { type: blob.type });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], title: p.name, text: summaryText(p, e, mode) }); return 'shared'; }
    catch (err) { if ((err as Error).name === 'AbortError') return 'shared'; }
  }
  downloadBlob(blob, name);
  return 'downloaded';
}

export const fallbackLinks = (p: Project, e: Estimate, mode: ExportMode) => {
  const text = encodeURIComponent(summaryText(p, e, mode));
  return {
    mailto: `mailto:${encodeURIComponent(p.clientEmail)}?subject=${encodeURIComponent(`Estimate: ${p.name}`)}&body=${text}`,
    whatsapp: `https://wa.me/?text=${text}`,
    sms: `sms:${p.clientPhone.replace(/[^\d+]/g, '')}?&body=${text}`,
  };
};
