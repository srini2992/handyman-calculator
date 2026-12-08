import { useState } from 'react';
import { downloadBlob } from '../export/share';
import { hashPin, newSalt } from '../pin';
import { cloudEnabled, repo, supabase } from '../storage';
import type { BackupFile } from '../storage/repository';
import { useApp } from '../state';
import Page from '../ui/Page';
import { Banner, Card, Select } from '../ui/ui';

export default function SettingsScreen() {
  const { settings, saveSettings, reload } = useApp();
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState('');

  const backup = async () => {
    const b = await repo.exportAll();
    downloadBlob(new Blob([JSON.stringify(b)], { type: 'application/json' }), `basement-estimator-backup-${new Date().toISOString().slice(0, 10)}.json`);
    setMsg('Backup downloaded. Keep it somewhere safe (cloud drive or email to yourself).');
  };
  const restore = async (f: File | undefined, mode: 'merge' | 'replace') => {
    if (!f) return;
    if (mode === 'replace' && !window.confirm('Replace ALL current projects and photos with the backup?')) return;
    try { await repo.importAll(JSON.parse(await f.text()) as BackupFile, mode); await reload(); setMsg('Backup restored.'); } catch (e) { setMsg(`Restore failed: ${(e as Error).message}`); }
  };
  const setPinCode = async () => {
    if (!/^\d{4,8}$/.test(pin)) { setMsg('PIN must be 4–8 digits.'); return; }
    const salt = newSalt();
    await saveSettings({ ...settings, pinSalt: salt, pinHash: await hashPin(pin, salt) });
    sessionStorage.setItem('unlocked', '1'); setPin(''); setMsg('PIN set.');
  };

  return (
    <Page title="Settings">
      {msg && <Banner kind="info">{msg}</Banner>}
      <Card title="Storage">
        <p className="text-sm">{cloudEnabled ? 'Cloud sync is ON (Supabase). Data is stored in your Supabase project.' : 'Local-only storage on this device (IndexedDB).'}</p>
        {cloudEnabled && <button className="btn mt-2" onClick={() => void supabase?.auth.signOut()}>Sign out</button>}
      </Card>
      <Card title="Appearance">
        <Select label="Theme" value={settings.theme} onChange={(v) => void saveSettings({ ...settings, theme: v })} options={[{ value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
      </Card>
      <Card title="Backup & restore">
        <p className="mb-2 text-sm text-stone-600 dark:text-stone-400">All data lives only on this device. Export a full JSON backup (projects, photos, price book, labor settings) regularly.</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary" onClick={backup}>Export backup</button>
          <label className="btn cursor-pointer">Import (merge)<input type="file" accept="application/json,.json" className="hidden" onChange={(e) => { void restore(e.target.files?.[0], 'merge'); e.target.value = ''; }} /></label>
          <label className="btn cursor-pointer">Import (replace)<input type="file" accept="application/json,.json" className="hidden" onChange={(e) => { void restore(e.target.files?.[0], 'replace'); e.target.value = ''; }} /></label>
        </div>
      </Card>
      <Card title="PIN lock (optional)">
        <Banner kind="warn">Convenience only, not real security. The PIN hash is stored in the browser on this device and anyone with access to the device’s browser data can bypass it.</Banner>
        {settings.pinHash ? (
          <button className="btn mt-2" onClick={() => void saveSettings({ ...settings, pinHash: null, pinSalt: null })}>Remove PIN</button>
        ) : (
          <div className="mt-2 flex gap-2">
            <input className="input" type="password" inputMode="numeric" placeholder="4–8 digit PIN" aria-label="New PIN" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
            <button className="btn btn-primary" onClick={setPinCode}>Set PIN</button>
          </div>
        )}
      </Card>
      <Card title="About">
        <p className="text-sm text-stone-600 dark:text-stone-400">Internal estimating tool. Prices are estimates; confirm at checkout. Plumbing and electrical must be done by licensed trades and permitted per local rules.</p>
      </Card>
    </Page>
  );
}
