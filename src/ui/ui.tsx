import { useEffect, useState, type ReactNode } from 'react';

export const money = (n: number, d = 2) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: d, maximumFractionDigits: d });
export const money0 = (n: number) => money(n, 0);
export const num = (n: number, d = 2) => n.toLocaleString('en-US', { maximumFractionDigits: d });

export function useMedia(q: string) {
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => { const mq = window.matchMedia(q); const f = () => setM(mq.matches); mq.addEventListener('change', f); f(); return () => mq.removeEventListener('change', f); }, [q]);
  return m;
}

export function NumField({ label, value, onChange, suffix, step, min = 0, hint, className = '', small = false, allowNull = false }: {
  label?: string; value: number | null; onChange: (n: number) => void; suffix?: string; step?: number; min?: number; hint?: string; className?: string; small?: boolean; allowNull?: boolean;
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
        <input
          className={`input ${small ? 'input-sm' : ''} ${suffix ? 'pr-10' : ''}`}
          inputMode="decimal" type="text" value={txt} step={step} aria-label={label}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const v = e.target.value.replace(/[^0-9.\-]/g, '');
            setTxt(v);
            const n = parseFloat(v);
            if (!Number.isNaN(n)) onChange(Math.max(min, n)); else if (v === '') onChange(allowNull ? (null as unknown as number) : 0);
          }}
        />
        {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-stone-500">{suffix}</span>}
      </span>
      {hint && <span className="mt-0.5 block text-xs text-stone-500">{hint}</span>}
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
        ? <textarea className="input min-h-[80px]" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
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
      <select className={`input ${small ? 'input-sm' : ''}`} value={String(value)} onChange={(e) => {
        const o = options.find((x) => String(x.value) === e.target.value)!; onChange(o.value);
      }}>
        {options.map((o) => <option key={String(o.value)} value={String(o.value)}>{o.label}</option>)}
      </select>
    </label>
  );
}

export function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (b: boolean) => void; hint?: string }) {
  return (
    <label className="flex min-h-touch cursor-pointer items-center justify-between gap-3 py-1">
      <span className="text-sm">{label}{hint && <span className="block text-xs text-stone-500">{hint}</span>}</span>
      <input type="checkbox" role="switch" className="h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-stone-300 transition-colors checked:bg-brand-600 dark:bg-stone-700 relative before:absolute before:left-0.5 before:top-0.5 before:h-5 before:w-5 before:rounded-full before:bg-white before:transition-transform checked:before:translate-x-5 before:content-['']" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export function Card({ title, children, right, className = '' }: { title?: string; children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {(title || right) && <div className="mb-2 flex items-center justify-between gap-2">{title && <h3 className="text-sm font-semibold">{title}</h3>}{right}</div>}
      {children}
    </section>
  );
}

export function Accordion({ title, right, children, defaultOpen = false }: { title: ReactNode; right?: ReactNode; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="card p-0">
      <button className="flex min-h-touch w-full items-center justify-between gap-2 px-3 py-2 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="text-sm font-semibold">{title}</span>
        <span className="flex items-center gap-2 text-sm">{right}<span aria-hidden>{open ? '▲' : '▼'}</span></span>
      </button>
      {open && <div className="border-t border-stone-200 p-3 dark:border-stone-800">{children}</div>}
    </div>
  );
}

export function Banner({ kind = 'warn', children }: { kind?: 'warn' | 'info' | 'error'; children: ReactNode }) {
  const c = { warn: 'border-amber-400 bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200', info: 'border-sky-400 bg-sky-50 text-sky-900 dark:bg-sky-950 dark:text-sky-200', error: 'border-red-400 bg-red-50 text-red-900 dark:bg-red-950 dark:text-red-200' }[kind];
  return <div role="alert" className={`rounded-lg border px-3 py-2 text-sm ${c}`}>{children}</div>;
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" onClick={onClose}>
      <div className="max-h-[90vh] w-full overflow-auto rounded-t-2xl bg-white p-4 dark:bg-stone-900 sm:max-w-lg sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between"><h2 className="text-base font-semibold">{title}</h2><button className="btn btn-sm" onClick={onClose} aria-label="Close">Close</button></div>
        {children}
      </div>
    </div>
  );
}

export const statusColor: Record<string, string> = {
  Lead: 'bg-stone-200 text-stone-800', Quoted: 'bg-sky-100 text-sky-800', Won: 'bg-green-100 text-green-800',
  'In progress': 'bg-amber-100 text-amber-800', Done: 'bg-emerald-200 text-emerald-900',
};
