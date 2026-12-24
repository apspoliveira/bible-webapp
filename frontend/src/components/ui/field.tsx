import type { ComponentProps, KeyboardEvent, ReactNode } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const control =
  'h-11 w-full rounded-lg border border-[var(--control-border)] bg-surface px-3 text-sm text-foreground shadow-xs transition-colors placeholder:text-muted/80 hover:border-muted/50 focus-visible:outline-2 focus-visible:outline-transparent focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-ring sm:h-10 disabled:cursor-not-allowed disabled:opacity-50';

export function Label({ className, ...props }: ComponentProps<'label'>) {
  // oxlint-disable-next-line jsx-a11y/label-has-associated-control -- the caller gives htmlFor or wraps a control
  return <label className={cn('mb-1.5 block text-sm font-medium text-muted', className)} {...props} />;
}

export function Field({ label, htmlFor, children, className }: { label: string; htmlFor: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}

export function Select({ className, children, ...props }: ComponentProps<'select'>) {
  return (
    <div className="relative">
      <select className={cn(control, 'appearance-none pr-9', className)} {...props}>
        {children}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
    </div>
  );
}

export function SearchInput({ className, ...props }: ComponentProps<'input'>) {
  return (
    <div className="relative">
      <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
      <input type="search" className={cn(control, 'pl-9', className)} {...props} />
    </div>
  );
}

/** Text/number input: same box as Select and SearchInput (height, radius, border, focus, disabled). */
export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(control, className)} {...props} />;
}

/** Checkbox: one size and one accent everywhere. */
export function Checkbox({ className, ...props }: Omit<ComponentProps<'input'>, 'type'>) {
  return <input type="checkbox" className={cn('size-6 shrink-0 cursor-pointer accent-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-50', className)} {...props} />;
}

/** Segmented control (tabs or a pressed-state toggle): same height scale and radius as the other controls. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  role = 'group',
  panelId,
  compact,
}: {
  compact?: boolean;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  label: string;
  role?: 'group' | 'tablist';
  /** id of the tabpanel controlled by the tabs (role="tablist" only). */
  panelId?: string;
}) {
  const tabs = role === 'tablist';
  // Roving tabindex: setas/Home/End movem e activam (conteúdo já carregado, activação automática).
  const onKeyDown = (e: KeyboardEvent) => {
    if (!tabs) return;
    const i = options.findIndex((o) => o.value === value);
    let n = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % options.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + options.length) % options.length;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = options.length - 1;
    if (n < 0) return;
    e.preventDefault();
    onChange(options[n].value);
    (e.currentTarget.querySelectorAll('[role=tab]')[n] as HTMLElement | undefined)?.focus();
  };
  return (
    <div role={role} aria-label={label} onKeyDown={onKeyDown} className={cn(compact ? 'p-0.5' : 'p-1', "inline-flex w-fit max-w-full overflow-x-auto rounded-xl border border-[var(--control-border)] bg-surface-2 shadow-[inset_0_1px_3px_rgb(24_33_58/0.12)]")}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role={tabs ? 'tab' : undefined}
          aria-selected={tabs ? value === o.value : undefined}
          aria-controls={tabs ? panelId : undefined}
          tabIndex={tabs && value !== o.value ? -1 : undefined}
          aria-pressed={tabs ? undefined : value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            compact ? 'min-h-8 shrink-0 cursor-pointer rounded-md px-3 text-sm font-medium transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary' : 'min-h-11 shrink-0 cursor-pointer rounded-lg px-5 text-base font-medium transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
            value === o.value ? 'bg-surface font-semibold text-primary shadow-[0_1px_2px_rgb(24_33_58/0.16),0_8px_14px_-10px_rgb(24_33_58/0.5)]' : 'text-muted hover:bg-surface/60 hover:text-foreground',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Removable pill (a chosen passage, a filter): always fully rounded, same colour logic as other soft elements. */
export function Chip({ children, onRemove, removeLabel }: { children: ReactNode; onRemove?: () => void; removeLabel?: string }) {
  return (
    <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-primary-soft px-3 text-sm text-primary">
      {children}
      {onRemove && (
        <button type="button" aria-label={removeLabel} onClick={onRemove} className="grid size-5 cursor-pointer place-items-center rounded-full hover:bg-primary/15 focus-visible:outline-2 focus-visible:outline-primary">
          <X className="size-3.5" aria-hidden />
        </button>
      )}
    </span>
  );
}

/** A collapsible panel with the shared region look (same radius/border/fill everywhere). */
export function Disclosure({
  summary,
  children,
  className,
  ...props
}: { summary: ReactNode; children: ReactNode; className?: string } & Omit<ComponentProps<'details'>, 'children' | 'summary'>) {
  return (
    <details className={cn('rounded-xl border border-border bg-surface p-3', className)} {...props}>
      <summary className="cursor-pointer text-sm font-medium">{summary}</summary>
      <div className="mt-3">{children}</div>
    </details>
  );
}
