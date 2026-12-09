import { describe, expect, it } from 'vitest';
import seed from '../data/catalog.seed.json';
import { estimate, newProject, sampleInputs, type CatalogItem } from '../engine';
import { buildSharePayload, decryptPayload, encryptPayload, pinFromPhone } from './shareLink';

describe('client share link', () => {
  const p = newProject({ name: 'Smith', clientPhone: '(216) 555-0147' }, sampleInputs());
  const e = estimate(p, seed as CatalogItem[]);
  const payload = buildSharePayload(p, e, (n) => n);

  it('PIN is the last 4 digits of the phone number', () => {
    expect(pinFromPhone(p.clientPhone)).toBe('0147');
    expect(pinFromPhone('12')).toBe('');
  });
  it('round-trips with the right PIN and rejects a wrong PIN', async () => {
    const token = await encryptPayload(payload, '0147');
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(token.length).toBeLessThan(20000);
    const back = await decryptPayload(token, '0147');
    expect(back.name).toBe('Smith');
    expect(back.lines.length).toBe(payload.lines.length);
    await expect(decryptPayload(token, '1111')).rejects.toBeTruthy();
  });
  it('payments-only link carries payment status but no material lines', async () => {
    const pp = newProject({ name: 'Smith', clientPhone: '2165550147', payments: [{ id: '1', date: '2026-01-02', amount: 1000, method: 'Check', note: 'deposit' }] }, sampleInputs());
    const pe = estimate(pp, seed as CatalogItem[]);
    const back = await decryptPayload(await encryptPayload(buildSharePayload(pp, pe, (n) => n, 'payments'), '0147'), '0147');
    expect(back.kind).toBe('payments');
    expect(back.lines).toEqual([]);
    expect(back.pay!.paid).toBe(1000);
    expect(back.pay!.total).toBeCloseTo(pe.summary.grand, 1);
    expect(back.pay!.ms.length).toBe(pe.summary.schedule.length);
  });
  it('labor-only link gives the client a priced shopping list; supplied materials hide store prices', () => {
    expect(payload.mb).toBe('pro');
    expect(payload.lines.length).toBeGreaterThan(0);
    expect(payload.lines.every((l) => l.p === 0)).toBe(true);
    const lp = newProject({ name: 'Smith', clientPhone: '2165550147' }, { ...sampleInputs(), materialsIncluded: false });
    const lo = buildSharePayload(lp, estimate(lp, seed as CatalogItem[]), (n) => n);
    expect(lo.mb).toBe('client');
    expect(lo.lines.length).toBe(payload.lines.length);
    expect(lo.lines.some((l) => l.p > 0)).toBe(true);
  });
  it('never leaks buffer, markup or margin fields', async () => {
    const json = JSON.stringify(payload);
    expect(json).not.toMatch(/overhead|profit|markup|buffer|costIfReturned|priceBasis/i);
  });
});
