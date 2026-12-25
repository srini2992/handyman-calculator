import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Check, ChevronDown, Info, Minus, Plus, X, XCircle, type LucideIcon } from 'lucide-react';

export const money = (n: number, d = 2) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: d, maximumFractionDigits: d });
export const money0 = (n: number) => money(n, 0);
export const num = (n: number, d = 2) => n.toLocaleString('en-US', { maximumFractionDigits: d });

export function useMedia(q: string) {
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => { const mq = window.matchMedia(q); const f = () => setM(mq.matches); mq.addEventListener('change', f); f(); return () => mq.removeEventListener('change', f); }, [q]);
  return m;
}
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Smoothly animates from the previous value to the new one (ease-out), respecting reduced-motion. */
export function useCountUp(target: number, ms = 600) {
  const [v, setV] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (reducedMotion() || from.current === target) { from.current = target; setV(target); return; }
    const start = performance.now(); const a = from.current; let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / ms); const e = 1 - Math.pow(1 - k, 3);
      setV(a + (target - a) * e);
      if (k < 1) raf = requestAnimationFrame(tick); else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); from.current = target; };
  }, [target, ms]);
  return v;
}
export function AnimatedMoney({ value, className = '', decimals = 0 }: { value: number; className?: string; decimals?: number }) {
  const v = useCountUp(value);
  return <span className={`tabular-nums ${className}`}>{money(v, decimals)}</span>;
}

/* ---------------- form fields ---------------- */

export function NumField({ label, value, onChange, suffix, prefix, step, min = 0, hint, className = '', small = false, allowNull = false, placeholder }: {
  label?: string; value: number | null; onChange: (n: number) => void; suffix?: string; prefix?: string; step?: number; min?: number; hint?: string; className?: string; small?: boolean; allowNull?: boolean; placeholder?: string;
}) {
  const [txt, setTxt] = useState(value == null ? '' : String(value));
  useEffect(() => {
    const cur = txt === '' ? (allowNull ? null : 0) : parseFloat(txt);
    if (cur !== value && !(Number.isNaN(cur as number) && value === 0)) setTxt(value == null ? '' : String(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <label className={`block ${className}`}>
      {label && <span className="label">{label}</span>}
      <span className="relative block">
        {prefix && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-400">{prefix}</span>}
        <input
          className={`input tabular-nums ${small ? 'input-sm' : ''} ${suffix ? 'pr-11' : ''} ${prefix ? 'pl-7' : ''}`}
          inputMode="decimal" type="text" value={txt} step={step} aria-label={label} placeholder={placeholder}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const v = e.target.value.replace(/[^0-9.\-]/g, '');
            setTxt(v);
            const n = parseFloat(v);
            if (!Number.isNaN(n)) onChange(Math.max(min, n)); else if (v === '') onChange(allowNull ? (null as unknown as number) : 0);
          }}
        />
        {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-ink-400">{suffix}</span>}
      </span>
      {hint && <span className="mt-1 block text-xs text-ink-500 dark:text-ink-400">{hint}</span>}
    </label>
  );
}

export function TextField({ label, value, onChange, type = 'text', multiline, placeholder, className = '' }: {
  label?: string; value: string; onChange: (s: string) => void; type?: string; multiline?: boolean; placeholder?: string; className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="label">{label}</span>}
      {multiline
        ? <textarea className="input min-h-[88px]" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
        : <input className="input" type={type} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />}
    </label>
  );
}

export function Select<T extends string | number>({ label, value, onChange, options, className = '', small = false }: {
  label?: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; className?: string; small?: boolean;
}) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="label">{label}</span>}
      <span className="relative block">
        <select className={`input appearance-none pr-9 ${small ? 'input-sm' : ''}`} value={String(value)} onChange={(e) => {
          const o = options.find((x) => String(x.value) === e.target.value)!; onChange(o.value);
        }}>
          {options.map((o) => <option key={String(o.value)} value={String(o.value)}>{o.label}</option>)}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
      </span>
    </label>
  );
}

