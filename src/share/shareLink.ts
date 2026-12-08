import type { Estimate, Project } from '../engine';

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
export interface SharePayload {
  v: 1; name: string; address: string; client: string; date: string; version: string;
  taxRate: number; laborCost: number; laborLabel: string; permits: number; lines: ShareLine[]; note: string; sqft: number;
}

export const pinFromPhone = (phone: string) => { const d = phone.replace(/\D/g, ''); return d.length >= 4 ? d.slice(-4) : ''; };

export function buildSharePayload(p: Project, e: Estimate, query: (name: string) => string): SharePayload {
  const s = e.summary;
  return {
    v: 1, name: p.name, address: p.address, client: p.clientName, date: new Date().toISOString().slice(0, 10), version: p.versionLabel,
    taxRate: p.inputs.adv.taxRate, sqft: p.inputs.sqft,
    laborCost: Math.round((s.approvedLabor ? s.labor : e.labor.total) * 100) / 100,
    laborLabel: s.approvedLabor ? 'Final approved labor cost' : 'Estimated labor cost',
    permits: Math.round(e.totals.nonTaxableBuy * 100) / 100, note: p.notes,
    lines: e.lines.filter((l) => l.include && l.taxable).map((l) => ({
      id: l.id, s: l.sectionLabel, n: l.name, q: l.qtyToBuy, u: l.unit, p: l.price, r: l.reason, k: query(l.name),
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
