import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { defaultLaborSettings, estimate, type CatalogItem, type LaborSettings, type Project } from './engine';
import { repo } from './storage';
import type { AppSettings } from './storage/repository';

interface AppCtx {
  ready: boolean; catalog: CatalogItem[]; setCatalog: (c: CatalogItem[]) => Promise<void>;
  settings: AppSettings; saveSettings: (s: AppSettings) => Promise<void>; laborSettings: LaborSettings; setLaborSettings: (l: LaborSettings) => Promise<void>;
  reload: () => Promise<void>;
}
const Ctx = createContext<AppCtx>(null as unknown as AppCtx);
export const useApp = () => useContext(Ctx);

const defaultSettings: AppSettings = { theme: 'system', pinHash: null, pinSalt: null, laborSettings: null };

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [catalog, setCat] = useState<CatalogItem[]>([]);
  const [settings, setSettings] = useState<AppSettings>(defaultSettings);

  const reload = useCallback(async () => { setCat(await repo.getCatalog()); setSettings(await repo.getSettings()); setReady(true); }, []);
  useEffect(() => { void reload(); }, [reload]);

  useEffect(() => {
    const apply = () => {
      const dark = settings.theme === 'dark' || (settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      document.documentElement.classList.toggle('dark', dark);
    };
    apply();
    const mq = window.matchMedia('(prefers-color-scheme: dark)'); mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [settings.theme]);

  const value = useMemo<AppCtx>(() => ({
    ready, catalog, settings,
    laborSettings: settings.laborSettings ?? defaultLaborSettings(),
    setCatalog: async (c) => { await repo.saveCatalog(c); setCat(c); },
    saveSettings: async (s) => { await repo.saveSettings(s); setSettings(s); },
    setLaborSettings: async (l) => { const s = { ...settings, laborSettings: l }; await repo.saveSettings(s); setSettings(s); },
    reload,
  }), [ready, catalog, settings, reload]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Loads one project, applies immutable edits, auto-saves (debounced) to IndexedDB and recomputes the estimate live. */
export function useProject(id: string) {
  const { catalog, laborSettings } = useApp();
  const [project, setProject] = useState<Project | null | undefined>(undefined);
  const dirty = useRef(false);
  const latest = useRef<Project | null>(null);
  const [saved, setSaved] = useState(true);

  useEffect(() => { let on = true; repo.getProject(id).then((p) => { if (on) { latest.current = p ?? null; setProject(p ?? null); } }); return () => { on = false; }; }, [id]);

  const flush = useCallback(async () => {
    if (dirty.current && latest.current) { dirty.current = false; await repo.saveProject(latest.current); setSaved(true); }
  }, []);

  useEffect(() => {
    if (!dirty.current) return;
    const t = setTimeout(() => { void flush(); }, 400);
    return () => clearTimeout(t);
  }, [project, flush]);
  useEffect(() => {
    const onHide = () => { void flush(); };
    window.addEventListener('pagehide', onHide); document.addEventListener('visibilitychange', onHide);
    return () => { window.removeEventListener('pagehide', onHide); document.removeEventListener('visibilitychange', onHide); void flush(); };
  }, [flush]);

  const update = useCallback((fn: (p: Project) => void) => {
    setProject((prev) => {
      if (!prev) return prev;
      const next = structuredClone(prev);
      fn(next);
      next.updatedAt = Date.now();
      dirty.current = true; latest.current = next; setSaved(false);
      return next;
    });
  }, []);

  const est = useMemo(() => (project ? estimate(project, catalog, laborSettings) : null), [project, catalog, laborSettings]);
  return { project, update, est, saved, flush };
}
