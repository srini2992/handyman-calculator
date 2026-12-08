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
  it('never leaks buffer, markup or margin fields', async () => {
    const json = JSON.stringify(payload);
    expect(json).not.toMatch(/overhead|profit|markup|buffer|costIfReturned|priceBasis/i);
  });
});
