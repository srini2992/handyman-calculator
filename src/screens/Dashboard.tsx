import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Archive, ArchiveRestore, BookOpen, Check, Copy, FolderOpen, HardHat, MapPin, Package, Plus, Search, Settings, ShoppingCart, Trash2, User, Wallet, Clock, TrendingUp, BadgeCheck, Clapperboard, Home } from 'lucide-react';
import { estimate, jobInputs, JOB_LABELS, JOB_TAGLINES, JOB_TYPES, newProject, STATUSES, type JobType, type Project, type Status } from '../engine';
import { repo } from '../storage';
import { useApp } from '../state';
import { TEMPLATES } from '../templates';
import { BasementArt, Logo } from '../ui/art';
import { JOB_ICON, JOB_TINT } from '../ui/jobs';
import { AnimatedMoney, Bar, EmptyState, Modal, StatusPill, TextField, money0, statusDot, useToast } from '../ui/ui';

type Filter = 'All' | Status | 'Archived';
const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
const TPL_ICON: Record<string, typeof Home> = { basic: Home, theater: Clapperboard };

export default function Dashboard() {
  const { catalog, laborSettings } = useApp();
  const nav = useNavigate();
  const toast = useToast();
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<Filter>('All');
  const [creating, setCreating] = useState(false);
  const [tpl, setTpl] = useState(TEMPLATES[0].id);
  const [name, setName] = useState('');
  const [job, setJob] = useState<JobType>('painting');
  const [supply, setSupply] = useState<boolean | null>(null);
  const openCreate = () => { setName(''); setSupply(null); setCreating(true); };

  const load = async () => setProjects((await repo.listProjects()).sort((a, b) => b.updatedAt - a.updatedAt));
  useEffect(() => { void load(); }, []);

  const info = useMemo(() => new Map((projects ?? []).map((p) => {
    const s = estimate(p, catalog, laborSettings).summary;
    return [p.id, { grand: s.grand, quoted: s.quoted, agreed: s.agreed, labor: s.laborFinal, materials: s.materialsFinal, paid: p.payments.reduce((a, x) => a + x.amount, 0) }];
  })), [projects, catalog, laborSettings]);

  const live = (projects ?? []).filter((p) => !p.archived);
  const sum = (f: (p: Project) => boolean, g: (i: { grand: number; paid: number }) => number) => live.filter(f).reduce((a, p) => a + g(info.get(p.id)!), 0);
  const isActive = (p: Project) => p.status === 'Won' || p.status === 'In progress';
  const kpis = [
    { label: 'Open quotes', v: sum((p) => p.status === 'Lead' || p.status === 'Quoted', (i) => i.grand), icon: TrendingUp, tint: 'text-sky-300' },
    { label: 'Active jobs', v: sum(isActive, (i) => i.grand), icon: HardHat, tint: 'text-amber-300' },
    { label: 'Collected', v: sum((p) => isActive(p) || p.status === 'Done', (i) => i.paid), icon: BadgeCheck, tint: 'text-emerald-300' },
    { label: 'Outstanding', v: sum((p) => isActive(p) || p.status === 'Done', (i) => Math.max(0, i.grand - i.paid)), icon: Wallet, tint: 'text-brand-300' },
  ];
  const counts = useMemo(() => {
    const m: Record<string, number> = { All: live.length, Archived: (projects ?? []).filter((p) => p.archived).length };
    STATUSES.forEach((s) => { m[s] = live.filter((p) => p.status === s).length; });
    return m;
  }, [projects]); // eslint-disable-line react-hooks/exhaustive-deps

  const shown = (projects ?? []).filter((p) => {
    if (status === 'Archived') { if (!p.archived) return false; } else if (p.archived) return false;
    else if (status !== 'All' && p.status !== status) return false;
    return `${p.name} ${p.clientName} ${p.address}`.toLowerCase().includes(q.toLowerCase());
  });

  const create = async () => {
    if (supply == null) return;
    const t = TEMPLATES.find((x) => x.id === tpl)!;
    const inputs = job === 'basement' ? { ...t.inputs(), materialsIncluded: supply } : jobInputs(job, supply);
    const fallback = job === 'basement' ? (t.id === 'basic' ? 'New basement' : t.name) : `New ${JOB_LABELS[job].toLowerCase()} job`;
    const p = newProject({ name: name.trim() || fallback }, inputs);
    await repo.saveProject(p); nav(`/project/${p.id}`);
  };
  const duplicate = async (p: Project) => {
    const c = structuredClone(p); const id = crypto.randomUUID();
    Object.assign(c, { id, familyId: id, name: `${p.name} (copy)`, versionLabel: 'Quote v1', createdAt: Date.now(), updatedAt: Date.now() });
    await repo.saveProject(c); await load(); toast('Project duplicated');
  };
  const archive = async (p: Project) => { await repo.saveProject({ ...p, archived: !p.archived, updatedAt: Date.now() }); await load(); toast(p.archived ? 'Restored from archive' : 'Archived'); };
  const del = async (p: Project) => { if (window.confirm(`Delete "${p.name}" and its photos? This cannot be undone.`)) { await repo.deleteProject(p.id); await load(); toast('Project deleted'); } };

  return (
    <div className="pb-28">
      {/* hero */}
      <div className="relative overflow-hidden rounded-b-[2rem] bg-gradient-to-br from-ink-900 via-ink-900 to-ink-800 text-white shadow-lift">
        <div aria-hidden className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-500/25 blur-3xl" />
        <div aria-hidden className="absolute -bottom-24 left-10 h-56 w-56 rounded-full bg-sky-400/10 blur-3xl" />
        <div className="relative mx-auto max-w-5xl px-4 pb-6 pt-[max(1rem,env(safe-area-inset-top))]">
          <header className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5"><Logo className="h-9 w-9" /><span className="text-base font-extrabold tracking-tight">Handyman Estimator</span></div>
            <nav className="flex gap-1">
              <NavIcon to="/pricebook" label="Price book" icon={BookOpen} />
              <NavIcon to="/labor-settings" label="Labor rates" icon={HardHat} />
              <NavIcon to="/settings" label="Settings" icon={Settings} />
            </nav>
          </header>
          <div className="mt-6 grid items-center gap-4 md:grid-cols-[1fr_260px]">
            <div className="animate-fade-up">
              <p className="text-sm font-medium text-ink-300">{greeting()}</p>
              <h1 className="mt-1 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">Your jobs <span className="text-gradient">at a glance</span></h1>
              <button className="btn btn-primary mt-4 hidden md:inline-flex" onClick={openCreate}><Plus className="h-4 w-4" /> New project</button>
            </div>
            <BasementArt className="mx-auto hidden w-full max-w-[260px] drop-shadow-2xl md:block" />
          </div>
          <div className="stagger mt-6 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            {kpis.map((k) => (
              <div key={k.label} className="rounded-2xl border border-white/10 bg-white/[.06] p-3.5 backdrop-blur">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-300"><k.icon className={`h-3.5 w-3.5 ${k.tint}`} />{k.label}</div>
                <AnimatedMoney value={projects ? k.v : 0} className="mt-1 block text-xl font-extrabold sm:text-2xl" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-5xl space-y-4 px-4 pt-5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <input className="input pl-10" placeholder="Search name, client, address" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search projects" />
        </div>
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4" role="tablist" aria-label="Filter by status">
          {(['All', ...STATUSES, 'Archived'] as Filter[]).map((s) => (
            <button key={s} role="tab" aria-selected={status === s} className={`chip ${status === s ? 'chip-on' : ''}`} onClick={() => setStatus(s)}>
              {s !== 'All' && s !== 'Archived' && <i className={`h-2 w-2 rounded-full ${statusDot[s]}`} />}{s}
              <span className={`ml-0.5 rounded-full px-1.5 text-[10px] ${status === s ? 'bg-white/20 dark:bg-ink-900/10' : 'bg-ink-100 dark:bg-ink-700'}`}>{counts[s] ?? 0}</span>
            </button>
          ))}
        </div>

        {projects === null && <div className="grid gap-3 sm:grid-cols-2">{[0, 1, 2, 3].map((k) => <div key={k} className="skeleton h-40" />)}</div>}
        {projects !== null && shown.length === 0 && (
          <EmptyState icon={FolderOpen} title={projects.length ? 'Nothing matches' : 'No projects yet'}>
            {projects.length ? 'Try another search or status.' : 'Create your first estimate: measurements in, materials, labor and a client-ready price out.'}
            {!projects.length && <button className="btn btn-primary mx-auto mt-3" onClick={openCreate}><Plus className="h-4 w-4" /> New project</button>}
          </EmptyState>
        )}
        <div key={status + q.length} className="stagger grid gap-3 sm:grid-cols-2">
          {shown.map((p) => {
            const i = info.get(p.id)!;
            const paidPct = i.grand > 0 ? (i.paid / i.grand) * 100 : 0;
            return (
              <article key={p.id} className="card group relative overflow-hidden p-0 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lift">
                <i aria-hidden className={`absolute inset-y-0 left-0 w-1 ${statusDot[p.status]}`} />
                <Link to={`/project/${p.id}`} className="block p-4 pl-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-bold">{p.name}</h2>
                      <p className="mt-0.5 flex items-center gap-1 truncate text-sm text-ink-500 dark:text-ink-400"><User className="h-3.5 w-3.5 shrink-0" />{p.clientName || 'No client yet'}</p>
                      {p.address && <p className="flex items-center gap-1 truncate text-xs text-ink-400"><MapPin className="h-3 w-3 shrink-0" />{p.address}</p>}
                    </div>
                    <StatusPill status={p.status} />
                  </div>
                  <div className="mt-4 flex items-end justify-between gap-2">
                    <div className="text-xs text-ink-500 dark:text-ink-400">
                      <JobTag type={p.inputs.jobType} sqft={p.inputs.sqft} /> · {p.versionLabel}
                      <span className="mt-0.5 flex items-center gap-1"><Clock className="h-3 w-3" />{new Date(p.updatedAt).toLocaleDateString()}</span>
                    </div>
                    <div className="text-right">
                      {i.agreed && i.quoted - i.grand > 0.5 && <div className="text-xs text-ink-400 line-through">{money0(i.quoted)}</div>}
                      <div className="text-xl font-extrabold tracking-tight text-ink-900 dark:text-white">{money0(i.grand)}</div>
                      {i.agreed && <div className="text-[10px] font-bold uppercase tracking-wide text-emerald-600">Agreed price</div>}
                      <div className="text-[11px] text-ink-500 dark:text-ink-400">Labor {money0(i.labor)} · {p.inputs.materialsIncluded === false ? <span className="font-semibold text-amber-600">client buys materials</span> : <>Materials {money0(i.materials)}</>}</div>
                    </div>
                  </div>
                  {(i.paid > 0 || isActive(p)) && (
                    <div className="mt-3">
                      <div className="mb-1 flex justify-between text-[11px] font-semibold text-ink-500"><span>Paid {money0(i.paid)}</span><span>{Math.round(paidPct)}%</span></div>
                      <Bar pct={paidPct} className="bg-gradient-to-r from-emerald-500 to-emerald-400" h="h-1.5" />
                    </div>
                  )}
                </Link>
                <div className="flex items-center gap-1 border-t border-ink-100 px-3 py-1.5 dark:border-ink-800">
                  <button className="btn btn-ghost btn-sm" onClick={() => duplicate(p)}><Copy className="h-3.5 w-3.5" />Duplicate</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => archive(p)}>{p.archived ? <><ArchiveRestore className="h-3.5 w-3.5" />Unarchive</> : <><Archive className="h-3.5 w-3.5" />Archive</>}</button>
                  <button className="btn btn-ghost btn-sm btn-icon ml-auto text-red-500 hover:bg-red-50 dark:hover:bg-red-950" aria-label={`Delete ${p.name}`} onClick={() => del(p)}><Trash2 className="h-4 w-4" /></button>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      <button className="btn btn-primary fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-5 z-30 h-14 rounded-2xl px-5 text-base md:hidden" onClick={openCreate}>
        <Plus className="h-5 w-5" /> New project
      </button>

      {creating && (
        <Modal title="New project" icon={Plus} onClose={() => setCreating(false)}>
          <div className="space-y-5">
            <div>
              <span className="label">What's the job?</span>
              <div role="radiogroup" aria-label="Job type" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {JOB_TYPES.map((t) => {
                  const Icon = JOB_ICON[t];
                  const on = job === t;
                  return (
                    <button key={t} type="button" role="radio" aria-checked={on} onClick={() => setJob(t)}
                      className={`group relative flex flex-col items-start gap-2 rounded-2xl border-2 p-3 text-left transition-all duration-200 ${on ? 'border-brand-500 bg-brand-50/60 shadow-glow dark:bg-brand-500/10' : 'border-ink-100 hover:-translate-y-0.5 hover:border-ink-200 dark:border-ink-800'}`}>
                      <span className={`grid h-10 w-10 place-items-center rounded-xl transition-transform duration-300 group-hover:scale-110 ${on ? 'bg-brand-500 text-white' : JOB_TINT[t]}`}><Icon className="h-5 w-5" /></span>
                      <span><span className="block text-sm font-bold leading-tight">{JOB_LABELS[t]}</span><span className="block text-[11px] leading-snug text-ink-500 dark:text-ink-400">{JOB_TAGLINES[t]}</span></span>
                      {on && <span className="absolute right-2 top-2 grid h-5 w-5 animate-pop place-items-center rounded-full bg-brand-500 text-white"><Check className="h-3 w-3" /></span>}
                    </button>
                  );
                })}
              </div>
            </div>
            {job === 'basement' && (
              <div className="animate-fade-in">
                <span className="label">Start from</span>
                <div className="grid gap-2 sm:grid-cols-2">
                  {TEMPLATES.map((t) => {
                    const Icon = TPL_ICON[t.id] ?? Home;
                    return (
                      <button key={t.id} onClick={() => setTpl(t.id)} aria-pressed={tpl === t.id}
                        className={`flex items-start gap-3 rounded-2xl border-2 p-3 text-left transition-all ${tpl === t.id ? 'border-brand-500 bg-brand-50/60 dark:bg-brand-500/10' : 'border-ink-100 hover:border-ink-200 dark:border-ink-800'}`}>
                        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${tpl === t.id ? 'bg-brand-500 text-white' : 'bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300'}`}><Icon className="h-4 w-4" /></span>
                        <span><span className="block text-sm font-bold">{t.name}</span><span className="text-xs text-ink-500 dark:text-ink-400">{t.description}</span></span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <div>
              <span className="label">Does this job include material supply?</span>
              <div role="radiogroup" aria-label="Material supply" className="grid gap-2 sm:grid-cols-2">
                {([
                  { v: true, icon: Package, title: 'Yes, I supply materials', desc: 'Materials priced separately from labor, with your markup.' },
                  { v: false, icon: ShoppingCart, title: 'No, share the list', desc: 'Homeowner buys them. You quote labor and share the list.' },
                ] as const).map((o) => {
                  const on = supply === o.v;
                  return (
                    <button key={o.title} type="button" role="radio" aria-checked={on} onClick={() => setSupply(o.v)}
                      className={`flex items-start gap-3 rounded-2xl border-2 p-3 text-left transition-all duration-200 ${on ? 'border-brand-500 bg-brand-50/60 dark:bg-brand-500/10' : 'border-ink-100 hover:border-ink-200 dark:border-ink-800'}`}>
                      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl transition-colors ${on ? 'bg-brand-500 text-white' : 'bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300'}`}><o.icon className="h-4 w-4" /></span>
                      <span><span className="block text-sm font-bold">{o.title}</span><span className="text-xs text-ink-500 dark:text-ink-400">{o.desc}</span></span>
                    </button>
                  );
                })}
              </div>
              {supply == null && <p className="mt-1.5 text-xs text-amber-600">Pick one to continue. You can change it later.</p>}
            </div>
            <TextField label="Project name (optional)" value={name} onChange={setName} placeholder={job === 'basement' ? 'e.g. Smith basement' : `e.g. Smith ${JOB_LABELS[job].toLowerCase()}`} />
            <button className="btn btn-primary w-full" disabled={supply == null} onClick={create}>Create project</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function NavIcon({ to, label, icon: Icon }: { to: string; label: string; icon: typeof Home }) {
  return (
    <Link to={to} className="flex min-h-touch items-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold text-ink-200 transition hover:bg-white/10 hover:text-white" aria-label={label} title={label}>
      <Icon className="h-5 w-5" /><span className="hidden sm:inline">{label}</span>
    </Link>
  );
}

function JobTag({ type, sqft }: { type: JobType; sqft: number }) {
  const Icon = JOB_ICON[type];
  return (
    <span className="inline-flex items-center gap-1 font-medium">
      <span className={`grid h-5 w-5 place-items-center rounded-md ${JOB_TINT[type]}`}><Icon className="h-3 w-3" /></span>
      {type === 'basement' ? `${sqft.toLocaleString()} sq ft` : JOB_LABELS[type]}
    </span>
  );
}
