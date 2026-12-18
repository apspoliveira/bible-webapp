import { Search } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { Tooltip } from '@/components/ui/tooltip';
import { isActive, type NavItem } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { usePalette } from './command-palette';

export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
export function Brand({ collapsed }: { collapsed?: boolean }) {
  return (
    <Link to="/" className="flex min-h-11 min-w-11 items-center gap-2.5 rounded-lg px-1 py-1 text-foreground" aria-label="Início">
      <img
        src="https://sabbath-school.adventech.io/assets/logo.png"
        alt=""
        width={32}
        height={32}
        className="size-8 shrink-0 rounded-lg bg-white object-contain p-0.5 shadow-sm"
      />
      {!collapsed && <span className="display text-xl leading-tight">Estudo bíblico</span>}
    </Link>
  );
}

export function NavLink({
  item,
  collapsed,
  onNavigate,
  nested,
  forceActive,
}: {
  item: NavItem;
  collapsed?: boolean;
  onNavigate?: () => void;
  nested?: boolean;
  forceActive?: boolean;
}) {
  const { pathname, search } = useLocation();
  const active = forceActive ?? isActive(item, pathname, search);
  const link = (
    <Link
      to={item.to}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group flex min-h-10 items-center gap-3 rounded-lg px-2.5 py-1 text-sm leading-snug transition-colors lg:min-h-[2.125rem]',
        nested && 'min-h-11 gap-2.5 py-1 text-sm lg:min-h-9',
        active ? 'nav-ribbon relative bg-[var(--area-soft)] font-medium text-[var(--area-text)]' : 'text-foreground/80 hover:bg-surface-2 hover:text-foreground',
        collapsed && 'justify-center px-0',
      )}
    >
      <item.icon className={cn(nested ? 'size-4 shrink-0' : 'size-[18px] shrink-0', active ? 'text-[var(--area-text)]' : 'text-muted group-hover:text-foreground')} aria-hidden />
      {collapsed ? <span className="sr-only">{item.title}</span> : <span>{item.title}</span>}
    </Link>
  );
  return collapsed ? <Tooltip content={item.title}>{link}</Tooltip> : link;
}

export function SearchButton({ collapsed }: { collapsed?: boolean }) {
  const palette = usePalette();
  if (collapsed) {
    return (
      <Tooltip content="Pesquisar">
        <Button variant="ghost" size="icon" onClick={() => palette.open()} aria-label="Pesquisar" className="mx-auto">
          <Search />
        </Button>
      </Tooltip>
    );
  }
  return (
    <button
      type="button"
      onClick={() => palette.open()}
      className="flex h-9 w-full items-center gap-2.5 rounded-lg border border-border bg-surface px-2.5 text-left text-sm text-muted shadow-xs transition-colors hover:border-muted/40 hover:text-foreground"
    >
      <Search className="size-4" aria-hidden />
      <span className="flex-1">Pesquisar…</span>
      <span className="flex gap-0.5">
        <Kbd>{isMac ? '⌘' : 'Ctrl'}</Kbd>
        <Kbd>K</Kbd>
      </span>
    </button>
  );
}
