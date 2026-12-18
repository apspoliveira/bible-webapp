import { Toolbar } from './form';
import { useSyncExternalStore, type ReactNode } from 'react';
import { Segmented } from '@/components/ui/field';
import { cn } from '@/lib/utils';

const DENSITY_KEY = 'resultDensity';
const densityListeners = new Set<() => void>();
function readDensity(): 'comfortable' | 'compact' {
  try {
    return localStorage.getItem(DENSITY_KEY) === 'compact' ? 'compact' : 'comfortable';
  } catch {
    return 'comfortable';
  }
}
export function useDensity() {
  const density = useSyncExternalStore(
    (cb) => {
      densityListeners.add(cb);
      return () => densityListeners.delete(cb);
    },
    readDensity,
    () => 'comfortable' as const,
  );
  const set = (value: 'comfortable' | 'compact') => {
    try {
      localStorage.setItem(DENSITY_KEY, value);
    } catch {
      /* ignore */
    }
    densityListeners.forEach((l) => l());
  };
  return [density, set] as const;
}

export function DensityToggle() {
  const [density, set] = useDensity();
  return (
    <Segmented
      label="Densidade da lista"
      value={density}
      onChange={set}
      options={[
        { value: 'comfortable', label: 'Confortável' },
        { value: 'compact', label: 'Compacta' },
      ]}
    />
  );
}

export function ResultsHeader({ id, title, summary, children }: { id: string; title: string; summary: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="max-w-3xl">
        <h2 id={id} className="font-serif text-xl font-semibold">
          {title}
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-muted" aria-live="polite">
          {summary}
        </p>
      </div>
      <Toolbar>
        {children}
        <DensityToggle />
      </Toolbar>
    </div>
  );
}

/** One result: reference + meta on the left, actions on the right, the text underneath. */
export function ResultCard({ title, meta, actions, children }: { title: ReactNode; meta?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  const [density] = useDensity();
  const compact = density === 'compact';
  return (
    <li className={cn('min-w-0 border border-border bg-surface', compact ? 'rounded-lg px-3 py-2' : 'rounded-2xl p-4')}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <strong className="font-serif text-base">{title}</strong>
          {meta && <div className="text-sm leading-snug text-muted">{meta}</div>}
        </div>
        {actions && <Toolbar className="gap-x-4">{actions}</Toolbar>}
      </div>
      <div className={cn(compact && 'line-clamp-2 [&_p]:mt-0.5 [&_p]:text-sm')}>{children}</div>
    </li>
  );
}

export function ResultList({ children, empty }: { children: ReactNode; empty?: ReactNode }) {
  return (
    <ol className={cn('grid', useDensity()[0] === 'compact' ? 'gap-1.5' : 'gap-3')}>
      {children}
      {empty && <li className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted">{empty}</li>}
    </ol>
  );
}
