import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import seed from '../data/catalog.seed.json';
import type { CatalogItem, Project } from '../engine';
import { normalizeProject } from './dexieRepo';
import type { AppSettings, BackupFile, Photo, Repository } from './repository';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const cloudEnabled = !!(url && anon);
export const supabase: SupabaseClient | null = cloudEnabled ? createClient(url!, anon!) : null;

const BUCKET = 'project-photos';
const DEFAULT_SETTINGS: AppSettings = { theme: 'system', pinHash: null, pinSalt: null, laborSettings: null };
const fail = (e: { message: string } | null) => { if (e) throw new Error(e.message); };
const blobToDataUrl = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = rej; r.readAsDataURL(b); });

/** Same Repository contract as Dexie, backed by the tables/RLS in supabase/schema.sql. Requires a signed-in user. */
export class SupabaseRepository implements Repository {
  constructor(private sb: SupabaseClient) {}

  private async uid() {
    const { data, error } = await this.sb.auth.getUser(); fail(error);
    if (!data.user) throw new Error('Not signed in');
    return data.user.id;
  }

  async listProjects() {
    const { data, error } = await this.sb.from('projects').select('data'); fail(error);
    return (data ?? []).map((r) => normalizeProject(r.data));
  }
  async getProject(id: string) {
    const { data, error } = await this.sb.from('projects').select('data').eq('id', id).maybeSingle(); fail(error);
    return data ? normalizeProject(data.data) : undefined;
  }
  async saveProject(p: Project) {
    const { error } = await this.sb.from('projects').upsert({
      id: p.id, family_id: p.familyId, name: p.name, status: p.status, archived: p.archived, data: p,
      created_at: new Date(p.createdAt).toISOString(), updated_at: new Date(p.updatedAt).toISOString(),
    }); fail(error);
  }
  async deleteProject(id: string) {
    const photos = await this.listPhotos(id);
    if (photos.length) await this.sb.storage.from(BUCKET).remove(photos.map((p) => `${(p as Photo & { path?: string }).path}`).filter(Boolean));
    const { error } = await this.sb.from('projects').delete().eq('id', id); fail(error); // photos rows cascade
  }

  async listPhotos(projectId: string): Promise<Photo[]> {
    const { data, error } = await this.sb.from('photos').select('*').eq('project_id', projectId); fail(error);
    return Promise.all((data ?? []).map(async (r) => {
      const dl = await this.sb.storage.from(BUCKET).download(r.path);
      return { id: r.id, projectId, caption: r.caption, createdAt: new Date(r.created_at).getTime(), blob: dl.data ?? new Blob(), path: r.path } as Photo;
    }));
  }
  async savePhoto(p: Photo) {
    const path = `${await this.uid()}/${p.id}.jpg`;
    const up = await this.sb.storage.from(BUCKET).upload(path, p.blob, { upsert: true, contentType: 'image/jpeg' }); fail(up.error);
    const { error } = await this.sb.from('photos').upsert({ id: p.id, project_id: p.projectId, caption: p.caption, path, created_at: new Date(p.createdAt).toISOString() }); fail(error);
  }
  async deletePhoto(id: string) {
    const { data } = await this.sb.from('photos').select('path').eq('id', id).maybeSingle();
    if (data?.path) await this.sb.storage.from(BUCKET).remove([data.path]);
    const { error } = await this.sb.from('photos').delete().eq('id', id); fail(error);
  }

  async getCatalog(): Promise<CatalogItem[]> {
    const uid = await this.uid();
    const { data, error } = await this.sb.from('catalog_items').select('key,data'); fail(error);
    let items = (data ?? []).map((r) => r.data as CatalogItem);
    const seedItems = seed as CatalogItem[];
    const seedKeys = new Set(seedItems.map((s) => s.key));
    const stale = items.filter((i) => !i.key.startsWith('u_') && !seedKeys.has(i.key)).map((i) => i.key);
    if (stale.length) { await this.sb.from('catalog_items').delete().in('key', stale); items = items.filter((i) => !stale.includes(i.key)); }
    const have = new Set(items.map((i) => i.key));
    const fresh = seedItems.filter((s) => !have.has(s.key));
    if (fresh.length) { const { error: e2 } = await this.sb.from('catalog_items').upsert(fresh.map((f) => ({ owner_id: uid, key: f.key, data: f }))); fail(e2); items.push(...fresh); }
    const order = new Map(seedItems.map((s, i) => [s.key, i]));
    return items.sort((a, b) => (order.get(a.key) ?? 1e6) - (order.get(b.key) ?? 1e6));
  }
  async saveCatalog(items: CatalogItem[]) {
    const uid = await this.uid();
    const { data } = await this.sb.from('catalog_items').select('key');
    const keep = new Set(items.map((i) => i.key));
    const gone = (data ?? []).map((r) => r.key as string).filter((k) => !keep.has(k));
    if (gone.length) await this.sb.from('catalog_items').delete().in('key', gone);
    const { error } = await this.sb.from('catalog_items').upsert(items.map((i) => ({ owner_id: uid, key: i.key, data: i }))); fail(error);
  }

  async getSettings(): Promise<AppSettings> {
    const { data, error } = await this.sb.from('app_settings').select('data').maybeSingle(); fail(error);
    return { ...DEFAULT_SETTINGS, ...((data?.data as Partial<AppSettings>) ?? {}) };
  }
  async saveSettings(s: AppSettings) {
    const uid = await this.uid();
    const { error } = await this.sb.from('app_settings').upsert({ owner_id: uid, data: s }); fail(error);
  }

  async exportAll(): Promise<BackupFile> {
    const [projects, catalog, s] = await Promise.all([this.listProjects(), this.getCatalog(), this.getSettings()]);
    const photos: BackupFile['photos'] = [];
    for (const p of projects) for (const ph of await this.listPhotos(p.id)) photos.push({ id: ph.id, projectId: ph.projectId, caption: ph.caption, createdAt: ph.createdAt, dataUrl: await blobToDataUrl(ph.blob) });
    return { app: 'basement-estimator', version: 1, exportedAt: new Date().toISOString(), projects, catalog, settings: { theme: s.theme, laborSettings: s.laborSettings }, photos };
  }
  async importAll(b: BackupFile, mode: 'merge' | 'replace') {
    if (b.app !== 'basement-estimator' || !Array.isArray(b.projects)) throw new Error('Not a Basement Estimator backup');
    if (mode === 'replace') for (const p of await this.listProjects()) await this.deleteProject(p.id);
    for (const raw of b.projects) await this.saveProject(normalizeProject(raw));
    for (const ph of b.photos ?? []) await this.savePhoto({ id: ph.id, projectId: ph.projectId, caption: ph.caption, createdAt: ph.createdAt, blob: await (await fetch(ph.dataUrl)).blob() });
    if (b.catalog?.length) await this.saveCatalog(b.catalog);
    if (b.settings) { const cur = await this.getSettings(); await this.saveSettings({ ...cur, theme: b.settings.theme ?? cur.theme, laborSettings: b.settings.laborSettings ?? cur.laborSettings }); }
  }
}
