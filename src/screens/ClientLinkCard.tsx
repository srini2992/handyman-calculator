import { useState } from 'react';
import { Copy, Eye, EyeOff, ExternalLink, Link2, Mail, MessageCircle, MessageSquare, RefreshCw, Share2 } from 'lucide-react';
import type { Estimate, Project } from '../engine';
import { buildSharePayload, encryptPayload, pinFromPhone, shareUrl, type ShareKind } from '../share/shareLink';
import { Banner, Card, useToast } from '../ui/ui';

const shortName = (n: string) => n.replace(/\(.*?\)/g, ' ').replace(/[,/]+/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 9).join(' ');

/** Generates the encrypted, read-only client link and offers open-in-new-tab, copy and send actions. */
export default function ClientLinkCard({ project, est, kind }: { project: Project; est: Estimate; kind: ShareKind }) {
  const toast = useToast();
  const pin = pinFromPhone(project.clientPhone);
  const [link, setLink] = useState('');
  const [show, setShow] = useState(false);
  const payments = kind === 'payments';

  const make = async (open = false) => {
    // open the tab synchronously (inside the click) so popup blockers allow it, then point it at the link
    const w = open ? window.open('', '_blank') : null;
    const url = shareUrl(await encryptPayload(buildSharePayload(project, est, shortName, kind), pin));
    setLink(url);
    if (w) { w.opener = null; w.location.href = url; } else if (open) window.open(url, '_blank', 'noopener');
    try { await navigator.clipboard.writeText(url); toast(open ? 'Opened in a new tab · link copied' : 'Link copied'); } catch { if (!open) toast('Copy the link below'); }
  };
  const what = payments ? 'payment status (amount paid and what is left)' : 'materials, labor cost and shopping checklist';
  const text = encodeURIComponent(`${payments ? 'Track your project payments' : 'Your basement project materials and checklist'}: ${link}\nI will send your PIN separately.`);

  return (
    <Card title={payments ? 'Client payment tracker' : 'Client link'} subtitle={`Read-only page for your client: ${what}`} icon={Link2} tone="violet">
      {!pin ? <Banner kind="warn">Add the client's phone number on the Inputs tab (at least 4 digits). The PIN is its last 4 digits.</Banner> : (
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-2xl bg-ink-50 px-4 py-2.5 dark:bg-ink-800/60">
            <span className="text-sm text-ink-600 dark:text-ink-300">Client PIN</span>
            <span className="flex items-center gap-2">
              <b className="font-mono text-lg tracking-[.3em]">{show ? pin : '••••'}</b>
              <button className="btn btn-ghost btn-icon btn-sm" aria-label={show ? 'Hide PIN' : 'Show PIN'} onClick={() => setShow(!show)}>{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <button className="btn btn-primary" onClick={() => make(true)}><ExternalLink className="h-4 w-4" />{link ? 'Refresh & open' : 'Generate & open'}</button>
            <button className="btn" onClick={() => make(false)}>{link ? <RefreshCw className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{link ? 'Refresh & copy' : 'Generate & copy'}</button>
          </div>
          {link && (
            <div className="animate-fade-up space-y-2">
              <div className="flex gap-2">
                <input className="input input-sm font-mono text-xs" readOnly value={link} aria-label="Client link" onFocus={(e) => e.target.select()} />
                <button className="btn btn-sm btn-icon" aria-label="Copy link" onClick={() => navigator.clipboard.writeText(link).then(() => toast('Link copied'), () => {})}><Copy className="h-4 w-4" /></button>
              </div>
              <div className="flex flex-wrap gap-2">
                <a className="btn btn-sm" href={`https://wa.me/?text=${text}`} target="_blank" rel="noopener noreferrer"><MessageCircle className="h-3.5 w-3.5" />WhatsApp</a>
                <a className="btn btn-sm" href={`sms:${project.clientPhone.replace(/[^\d+]/g, '')}?&body=${text}`}><MessageSquare className="h-3.5 w-3.5" />SMS</a>
                <a className="btn btn-sm" href={`mailto:${project.clientEmail}?subject=${encodeURIComponent('Your basement project')}&body=${text}`}><Mail className="h-3.5 w-3.5" />Email</a>
                {'share' in navigator && <button className="btn btn-sm" onClick={() => navigator.share({ title: project.name, url: link }).catch(() => {})}><Share2 className="h-3.5 w-3.5" />Share…</button>}
              </div>
            </div>
          )}
          <p className="text-xs text-ink-500 dark:text-ink-400">
            The link is an encrypted snapshot, no account needed. Send the PIN separately. {payments ? 'Refresh it after recording a payment.' : 'Refresh it after you change the estimate.'} A 4-digit PIN is a convenience gate, not strong security.
          </p>
        </div>
      )}
    </Card>
  );
}
