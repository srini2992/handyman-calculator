import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { DexieRepository } from './dexieRepo';
import { newProject } from '../engine';

describe('DexieRepository', () => {
  it('saves, lists, round-trips a backup and seeds the catalog', async () => {
    const r = new DexieRepository('test-db-1');
    const p = newProject({ name: 'Smith basement' });
    await r.saveProject(p);
    expect((await r.listProjects()).map((x) => x.name)).toEqual(['Smith basement']);
    expect((await r.getCatalog()).length).toBeGreaterThan(100);
    const backup = await r.exportAll();
    const r2 = new DexieRepository('test-db-2');
    await r2.importAll(JSON.parse(JSON.stringify(backup)), 'replace');
    expect((await r2.getProject(p.id))?.name).toBe('Smith basement');
    await r2.deleteProject(p.id);
    expect(await r2.listProjects()).toHaveLength(0);
  });
  it('rejects an invalid backup', async () => {
    const r = new DexieRepository('test-db-3');
    await expect(r.importAll({ foo: 1 } as never, 'merge')).rejects.toThrow();
  });
});

describe('legacy projects', () => {
  it('listProjects fills fields added in newer versions', async () => {
    const r = new DexieRepository('test-db-legacy');
    const p = newProject({ name: 'Old' }) as unknown as Record<string, any>;
    delete p.inputs.flooring; delete p.inputs.equipment; delete p.inputs.barSource; delete p.timeLogs; delete p.payments; delete p.business.approvedLabor;
    await r.db.projects.put(p as never);
    const [got] = await r.listProjects();
    expect(got.inputs.flooring.type).toBe('lvp');
    expect(got.timeLogs).toEqual([]);
    expect(got.business.approvedLabor).toBeNull();
  });
});
