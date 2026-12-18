import { type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** A row of groups: the gap between Clusters is clearly larger than inside one. */
export function Toolbar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('flex flex-wrap items-center gap-x-6 gap-y-2', className)}>{children}</div>;
}

/** Controls of one purpose, packed close together. */
export function Cluster({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <div role={label ? 'group' : undefined} aria-label={label} className={cn('flex flex-wrap items-center gap-1.5', className)}>
      {children}
    </div>
  );
}

/** A named part of a form: a heading, then its fields close underneath; parts are far apart from each other. */
export function FormGroup({ title, hint, children, className }: { title: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <fieldset className={cn('grid gap-3', className)}>
      <legend className="mb-0.5 font-serif text-base font-semibold">{title}</legend>
      {hint && <p className="-mt-1 text-sm leading-relaxed text-muted">{hint}</p>}
      {children}
    </fieldset>
  );
}

/* Page templates for the "form → results" tool pages (Thompson chain, cross references, ...):
   the same skeleton everywhere, so learning one page means knowing them all.
   header (title + summary left, actions right) → context → list of ResultCards → empty row. */

/* Density (expert-tool UI): compact rows show more results per screen; the choice is remembered. */
