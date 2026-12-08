import type { CatalogItem, LaborSettings, Project } from '../engine';

export interface Photo { id: string; projectId: string; caption: string; createdAt: number; blob: Blob }
export interface AppSettings { theme: 'light' | 'dark' | 'system'; pinHash: string | null; pinSalt: string | null; laborSettings: LaborSettings | null }
export interface BackupFile {
  app: 'basement-estimator'; version: 1; exportedAt: string;
  projects: Project[]; catalog: CatalogItem[]; settings: Omit<AppSettings, 'pinHash' | 'pinSalt'>;
  photos: { id: string; projectId: string; caption: string; createdAt: number; dataUrl: string }[];
}

/** Storage boundary. Dexie (IndexedDB) is the default; a Supabase adapter can implement the same interface later. */
export interface Repository {
  listProjects(): Promise<Project[]>;
  getProject(id: string): Promise<Project | undefined>;
  saveProject(p: Project): Promise<void>;
  deleteProject(id: string): Promise<void>;
  listPhotos(projectId: string): Promise<Photo[]>;
  savePhoto(p: Photo): Promise<void>;
  deletePhoto(id: string): Promise<void>;
  getCatalog(): Promise<CatalogItem[]>;
  saveCatalog(items: CatalogItem[]): Promise<void>;
  getSettings(): Promise<AppSettings>;
  saveSettings(s: AppSettings): Promise<void>;
  exportAll(): Promise<BackupFile>;
  importAll(b: BackupFile, mode: 'merge' | 'replace'): Promise<void>;
}
