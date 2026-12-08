import { useState } from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './state';
import Dashboard from './screens/Dashboard';
import ProjectPage from './screens/ProjectPage';
import PriceBook from './screens/PriceBook';
import LaborSettingsScreen from './screens/LaborSettingsScreen';
import SettingsScreen from './screens/SettingsScreen';
import AuthGate from './AuthGate';
import ShareView from './screens/ShareView';
import { checkPin } from './pin';

function LockGate({ children }: { children: React.ReactNode }) {
  const { ready, settings } = useApp();
  const [unlocked, setUnlocked] = useState(() => sessionStorage.getItem('unlocked') === '1');
  const [pin, setPin] = useState('');
  const [err, setErr] = useState(false);
  if (!ready) return <div className="p-6 text-center text-stone-500">Loading…</div>;
  if (!settings.pinHash || unlocked) return <>{children}</>;
  const submit = async () => {
    if (await checkPin(pin, settings.pinSalt!, settings.pinHash!)) { sessionStorage.setItem('unlocked', '1'); setUnlocked(true); }
    else { setErr(true); setPin(''); }
  };
  return (
    <div className="mx-auto flex min-h-screen max-w-xs flex-col items-center justify-center gap-3 p-6">
      <h1 className="text-lg font-semibold">Basement Estimator</h1>
      <input className="input text-center text-2xl tracking-widest" type="password" inputMode="numeric" autoFocus value={pin} aria-label="PIN"
        onChange={(e) => { setPin(e.target.value.replace(/\D/g, '')); setErr(false); }} onKeyDown={(e) => e.key === 'Enter' && submit()} />
      {err && <p className="text-sm text-red-600">Wrong PIN</p>}
      <button className="btn btn-primary w-full" onClick={submit}>Unlock</button>
      <p className="text-center text-xs text-stone-500">PIN lock is a convenience only, not real security.</p>
    </div>
  );
}

function AdminApp() {
  return (
    <AuthGate>
    <AppProvider>
      <LockGate>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/project/:id" element={<ProjectPage />} />
          <Route path="/project/:id/:tab" element={<ProjectPage />} />
          <Route path="/pricebook" element={<PriceBook />} />
          <Route path="/labor-settings" element={<LaborSettingsScreen />} />
          <Route path="/settings" element={<SettingsScreen />} />
          <Route path="*" element={<Dashboard />} />
        </Routes>
      </LockGate>
    </AppProvider>
    </AuthGate>
  );
}

export default function App() {
  return (
    <HashRouter>
      <Routes>
        {/* client share page: no admin data, no admin PIN lock */}
        <Route path="/share/:token" element={<ShareView />} />
        <Route path="/*" element={<AdminApp />} />
      </Routes>
    </HashRouter>
  );
}
