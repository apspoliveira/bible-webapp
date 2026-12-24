import { ArrowRight } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { Page, PageHeader } from '@/components/page';
import { type NavItem } from '@/lib/routes';
import { useNavGroups } from '@/lib/simple-mode';

const card = 'reveal group relative flex h-full items-start gap-3 overflow-hidden rounded-2xl border border-border bg-surface p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[color-mix(in_oklab,var(--area,var(--primary))_45%,var(--border))] hover:shadow-[0_18px_30px_-22px_var(--area,var(--primary))] focus-visible:outline-2 focus-visible:outline-primary';

function Arrow() {
  return <ArrowRight className="size-4 -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" aria-hidden />;
}

/** The front page of a menu area: where to start, then the rest of its pages. */
export function HubPage() {
  const { pathname } = useLocation();
  const groups = useNavGroups();
  const group = groups.find((g) => g.to === pathname);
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
              <h2 className="eyebrow mb-4">{section}</h2>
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
      <Link to={first.to} className={`${card} area-wash mb-8 items-center gap-5 p-5 sm:p-7`}>
        <span className="hub-icon grid size-14 shrink-0 place-items-center rounded-2xl shadow-sm">
          <first.icon className="size-6" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="eyebrow">Comece aqui</span>
          <span className="display mt-1 flex items-center gap-1 text-2xl group-hover:text-[var(--area-text)]">
            {first.title}
            <Arrow />
          </span>
          <span className="mt-1 block text-sm leading-snug text-muted">{first.description}</span>
        </span>
      </Link>
      {rest.length > 0 && <h2 className="eyebrow mb-4">Mais nesta área</h2>}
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
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--area-soft,var(--primary-soft))] text-[var(--area-text,var(--primary))]"><item.icon className="size-[18px]" aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1 font-medium group-hover:text-[var(--area-text,var(--primary))]">
          {item.title}
          <Arrow />
        </span>
        <span className="mt-1 block text-sm leading-snug text-muted">{item.description}</span>
      </span>
    </Link>
  );
}
