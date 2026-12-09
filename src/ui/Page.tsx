import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export default function Page({ title, subtitle, children, right }: { title: string; subtitle?: string; children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl pb-16">
      <header className="sticky top-0 z-20 border-b border-ink-100 bg-white/80 backdrop-blur-xl dark:border-ink-800 dark:bg-ink-950/80">
        <div className="flex items-center gap-3 px-4 py-3">
          <Link to="/" className="btn btn-ghost btn-icon" aria-label="Back to projects"><ArrowLeft className="h-5 w-5" /></Link>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-extrabold tracking-tight">{title}</h1>
            {subtitle && <p className="truncate text-xs text-ink-500 dark:text-ink-400">{subtitle}</p>}
          </div>
          {right}
        </div>
      </header>
      <div className="stagger space-y-4 p-4">{children}</div>
    </div>
  );
}