export function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (b: boolean) => void; hint?: string }) {
  return (
    <label className="group flex min-h-touch cursor-pointer items-center justify-between gap-3 py-1">
      <span className="text-sm font-medium">{label}{hint && <span className="block text-xs font-normal text-ink-500 dark:text-ink-400">{hint}</span>}</span>
      <span className="relative inline-flex shrink-0">
        <input type="checkbox" role="switch" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-7 w-12 rounded-full bg-ink-200 transition-colors duration-200 peer-checked:bg-brand-500 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500/50 dark:bg-ink-700" />
        <span className="absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform duration-200 ease-[cubic-bezier(.3,1.4,.6,1)] peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

/** Big − value + control for rates and counts. */
export function Stepper({ value, onChange, step = 5, min = 0, prefix = '', suffix = '', label }: { value: number; onChange: (n: number) => void; step?: number; min?: number; prefix?: string; suffix?: string; label: string }) {
  const [bump, setBump] = useState(0);
  const go = (d: number) => { onChange(Math.max(min, Math.round((value + d) * 100) / 100)); setBump((b) => b + 1); };
  return (
    <div className="flex items-center gap-1.5" role="group" aria-label={label}>
      <button type="button" className="btn btn-icon h-10 w-10" aria-label={`Decrease ${label}`} onClick={() => go(-step)} disabled={value <= min}><Minus className="h-4 w-4" /></button>
      <label className="relative">
        <span className="sr-only">{label}</span>
        {prefix && <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-ink-400">{prefix}</span>}
        <input key={bump} className={`input h-10 min-h-0 text-center text-base font-bold tabular-nums ${bump ? 'animate-pop' : ''} ${prefix ? 'pl-5' : ''} ${suffix.length > 2 ? 'w-[7rem] pr-10' : 'w-[5.5rem]'}`} inputMode="decimal" value={value}
          onFocus={(e) => e.target.select()} onChange={(e) => { const n = parseFloat(e.target.value.replace(/[^0-9.]/g, '')); onChange(Number.isNaN(n) ? 0 : Math.max(min, n)); }} />
        {suffix && <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-ink-400">{suffix}</span>}
      </label>
      <button type="button" className="btn btn-icon h-10 w-10" aria-label={`Increase ${label}`} onClick={() => go(step)}><Plus className="h-4 w-4" /></button>
    </div>
  );
}

/** Pill tabs with a sliding indicator. */
export function Segmented<T extends string>({ value, onChange, options, className = '', size = 'md' }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; className?: string; size?: 'sm' | 'md' }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [ind, setInd] = useState<{ left: number; width: number } | null>(null);
  useLayoutEffect(() => {
    const el = wrap.current?.querySelector<HTMLButtonElement>(`[data-v="${CSS.escape(String(value))}"]`);
    if (el) setInd({ left: el.offsetLeft, width: el.offsetWidth });
  }, [value, options.length]);
  return (
    <div ref={wrap} role="tablist" className={`no-scrollbar relative flex overflow-x-auto rounded-xl bg-ink-100 p-1 dark:bg-ink-800 ${className}`}>
      {ind && <span aria-hidden className="absolute bottom-1 top-1 rounded-lg bg-white shadow-sm transition-all duration-300 ease-[cubic-bezier(.2,.8,.2,1)] dark:bg-ink-600" style={{ left: ind.left, width: ind.width }} />}
      {options.map((o) => (
        <button key={o.value} data-v={o.value} role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)}
          className={`relative z-10 flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 font-semibold transition-colors ${size === 'sm' ? 'min-h-[32px] text-xs' : 'min-h-[38px] text-sm'} ${value === o.value ? 'text-ink-900 dark:text-white' : 'text-ink-500 hover:text-ink-700 dark:text-ink-400'}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------------- containers ---------------- */

export function Card({ title, subtitle, icon: Icon, children, right, className = '', tone = 'brand' }: { title?: ReactNode; subtitle?: ReactNode; icon?: LucideIcon; children: ReactNode; right?: ReactNode; className?: string; tone?: 'brand' | 'ink' | 'green' | 'sky' | 'violet' }) {
  const tones = { brand: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15', ink: 'bg-ink-100 text-ink-700 dark:bg-ink-800 dark:text-ink-200', green: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15', sky: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15', violet: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15' };
  return (
    <section className={`card ${className}`}>
      {(title || right) && (
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {Icon && <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${tones[tone]}`}><Icon className="h-[18px] w-[18px]" /></span>}
            <div className="min-w-0">
              {title && <h3 className="text-[15px] font-bold leading-tight">{title}</h3>}
              {subtitle && <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">{subtitle}</p>}
            </div>
          </div>
          {right && <div className="shrink-0">{right}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Accordion({ title, right, children, defaultOpen = false, icon: Icon }: { title: ReactNode; right?: ReactNode; children: ReactNode; defaultOpen?: boolean; icon?: LucideIcon }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="card overflow-hidden p-0">
      <button className="flex min-h-[52px] w-full items-center justify-between gap-2 px-4 py-2 text-left transition-colors hover:bg-ink-50/70 dark:hover:bg-ink-800/50" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="flex min-w-0 items-center gap-2.5 text-sm font-semibold">{Icon && <Icon className="h-4 w-4 shrink-0 text-ink-400" />}{title}</span>
        <span className="flex items-center gap-2 text-sm">{right}<ChevronDown aria-hidden className={`h-4 w-4 text-ink-400 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} /></span>
      </button>
      {open && <div className="animate-slide-down border-t border-ink-100 p-4 dark:border-ink-800">{children}</div>}
    </div>
  );
}

export function Banner({ kind = 'warn', children }: { kind?: 'warn' | 'info' | 'error' | 'success'; children: ReactNode }) {
  const c = {
    warn: ['border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200', AlertTriangle],
    info: ['border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/50 dark:text-sky-200', Info],
    error: ['border-red-200 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200', XCircle],
    success: ['border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200', Check],
  }[kind] as [string, LucideIcon];
  const Icon = c[1];
  return <div role="alert" className={`flex animate-fade-in items-start gap-2.5 rounded-xl border px-3 py-2.5 text-sm ${c[0]}`}><Icon className="mt-0.5 h-4 w-4 shrink-0" /><div className="min-w-0 flex-1">{children}</div></div>;
}

export function Modal({ title, onClose, children, icon: Icon }: { title: string; onClose: () => void; children: ReactNode; icon?: LucideIcon }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', k);
    const o = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = o; };
  }, [onClose]);
  return createPortal(
    <div className="no-print fixed inset-0 z-50 flex animate-fade-in items-end justify-center bg-ink-950/50 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal aria-label={title} className="max-h-[92vh] w-full animate-sheet-up overflow-auto rounded-t-3xl bg-white p-5 pb-safe shadow-lift dark:bg-ink-900 sm:max-w-lg sm:animate-scale-in sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto -mt-2 mb-3 h-1.5 w-10 rounded-full bg-ink-200 dark:bg-ink-700 sm:hidden" />
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2.5 text-lg font-bold">{Icon && <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15"><Icon className="h-5 w-5" /></span>}{title}</h2>
          <button className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function EmptyState({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-ink-200 px-6 py-10 text-center dark:border-ink-700">
      <span className="grid h-14 w-14 animate-float place-items-center rounded-2xl bg-gradient-to-br from-brand-100 to-amber-50 text-brand-600 dark:from-brand-500/20 dark:to-transparent"><Icon className="h-7 w-7" /></span>
      <p className="font-semibold">{title}</p>
      {children && <div className="max-w-sm text-sm text-ink-500 dark:text-ink-400">{children}</div>}
    </div>
  );
}

/* ---------------- data viz ---------------- */

export function ProgressRing({ pct, size = 120, stroke = 12, children, color = 'url(#ringGrad)' }: { pct: number; size?: number; stroke?: number; children?: ReactNode; color?: string }) {
  const r = (size - stroke) / 2; const c = 2 * Math.PI * r;
  const [shown, setShown] = useState(0);
  useEffect(() => { const t = requestAnimationFrame(() => setShown(Math.max(0, Math.min(100, pct)))); return () => cancelAnimationFrame(t); }, [pct]);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" role="img" aria-label={`${Math.round(pct)}%`}>
        <defs><linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#10b981" /><stop offset="100%" stopColor="#34d399" /></linearGradient></defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-ink-100 dark:stroke-ink-800" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} stroke={color} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - shown / 100)} style={{ transition: 'stroke-dashoffset 1s cubic-bezier(.2,.8,.2,1)' }} />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-center"><div>{children}</div></div>
    </div>
  );
}

export interface Slice { label: string; value: number; color: string }
export function Donut({ data, size = 168, stroke = 22, children }: { data: Slice[]; size?: number; stroke?: number; children?: ReactNode }) {
  const total = data.reduce((a, d) => a + Math.max(0, d.value), 0) || 1;
  const r = (size - stroke) / 2; const c = 2 * Math.PI * r;
  const [on, setOn] = useState(false);
  useEffect(() => { const t = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(t); }, []);
  let acc = 0;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" role="img" aria-label="Cost breakdown">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-ink-100 dark:stroke-ink-800" />
        {data.filter((d) => d.value > 0).map((d) => {
          const len = (d.value / total) * c; const off = acc; acc += len;
          return <circle key={d.label} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={d.color} strokeWidth={stroke}
            strokeDasharray={`${on ? Math.max(0, len - 2) : 0} ${c}`} strokeDashoffset={-off} style={{ transition: 'stroke-dasharray .9s cubic-bezier(.2,.8,.2,1)' }}><title>{d.label}</title></circle>;
        })}
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-center"><div>{children}</div></div>
    </div>
  );
}

export function Bar({ pct, className = 'bg-gradient-to-r from-brand-500 to-amber-400', h = 'h-2' }: { pct: number; className?: string; h?: string }) {
  const [w, setW] = useState(0);
  useEffect(() => { const t = requestAnimationFrame(() => setW(Math.max(0, Math.min(100, pct)))); return () => cancelAnimationFrame(t); }, [pct]);
  return <div className={`${h} overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800`}><div className={`h-full rounded-full ${className}`} style={{ width: `${w}%`, transition: 'width .8s cubic-bezier(.2,.8,.2,1)' }} /></div>;
}

/* ---------------- toasts ---------------- */

interface ToastItem { id: number; msg: string; action?: { label: string; onClick: () => void } }
const ToastCtx = createContext<(msg: string, action?: ToastItem['action']) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((msg: string, action?: ToastItem['action']) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x.slice(-2), { id, msg, action }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), action ? 6000 : 3000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="no-print pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className="pointer-events-auto flex animate-fade-up items-center gap-3 rounded-2xl bg-ink-900 py-2.5 pl-4 pr-2 text-sm font-medium text-white shadow-lift dark:bg-white dark:text-ink-900">
            <Check className="h-4 w-4 text-emerald-400 dark:text-emerald-600" />{t.msg}
            {t.action && <button className="rounded-lg px-2.5 py-1 font-bold text-brand-400 hover:bg-white/10 dark:text-brand-600" onClick={() => { t.action!.onClick(); setItems((x) => x.filter((i) => i.id !== t.id)); }}>{t.action.label}</button>}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------------- status ---------------- */

export const statusColor: Record<string, string> = {
  Lead: 'bg-ink-100 text-ink-700 dark:bg-ink-800 dark:text-ink-200',
  Quoted: 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300',
  Won: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  'In progress': 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  Done: 'bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300',
};
export const statusDot: Record<string, string> = { Lead: 'bg-ink-400', Quoted: 'bg-sky-500', Won: 'bg-emerald-500', 'In progress': 'bg-amber-500', Done: 'bg-violet-500' };
export function StatusPill({ status }: { status: string }) {
  return <span className={`pill ${statusColor[status]}`}><i className={`h-1.5 w-1.5 rounded-full ${statusDot[status]}`} />{status}</span>;
}
