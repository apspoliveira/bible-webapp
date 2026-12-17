import { ArrowRight } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { Page, PageHeader } from '@/components/page';
import { NAV_GROUPS, type NavItem } from '@/lib/routes';

const card = 'group flex h-full items-start gap-3 rounded-2xl border border-border bg-surface p-4 shadow-sm transition-colors hover:border-primary/40 hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary';

function Arrow() {
  return <ArrowRight className="size-4 -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" aria-hidden />;
}

/** The front page of a menu area: where to start, then the rest of its pages. */
export function HubPage() {
  const { pathname } = useLocation();
  const group = NAV_GROUPS.find((g) => g.to === pathname);
  if (!group) return null;
  const items = group.items as NavItem[];
  const sections = [...new Set(items.map((i) => i.section).filter((x): x is string => Boolean(x)))];
  // an area with named sections (the library) lists them all; the others lead with their main page
  if (sections.length) {
    return (
      <Page>
        <PageHeader title={group.label} description={group.summary} />
        <div className="grid gap-8">
          {sections.map((section) => (
            <section key={section} aria-label={section}>
              <h2 className="mb-3 text-sm font-semibold text-muted">{section}</h2>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {items.filter((i) => i.section === section).map((item) => (
                  <li key={item.to}><ItemCard item={item} /></li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Page>
    );
  }
  const [first, ...rest] = items;
  return (
    <Page>
      <PageHeader title={group.label} description={group.summary} />
      {/* the page most people want, larger and first */}
      <Link to={first.to} className={`${card} mb-6 items-center gap-4 p-5 sm:p-6`}>
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm">
          <first.icon className="size-6" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold uppercase tracking-[0.12em] text-primary">Comece aqui</span>
          <span className="mt-0.5 flex items-center gap-1 font-serif text-xl font-semibold group-hover:text-primary">
            {first.title}
            <Arrow />
          </span>
          <span className="mt-1 block text-sm leading-snug text-muted">{first.description}</span>
        </span>
      </Link>
      {rest.length > 0 && <h2 className="mb-3 text-sm font-semibold text-muted">Mais nesta área</h2>}
      <ul className="grid gap-3 sm:grid-cols-2">
        {rest.map((item) => (
          <li key={item.to}><ItemCard item={item} /></li>
        ))}
      </ul>
    </Page>
  );
}

function ItemCard({ item }: { item: NavItem }) {
  return (
    <Link to={item.to} className={card}>
      <item.icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1 font-medium group-hover:text-primary">
          {item.title}
          <Arrow />
        </span>
        <span className="mt-1 block text-sm leading-snug text-muted">{item.description}</span>
      </span>
    </Link>
  );
}
