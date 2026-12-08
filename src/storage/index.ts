import { DexieRepository } from './dexieRepo';
import { SupabaseRepository, cloudEnabled, supabase } from './supabaseRepo';
import type { Repository } from './repository';

/** Local-first (IndexedDB) by default; cloud (Supabase) when VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set at build time. */
export const repo: Repository = cloudEnabled && supabase ? new SupabaseRepository(supabase) : new DexieRepository();
export { cloudEnabled, supabase };
