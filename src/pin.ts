/** Convenience PIN only (hash stored in IndexedDB on the same device) - NOT real security. */
const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
export async function hashPin(pin: string, salt: string) { return hex(await crypto.subtle.digest('SHA-256', enc.encode(`${salt}:${pin}`))); }
export const newSalt = () => hex(crypto.getRandomValues(new Uint8Array(16)).buffer);
export async function checkPin(pin: string, salt: string, hash: string) { return (await hashPin(pin, salt)) === hash; }
