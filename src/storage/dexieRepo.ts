import Dexie, { type Table } from 'dexie';
import seed from '../data/catalog.seed.json';
import type { CatalogItem, Project } from '../engine';
import { DEFAULT_BUSINESS, defaultInputs, inputsSchema } from '../engine';
import type { AppSettings, BackupFile, Photo, Repository } from './repository';
import { z } from 'zod';

class EstimatorDB extends Dexie {
  projects!: Table<Project, string>;
  photos!: Table<Photo, string>;
  catalog!: Table<CatalogItem, string>;
  kv!: Table<{ key: string; value: unknown }, string>;
  constructor(name = 'basement-estimator') {
    super(name);
    this.version(1).stores({
      projects: 'id, updatedAt, status, familyId',
      photos: 'id, projectId',
      catalog: 'key, section',
      kv: 'key',
    });
  }
}

const DEFAULT_SETTINGS: AppSettings = { theme: 'system', pinHash: null, pinSalt: null, laborSettings: null };

function deepMerge<T>(base: T, patch: unknown): T {
  if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) return (patch === undefined ? base : (patch as T));
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(patch as Record<string, unknown>)) {
    const b = (base as Record<string, unknown>)?.[k];
    out[k] = b && typeof b === 'object' && !Array.isArray(b) && v && typeof v === 'object' ? deepMerge(b, v) : v;
  }
  return out as T;
}

const blobToDataUrl = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = rej; r.readAsDataURL(b); });
const dataUrlToBlob = async (u: string) => (await fetch(u)).blob();

/** Validates an imported/loaded project, filling any missing input fields from defaults. */
export function normalizeProject(raw: unknown): Project {
  const p = raw as Project;
  const inputs = deepMerge(defaultInputs(), p.inputs);
  inputsSchema.parse(inputs);
  return { ...p, inputs, business: deepMerge(structuredClone(DEFAULT_BUSINESS), p.business), timeLogs: p.timeLogs ?? [], payments: p.payments ?? [], changeOrders: p.changeOrders ?? [], customLines: p.customLines ?? [], overrides: p.overrides ?? {} };
}

const backupSchema = z.object({ app: z.literal('basement-estimator'), projects: z.array(z.any()), catalog: z.array(z.any()).optional(), settings: z.any().optional(), photos: z.array(z.any()).optional() });

export class DexieRepository implements Repository {
  db: EstimatorDB;
  constructor(name?: string) { this.db = new EstimatorDB(name); }

  /** Normalizes every project so records saved by older app versions get new fields (e.g. flooring, equipment). */
  async listProjects() {
    const all = await this.db.projects.toArray();
    return all.map((p) => { try { return normalizeProject(p); } catch { return { ...p, inputs: deepMerge(defaultInputs(), p.inputs) } as Project; } });
  }
  async getProject(id: string) { const p = await this.db.projects.get(id); return p ? normalizeProject(p) : undefined; }
  async saveProject(p: Project) { await this.db.projects.put(p); }
  async deleteProject(id: string) { await this.db.transaction('rw', this.db.projects, this.db.photos, async () => { await this.db.projects.delete(id); await this.db.photos.where('projectId').equals(id).delete(); }); }
  listPhotos(projectId: string) { return this.db.photos.where('projectId').equals(projectId).toArray(); }
  async savePhoto(p: Photo) { await this.db.photos.put(p); }
  async deletePhoto(id: string) { await this.db.photos.delete(id); }

  async getCatalog() {
    const n = await this.db.catalog.count();
    if (n === 0) { await this.db.catalog.bulkPut(seed as CatalogItem[]); return seed as CatalogItem[]; }
    let items = await this.db.catalog.toArray();
    // drop built-in items that no longer exist in the seed (user-added u_* items are kept)
    const seedKeys = new Set((seed as CatalogItem[]).map((s) => s.key));
    const stale = items.filter((i) => !i.key.startsWith('u_') && !seedKeys.has(i.key)).map((i) => i.key);
    if (stale.length) { await this.db.catalog.bulkDelete(stale); items = items.filter((i) => !stale.includes(i.key)); }
    // pick up new seed items shipped in later app versions without touching user edits
    const have = new Set(items.map((i) => i.key));
    const fresh = (seed as CatalogItem[]).filter((s) => !have.has(s.key));
    if (fresh.length) { await this.db.catalog.bulkPut(fresh); items.push(...fresh); }
    const order = new Map((seed as CatalogItem[]).map((s, i) => [s.key, i]));
    return items.sort((a, b) => (order.get(a.key) ?? 1e6) - (order.get(b.key) ?? 1e6));
  }
  async saveCatalog(items: CatalogItem[]) { await this.db.transaction('rw', this.db.catalog, async () => { await this.db.catalog.clear(); await this.db.catalog.bulkPut(items); }); }

  async getSettings(): Promise<AppSettings> {
    const row = await this.db.kv.get('settings');
    return { ...DEFAULT_SETTINGS, ...((row?.value as Partial<AppSettings>) ?? {}) };
  }
  async saveSettings(s: AppSettings) { await this.db.kv.put({ key: 'settings', value: s }); }

  async exportAll(): Promise<BackupFile> {
    const [projects, catalog, s, photos] = await Promise.all([this.listProjects(), this.getCatalog(), this.getSettings(), this.db.photos.toArray()]);
    return {
      app: 'basement-estimator', version: 1, exportedAt: new Date().toISOString(), projects, catalog,
      settings: { theme: s.theme, laborSettings: s.laborSettings },
      photos: await Promise.all(photos.map(async (p) => ({ id: p.id, projectId: p.projectId, caption: p.caption, createdAt: p.createdAt, dataUrl: await blobToDataUrl(p.blob) }))),
    };
  }
  async importAll(raw: BackupFile, mode: 'merge' | 'replace') {
    const b = backupSchema.parse(raw) as unknown as BackupFile;
    const projects = b.projects.map(normalizeProject);
    const photos: Photo[] = await Promise.all((b.photos ?? []).map(async (p) => ({ id: p.id, projectId: p.projectId, caption: p.caption, createdAt: p.createdAt, blob: await dataUrlToBlob(p.dataUrl) })));
    await this.db.transaction('rw', [this.db.projects, this.db.photos, this.db.catalog, this.db.kv], async () => {
      if (mode === 'replace') { await this.db.projects.clear(); await this.db.photos.clear(); }
      await this.db.projects.bulkPut(projects);
      await this.db.photos.bulkPut(photos);
      if (b.catalog?.length) { if (mode === 'replace') await this.db.catalog.clear(); await this.db.catalog.bulkPut(b.catalog); }
    });
    if (b.settings) { const cur = await this.getSettings(); await this.saveSettings({ ...cur, theme: b.settings.theme ?? cur.theme, laborSettings: b.settings.laborSettings ?? cur.laborSettings }); }
  }
}

