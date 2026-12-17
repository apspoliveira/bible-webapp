import { ArrowRight } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { Page, PageHeader } from '@/components/page';
import { NAV_GROUPS } from '@/lib/routes';

/** The front page of a menu area: what it holds, one line per page. */
export function HubPage() {
  const { pathname } = useLocation();
  const group = NAV_GROUPS.find((g) => g.to === pathname);
  if (!group) return null;
  return (
    <Page>
      <PageHeader title={group.label} description={group.summary} />
      <ul className="grid gap-3 sm:grid-cols-2">
        {group.items.map((item) => (
          <li key={item.to}>
            <Link to={item.to} className="group flex h-full items-start gap-3 rounded-2xl border border-border bg-surface p-4 shadow-sm transition-colors hover:border-primary/40 hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary">
              <item.icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1 font-medium group-hover:text-primary">
                  {item.title}
                  <ArrowRight className="size-4 -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" aria-hidden />
                </span>
                <span className="mt-1 block text-sm leading-snug text-muted">{item.description}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  );
}
