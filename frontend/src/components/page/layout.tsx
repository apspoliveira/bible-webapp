import { ArrowLeft } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { type ReactNode } from 'react';
import { relatedFor, trailFor } from '@/lib/routes';
import { useNavGroups } from '@/lib/simple-mode';
import { cn } from '@/lib/utils';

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
export function Breadcrumbs({ title }: { title: string }) {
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
                <Link to={crumb.to} className="inline-flex min-h-8 items-center gap-1 rounded hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-primary max-sm:min-h-11">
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
  const groups = useNavGroups();
  return (
    <footer className="mt-16 border-t border-border pt-8">
      <nav aria-label="Mapa da aplicação" className="grid grid-cols-2 gap-x-6 gap-y-8 text-sm sm:grid-cols-3 lg:grid-cols-4">
        {groups.map((group) => (
          <div key={group.label} className={group.items.length > 6 ? 'col-span-2 sm:col-span-1' : undefined}>
            <h2 className="mb-2 font-medium text-foreground">
              <Link to={group.to} className="hover:underline focus-visible:outline-2 focus-visible:outline-primary">{group.label}</Link>
            </h2>
            <ul className="grid gap-0.5">
              {group.items.map((item) => (
                <li key={item.to}>
                  <Link to={item.to} className="inline-flex min-h-8 items-center rounded text-muted hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-primary max-sm:min-h-11">
                    {item.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <p className="mt-8 text-sm text-muted max-sm:hidden">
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
    <header className="area-wash reveal -mx-4 mb-8 flex flex-wrap items-end justify-between gap-4 rounded-2xl px-4 py-5">
      <div className="max-w-2xl">
        <Breadcrumbs title={title} />
        <span className="ornament mb-3 w-28" aria-hidden><i /></span>
        <h1 className="display text-3xl">{title}</h1>
        {description && <p className="mt-2 text-base leading-relaxed text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}
