import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { estimate, newProject, STATUSES, type Project, type Status } from '../engine';
import { repo } from '../storage';
import { useApp } from '../state';
import { TEMPLATES } from '../templates';
import { Modal, Select, TextField, money0, statusColor } from '../ui/ui';

export default function Dashboard() {
  const { catalog, laborSettings } = useApp();
  const nav = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'All' | Status | 'Archived'>('All');
  const [creating, setCreating] = useState(false);
  const [tpl, setTpl] = useState(TEMPLATES[0].id);
  const [name, setName] = useState('');

  const load = async () => setProjects((await repo.listProjects()).sort((a, b) => b.updatedAt - a.updatedAt));
  useEffect(() => { void load(); }, []);

  const totals = useMemo(() => new Map(projects.map((p) => [p.id, estimate(p, catalog, laborSettings).summary.grand])), [projects, catalog, laborSettings]);
  const shown = projects.filter((p) => {
    if (status === 'Archived') { if (!p.archived) return false; } else if (p.archived) return false;
    else if (status !== 'All' && p.status !== status) return false;
    const hay = `${p.name} ${p.clientName} ${p.address}`.toLowerCase();
    return hay.includes(q.toLowerCase());
  });

  const create = async () => {
    const t = TEMPLATES.find((x) => x.id === tpl)!;
    const p = newProject({ name: name || (t.id === 'basic' ? 'New basement' : t.name) }, t.inputs());
    await repo.saveProject(p); nav(`/project/${p.id}`);
  };
  const duplicate = async (p: Project) => {
    const c = structuredClone(p); const id = crypto.randomUUID();
    Object.assign(c, { id, familyId: id, name: `${p.name} (copy)`, versionLabel: 'Quote v1', createdAt: Date.now(), updatedAt: Date.now() });
    await repo.saveProject(c); await load();
  };
  const archive = async (p: Project) => { await repo.saveProject({ ...p, archived: !p.archived, updatedAt: Date.now() }); await load(); };
  const del = async (p: Project) => { if (window.confirm(`Delete "${p.name}" and its photos? This cannot be undone.`)) { await repo.deleteProject(p.id); await load(); } };

  return (
    <div className="mx-auto max-w-3xl pb-24">
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-stone-200 bg-white/95 px-3 py-2 backdrop-blur dark:border-stone-800 dark:bg-stone-900/95">
        <h1 className="text-lg font-bold">Basement Estimator</h1>
        <nav className="flex gap-1">
          <Link className="btn btn-sm" to="/pricebook">Price book</Link>
          <Link className="btn btn-sm" to="/labor-settings">Labor</Link>
          <Link className="btn btn-sm" to="/settings" aria-label="Settings">⚙</Link>
        </nav>
      </header>
      <div className="space-y-3 p-3">
        <div className="flex gap-2">
          <input className="input" placeholder="Search name, client, address" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search projects" />
          <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Filter by status">
            {['All', ...STATUSES, 'Archived'].map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        {shown.length === 0 && <div className="card text-center text-sm text-stone-500">No projects yet. Tap “New project” to start an estimate.</div>}
        {shown.map((p) => (
          <div key={p.id} className="card">
            <Link to={`/project/${p.id}`} className="block">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-base font-semibold">{p.name} <span className="text-xs font-normal text-stone-500">{p.versionLabel}</span></div>
                  <div className="truncate text-sm text-stone-600 dark:text-stone-400">{p.clientName || 'No client'}{p.address ? ` · ${p.address}` : ''}</div>
                </div>
                <span className={`pill ${statusColor[p.status]}`}>{p.status}</span>
              </div>
              <div className="mt-2 flex items-end justify-between">
                <div className="text-xs text-stone-500">{p.inputs.sqft.toLocaleString()} sq ft · updated {new Date(p.updatedAt).toLocaleDateString()}</div>
                <div className="text-lg font-bold text-brand-700 dark:text-brand-500">{money0(totals.get(p.id) ?? 0)}</div>
              </div>
            </Link>
            <div className="mt-2 flex gap-2">
              <button className="btn btn-sm" onClick={() => duplicate(p)}>Duplicate</button>
              <button className="btn btn-sm" onClick={() => archive(p)}>{p.archived ? 'Unarchive' : 'Archive'}</button>
              <button className="btn btn-sm btn-danger ml-auto" onClick={() => del(p)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-stone-800 dark:bg-stone-900">
        <div className="mx-auto max-w-3xl"><button className="btn btn-primary w-full" onClick={() => setCreating(true)}>+ New project</button></div>
      </div>
      {creating && (
        <Modal title="New project" onClose={() => setCreating(false)}>
          <div className="space-y-3">
            <TextField label="Project name" value={name} onChange={setName} placeholder="e.g. Smith basement" />
            <Select label="Template" value={tpl} onChange={setTpl} options={TEMPLATES.map((t) => ({ value: t.id, label: t.name }))} />
            <p className="text-xs text-stone-500">{TEMPLATES.find((t) => t.id === tpl)?.description}</p>
            <button className="btn btn-primary w-full" onClick={create}>Create</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
