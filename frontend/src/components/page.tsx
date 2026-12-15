import { AlertTriangle, ChevronLeft, ChevronRight, Info, LoaderCircle } from 'lucide-react';
import type { HTMLAttributes, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Field, SearchInput, Select } from '@/components/ui/field';
import { cn, formatNumber } from '@/lib/utils';

export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6 lg:px-10 lg:pt-10', className)}>{children}</div>;
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="area-wash -mx-4 mb-8 flex flex-wrap items-end justify-between gap-4 rounded-2xl px-4 py-5">
      <div className="max-w-2xl">
        <span className="mb-3 block h-1 w-10 rounded-full bg-gradient-to-r from-[var(--area,var(--primary))] to-accent" aria-hidden />
        <h1 className="font-serif text-3xl font-semibold tracking-tight sm:text-[2.1rem]">{title}</h1>
        {description && <p className="mt-2 text-[15px] leading-relaxed text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Section({ children, className, ...props }: { children: ReactNode; className?: string } & HTMLAttributes<HTMLElement>) {
  return (
    <section className={cn('rounded-2xl border border-border bg-surface', className)} {...props}>
      {children}
    </section>
  );
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'error'; children: ReactNode }) {
  const Icon = tone === 'error' ? AlertTriangle : Info;
  return (
    <div
      role={tone === 'error' ? 'alert' : 'note'}
      className={cn(
        'flex gap-3 rounded-xl px-4 py-3 text-sm leading-relaxed',
        tone === 'error' ? 'bg-danger-soft text-danger' : 'bg-primary-soft/60 text-foreground',
      )}
    >
      <Icon className={cn('mt-0.5 size-4 shrink-0', tone === 'error' ? 'text-danger' : 'text-primary')} aria-hidden />
      <div>{children}</div>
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
      <div className="mt-0.5 text-[13px] text-muted">{label}</div>
    </div>
  );
}

export function Pagination({
  page,
  pageCount,
  onChange,
}: {
  page: number;
  pageCount: number;
  onChange: (page: number) => void;
}) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Paginação" className="flex items-center justify-between gap-3">
      <Button variant="secondary" size="sm" onClick={() => onChange(page - 1)} disabled={page <= 0}>
        <ChevronLeft /> Anterior
      </Button>
      <span className="tabular text-[13px] text-muted">
        Página {formatNumber(page + 1)} de {formatNumber(pageCount)}
      </span>
      <Button variant="secondary" size="sm" onClick={() => onChange(page + 1)} disabled={page + 1 >= pageCount}>
        Seguinte <ChevronRight />
      </Button>
    </nav>
  );
}

export interface BookOption {
  value: string;
  label: string;
  chapters: number;
}

/** Book, chapter and free-text filters shared by the list pages. */
export function VerseFilters({
  books,
  book,
  chapter,
  query,
  onBook,
  onChapter,
  onQuery,
  queryLabel,
  queryPlaceholder,
}: {
  books: BookOption[];
  book: string;
  chapter: string;
  query: string;
  onBook: (value: string) => void;
  onChapter: (value: string) => void;
  onQuery: (value: string) => void;
  queryLabel: string;
  queryPlaceholder: string;
}) {
  const selected = books.find((b) => b.value === book);
  return (
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.7fr)_minmax(0,2fr)]">
      <Field label="Livro" htmlFor="filter-book">
        <Select
          id="filter-book"
          value={book}
          onChange={(e) => {
            onBook(e.target.value);
            onChapter('all');
          }}
        >
          <option value="all">Todos os livros</option>
          {books.map((b) => (
            <option key={b.value} value={b.value}>
              {b.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Capítulo" htmlFor="filter-chapter">
        <Select id="filter-chapter" value={chapter} onChange={(e) => onChapter(e.target.value)} disabled={!selected}>
          <option value="all">{selected ? 'Todos' : 'Escolha um livro'}</option>
          {selected &&
            Array.from({ length: selected.chapters }, (_, i) => (
              <option key={i + 1} value={String(i + 1)}>
                {i + 1}
              </option>
            ))}
        </Select>
      </Field>
      <Field label={queryLabel} htmlFor="filter-query">
        <SearchInput id="filter-query" value={query} onChange={(e) => onQuery(e.target.value)} placeholder={queryPlaceholder} />
      </Field>
    </div>
  );
}
