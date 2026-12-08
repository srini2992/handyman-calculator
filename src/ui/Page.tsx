import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export default function Page({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl pb-10">
      <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-stone-200 bg-white/95 px-3 py-2 backdrop-blur dark:border-stone-800 dark:bg-stone-900/95">
        <Link to="/" className="btn btn-sm" aria-label="Back to projects">←</Link>
        <h1 className="flex-1 text-lg font-bold">{title}</h1>
        {right}
      </header>
      <div className="space-y-3 p-3">{children}</div>
    </div>
  );
}
