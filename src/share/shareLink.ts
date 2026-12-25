import { JOB_LABELS, type Estimate, type Project } from '../engine';

/**
 * Client share link: the estimate is compressed and AES-GCM encrypted in the browser with a key derived from the
 * client's PIN (last 4 digits of their phone number). The encrypted blob travels inside the URL hash, so no server
 * is involved. A 4-digit PIN is a convenience gate, NOT strong security: anyone holding the link can try all 10,000
 * PINs offline. Do not put anything in a share you would not be comfortable with the link-holder eventually seeing.
 */
export interface ShareLine {
  s: string; // section name
  n: string; // material name
  q: number; // qty to buy
  u: string; // unit
  p: number; // unit price
  r: string; // reason
  hd?: string; lo?: string; // exact URLs only (search links are rebuilt on the client side from `k`)
  k: string; // store search query
  st?: string; su?: string; // other store name + search url
  id: string;
}
/** Read-only payment status for the client (snapshot at link creation). */
export interface SharePayments {
  total: number; // contract total the client owes (agreed price + approved change orders)
  quoted: number; // original quote (shown crossed out when a discount was agreed)
  paid: number;
  lp?: number; mp?: number; co?: number; // labor price, materials price (0 = client buys), change orders. Missing in old links.
  list: { d: string; a: number; m: string; n: string }[]; // date, amount, method, note
  ms: { l: string; pct: number; amt: number }[]; // payment schedule milestones
}
export type ShareKind = 'full' | 'payments';
export interface SharePayload {
  v: 1 | 2; kind?: ShareKind; pay?: SharePayments;
  /** Who buys materials: 'client' = labor-only quote (client shops from the list), 'pro' = included in the contract. Missing in old links. */
  mb?: 'client' | 'pro'; job?: string; name: string; address: string; client: string; date: string; version: string;
  taxRate: number; laborCost: number; laborLabel: string; permits: number; lines: ShareLine[]; note: string; sqft: number;
}

export const pinFromPhone = (phone: string) => { const d = phone.replace(/\D/g, ''); return d.length >= 4 ? d.slice(-4) : ''; };

const r2 = (n: number) => Math.round(n * 100) / 100;

export function buildSharePayments(p: Project, e: Estimate): SharePayments {
  const s = e.summary;
  return {
    total: r2(s.grand), quoted: r2(s.quoted), lp: r2(s.laborFinal), mp: r2(s.materialsFinal), co: r2(s.changeOrders), paid: r2(p.payments.reduce((a, x) => a + x.amount, 0)),
    list: [...p.payments].sort((a, b) => a.date.localeCompare(b.date)).map((x) => ({ d: x.date, a: r2(x.amount), m: x.method, n: x.note })),
    ms: s.schedule.map((m) => ({ l: m.label, pct: m.pct, amt: r2(m.amount) })),
  };
}

/** kind 'full' = materials checklist + costs + payments; 'payments' = payment tracking only (short link). */
export function buildSharePayload(p: Project, e: Estimate, query: (name: string) => string, kind: ShareKind = 'full'): SharePayload {
  const s = e.summary;
  return {
    v: 2, kind, job: JOB_LABELS[p.inputs.jobType], mb: s.materialsIncluded ? 'pro' : 'client', pay: buildSharePayments(p, e), name: p.name, address: p.address, client: p.clientName, date: new Date().toISOString().slice(0, 10), version: p.versionLabel,
    taxRate: p.inputs.adv.taxRate, sqft: p.inputs.sqft,
    laborCost: Math.round((s.approvedLabor ? s.labor : e.labor.total) * 100) / 100,
    laborLabel: s.approvedLabor ? 'Final approved labor cost' : 'Estimated labor cost',
    permits: Math.round(e.totals.nonTaxableBuy * 100) / 100, note: p.notes,
    // Store prices are only sent when the client shops for materials themselves.
    lines: kind === 'payments' ? [] : e.lines.filter((l) => l.include && l.taxable).map((l) => ({
      id: l.id, s: l.sectionLabel, n: l.name, q: l.qtyToBuy, u: l.unit, p: s.materialsIncluded ? 0 : l.price, r: l.reason, k: query(l.name),
      hd: l.hdIsSearch ? undefined : l.hdUrl, lo: l.lowesIsSearch ? undefined : l.lowesUrl, st: l.store, su: l.storeUrl,
    })),
  };
}

const b64 = {
  enc: (u: Uint8Array) => { let s = ''; u.forEach((x) => { s += String.fromCharCode(x); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  dec: (t: string) => { const s = atob(t.replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(s, (c) => c.charCodeAt(0)); },
};
async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const w = stream.writable.getWriter(); void w.write(data as BufferSource); void w.close();
  return new Uint8Array(await new Response(stream.readable).arrayBuffer());
}
async function key(pin: string, salt: Uint8Array, usage: KeyUsage[]) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt as BufferSource, iterations: 150_000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, usage);
}

export async function encryptPayload(payload: SharePayload, pin: string): Promise<string> {
  const raw = await pipe(new TextEncoder().encode(JSON.stringify(payload)), new CompressionStream('deflate-raw'));
  const salt = crypto.getRandomValues(new Uint8Array(16)); const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(pin, salt, ['encrypt']), raw as BufferSource));
  const out = new Uint8Array(28 + ct.length); out.set(salt, 0); out.set(iv, 16); out.set(ct, 28);
  return b64.enc(out);
}

export async function decryptPayload(token: string, pin: string): Promise<SharePayload> {
  const buf = b64.dec(token);
  const pt = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(16, 28) }, await key(pin, buf.slice(0, 16), ['decrypt']), buf.slice(28)));
  return JSON.parse(new TextDecoder().decode(await pipe(pt, new DecompressionStream('deflate-raw')))) as SharePayload;
}

export const shareUrl = (token: string) => `${location.origin}${location.pathname}#/share/${token}`;
