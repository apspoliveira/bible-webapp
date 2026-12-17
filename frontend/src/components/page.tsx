import { AlertTriangle, ArrowLeft, ChevronLeft, ChevronRight, Info, LoaderCircle } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { useSyncExternalStore, type HTMLAttributes, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Field, SearchInput, Segmented, Select } from '@/components/ui/field';
import { NAV_GROUPS, relatedFor, trailFor } from '@/lib/routes';
import { cn, formatNumber } from '@/lib/utils';

export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6 lg:px-10 lg:pt-10', className)}>
      {children}
      <Related />
      <SiteMap />
    </div>
  );
}

/** Where the page is, from the menu. On a phone only the step above is shown ("← Área"). */
function Breadcrumbs({ title }: { title: string }) {
  const { pathname, search } = useLocation();
  const trail = trailFor(pathname, search, title);
  if (trail.length < 2) return null;
  const links = trail.filter((c) => c.to);
  const up = links[links.length - 1];
  return (
    <nav aria-label="Localização" className="mb-2 text-sm text-muted">
      <ol className="flex flex-wrap items-center gap-x-1.5">
        {trail.map((crumb, i) => {
          const last = i === trail.length - 1;
          return (
            <li key={i} className={cn('flex items-center gap-1.5', !last && crumb !== up && 'max-sm:hidden', last && 'max-sm:hidden')} aria-current={last ? 'page' : undefined}>
              {crumb.to ? (
                <Link to={crumb.to} className="inline-flex min-h-8 items-center gap-1 rounded hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-primary">
                  {crumb === up && <ArrowLeft className="size-4 sm:hidden" aria-hidden />}
                  {crumb.label}
                </Link>
              ) : (
                <span className={last ? 'text-foreground' : undefined}>{crumb.label}</span>
              )}
              {!last && <span aria-hidden className="max-sm:hidden">›</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Where people usually go next, one line each. */
function Related() {
  const { pathname } = useLocation();
  const items = relatedFor(pathname);
  if (!items.length) return null;
  return (
    <aside aria-labelledby="veja-tambem" className="mt-12">
      <h2 id="veja-tambem" className="mb-3 font-serif text-lg font-semibold">Veja também</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <li key={item.to}>
            <Link to={item.to} className="flex h-full items-start gap-3 rounded-xl border border-border bg-surface p-3 transition-colors hover:border-primary/40 hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary">
              <item.icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
              <span className="min-w-0">
                <span className="block font-medium">{item.title}</span>
                <span className="mt-0.5 line-clamp-2 block text-sm text-muted">{item.description}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}

/** The menu again, in columns, at the end of each page: every page is a click away from where you stopped. */
function SiteMap() {
  return (
    <footer className="mt-16 border-t border-border pt-8">
      <nav aria-label="Mapa da aplicação" className="grid grid-cols-2 gap-x-6 gap-y-8 text-sm sm:grid-cols-3 lg:grid-cols-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className={group.items.length > 6 ? 'col-span-2 sm:col-span-1' : undefined}>
            <h2 className="mb-2 font-medium text-foreground">
              <Link to={group.to} className="hover:underline focus-visible:outline-2 focus-visible:outline-primary">{group.label}</Link>
            </h2>
            <ul className="grid gap-0.5">
              {group.items.map((item) => (
                <li key={item.to}>
                  <Link to={item.to} className="inline-flex min-h-8 items-center rounded text-muted hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-primary">
                    {item.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <p className="mt-8 text-xs text-muted max-sm:hidden">
        Pesquisar em tudo: <kbd className="rounded border border-border px-1 font-sans">Ctrl</kbd> + <kbd className="rounded border border-border px-1 font-sans">K</kbd>
      </p>
    </footer>
  );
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
        <Breadcrumbs title={title} />
        <span className="mb-3 block h-1 w-10 rounded-full bg-gradient-to-r from-[var(--area,var(--primary))] to-accent" aria-hidden />
        <h1 className="font-serif text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-2 text-base leading-relaxed text-muted">{description}</p>}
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
        tone === 'error' ? 'bg-danger-soft text-danger' : 'bg-primary-soft text-foreground',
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
      <div className="mt-0.5 text-sm text-muted">{label}</div>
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
      <span className="tabular text-sm text-muted">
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

/* Gestalt grouping helpers: proximity first (tight inside a group, wide between groups). */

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
