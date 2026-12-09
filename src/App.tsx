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
import GateShell, { PinInput, Splash } from './ui/GateShell';
import { ToastProvider } from './ui/ui';

function LockGate({ children }: { children: React.ReactNode }) {
  const { ready, settings } = useApp();
  const [unlocked, setUnlocked] = useState(() => sessionStorage.getItem('unlocked') === '1');
  const [pin, setPin] = useState('');
  const [err, setErr] = useState(false);
  if (!ready) return <Splash />;
  if (!settings.pinHash || unlocked) return <>{children}</>;
  const submit = async () => {
    if (await checkPin(pin, settings.pinSalt!, settings.pinHash!)) { sessionStorage.setItem('unlocked', '1'); setUnlocked(true); }
    else { setErr(true); setPin(''); }
  };
  return (
    <GateShell title="Welcome back" subtitle="Enter your PIN to unlock">
      <PinInput value={pin} length={Math.max(4, pin.length)} error={err} onChange={(v) => { setPin(v); setErr(false); }} onEnter={submit} />
      {err && <p className="text-center text-sm font-medium text-red-600">Wrong PIN, try again</p>}
      <button className="btn btn-primary w-full" disabled={pin.length < 4} onClick={submit}>Unlock</button>
      <p className="text-center text-xs text-ink-500">PIN lock is a convenience only, not real security.</p>
    </GateShell>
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
      <ToastProvider>
      <Routes>
        {/* client share page: no admin data, no admin PIN lock */}
        <Route path="/share/:token" element={<ShareView />} />
        <Route path="/*" element={<AdminApp />} />
      </Routes>
      </ToastProvider>
    </HashRouter>
  );
}
