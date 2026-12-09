import { useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { cloudEnabled, supabase } from './storage';
import GateShell from './ui/GateShell';

/** Cloud mode only: requires a Supabase email/password sign-in (create your user in the Supabase dashboard; sign-ups stay off). */
export default function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (!cloudEnabled || !supabase) return <>{children}</>;
  if (session === undefined) return <div className="p-6 text-center text-ink-500">Loading…</div>;
  if (session) return <>{children}</>;

  const login = async () => {
    setBusy(true); setErr('');
    const { error } = await supabase!.auth.signInWithPassword({ email, password });
    if (error) setErr(error.message);
    setBusy(false);
  };
  return (
    <GateShell title="Basement Estimator" subtitle="Sign in to sync your projects">
      <input className="input" type="email" autoComplete="email" placeholder="Email" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input className="input" type="password" autoComplete="current-password" placeholder="Password" aria-label="Password" value={password}
        onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && login()} />
      {err && <p className="text-sm text-red-600">{err}</p>}
      <button className="btn btn-primary w-full" disabled={busy || !email || !password} onClick={login}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </GateShell>
  );
}
