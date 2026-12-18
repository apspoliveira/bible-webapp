import { AlertTriangle, Info, LoaderCircle } from 'lucide-react';
import { type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function Section({ children, className, ...props }: { children: ReactNode; className?: string } & HTMLAttributes<HTMLElement>) {
  return (
    <section className={cn('bible-leaf rounded-2xl border border-border bg-surface', className)} {...props}>
      {children}
    </section>
  );
}

export function Notice({ tone = 'info', children, onRetry }: { tone?: 'info' | 'error'; children: ReactNode; /** An error with a way forward: shows «Tentar de novo». */ onRetry?: () => void }) {
  const Icon = tone === 'error' ? AlertTriangle : Info;
  return (
    <div
      role={tone === 'error' ? 'alert' : 'note'}
      className={cn(
        'flex gap-3 rounded-xl px-4 py-3 text-sm leading-relaxed',
        tone === 'error' ? 'bg-danger-soft text-danger' : 'bg-primary-soft text-foreground',
      )}
    >
      <Icon className={cn('mt-0.5 size-4 shrink-0', tone === 'error' ? 'text-danger' : 'text-primary')} aria-hidden />
      <div>
        {children}
        {onRetry && (
          <button type="button" onClick={onRetry} className="mt-2 block min-h-8 rounded font-medium underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-primary">
            Tentar de novo
          </button>
        )}
      </div>
    </div>
  );
}

export function Loading({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="py-10">
      <div className="mb-6 flex items-center justify-center gap-2 text-sm text-muted">
        <LoaderCircle className="size-4 animate-spin text-primary" aria-hidden />
        {children}
      </div>
      <div className="grid gap-3" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-16 rounded-2xl" style={{ animationDelay: `${i * 120}ms`, opacity: 1 - i * 0.18 }} />
        ))}
      </div>
    </div>
  );
}

export function Stat({ value, label, emphasis }: { value: ReactNode; label: string; emphasis?: boolean }) {
  return (
    <div>
      <div className={cn('tabular font-serif font-semibold tracking-tight', emphasis ? 'text-3xl' : 'text-2xl')}>{value}</div>
      <div className="mt-0.5 text-sm text-muted">{label}</div>
    </div>
  );
}
