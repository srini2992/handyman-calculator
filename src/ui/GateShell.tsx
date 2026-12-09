import type { ReactNode } from 'react';
import { Logo } from './art';

/** Full-screen centered card used by sign-in, PIN lock and the client PIN screen. */
export default function GateShell({ title, subtitle, children, art }: { title: string; subtitle?: ReactNode; children: ReactNode; art?: ReactNode }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-ink-950 p-5">
      <div aria-hidden className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-brand-600/30 blur-3xl" />
      <div aria-hidden className="absolute -bottom-40 -right-24 h-[28rem] w-[28rem] rounded-full bg-sky-500/10 blur-3xl" />
      <div className="relative w-full max-w-sm animate-scale-in rounded-3xl border border-white/10 bg-white/95 p-6 shadow-lift backdrop-blur dark:bg-ink-900/95">
        <div className="mb-5 flex flex-col items-center gap-3 text-center">
          {art ?? <Logo className="h-14 w-14 drop-shadow-lg" />}
          <div>
            <h1 className="text-xl font-extrabold tracking-tight">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">{subtitle}</p>}
          </div>
        </div>
        <div className="space-y-3">{children}</div>
      </div>
    </div>
  );
}

/** Four (or more) big PIN dots that fill as you type, over a hidden numeric input. */
export function PinInput({ value, onChange, length = 4, onEnter, error }: { value: string; onChange: (v: string) => void; length?: number; onEnter?: () => void; error?: boolean }) {
  return (
    <label className={`relative block ${error ? 'animate-shake' : ''}`}>
      <span className="sr-only">PIN</span>
      <input className="absolute inset-0 h-full w-full cursor-pointer opacity-0" type="password" inputMode="numeric" autoComplete="one-time-code" autoFocus aria-label="PIN" value={value}
        maxLength={length > 4 ? 8 : length} onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, length > 4 ? 8 : length))} onKeyDown={(e) => e.key === 'Enter' && onEnter?.()} />
      <span className="flex justify-center gap-3" aria-hidden>
        {Array.from({ length: Math.max(length, value.length) }).map((_, k) => (
          <span key={k} className={`grid h-14 w-12 place-items-center rounded-2xl border-2 transition-all duration-200 ${k < value.length ? 'scale-105 border-brand-500 bg-brand-50 dark:bg-brand-500/10' : error ? 'border-red-300' : 'border-ink-200 dark:border-ink-700'}`}>
            {k < value.length && <i className="h-3 w-3 animate-pop rounded-full bg-brand-600" />}
          </span>
        ))}
      </span>
    </label>
  );
}

export function Splash() {
  return (
    <div className="grid min-h-screen place-items-center">
      <div className="flex flex-col items-center gap-3">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-ink-200 border-t-brand-500" />
        <p className="text-sm font-medium text-ink-500">Loading…</p>
      </div>
    </div>
  );
}
