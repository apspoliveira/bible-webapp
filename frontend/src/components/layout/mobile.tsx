import { AppearanceButton } from './appearance-dialog';
import { Dialog as D } from 'radix-ui';
import { House, Menu, Search, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Button } from '@/components/ui/button';
import { ALL_ITEMS, BACKUP, HOME, groupOf, isActive, type NavItem } from '@/lib/routes';
import { useNavGroups } from '@/lib/simple-mode';
import { cn } from '@/lib/utils';
import { usePalette } from './command-palette';
import { Brand, NavLink } from './nav-parts';
import { openAssistant } from './appearance';
import { SidebarNav } from './sidebar';

export function MobileTopbar() {
  const [open, setOpen] = useState(false);
  const palette = usePalette();
  const { pathname, search } = useLocation();
  const current = ALL_ITEMS.find((item) => isActive(item, pathname, search));

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background px-3 lg:hidden">
      <D.Root open={open} onOpenChange={setOpen}>
        <D.Trigger asChild>
          <Button variant="ghost" size="icon" aria-label="Abrir menu">
            <Menu />
          </Button>
        </D.Trigger>
        <D.Portal>
          <D.Overlay className="fixed inset-0 z-50 bg-[#0b1020]/40 data-[state=open]:animate-[fade-in_150ms_ease-out]" />
          <D.Content className="fixed inset-y-0 left-0 z-50 flex w-[min(86vw,300px)] flex-col bg-background shadow-2xl focus:outline-2 focus:outline-transparent data-[state=open]:animate-[slide-in_200ms_ease-out]">
            <D.Title className="sr-only">Menu</D.Title>
            <D.Description className="sr-only">Todas as ferramentas de estudo</D.Description>
            <div className="flex items-center justify-between gap-2 p-4">
              <Brand />
              <div className="flex items-center">
                <D.Close asChild>
                  <Button variant="ghost" size="icon" aria-label="Fechar menu"><X /></Button>
                </D.Close>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-6">
              <SidebarNav onNavigate={() => setOpen(false)} />
              <NavLink item={BACKUP} onNavigate={() => setOpen(false)} />
            </div>
          </D.Content>
        </D.Portal>
      </D.Root>
      <Brand collapsed />
      <span className="min-w-0 flex-1 truncate font-serif text-base font-semibold">{current?.title ?? 'Estudo bíblico'}</span>
      <AppearanceButton collapsed />
      <Button variant="ghost" size="icon" onClick={openAssistant} aria-label="Assistente IA">
        <Sparkles />
      </Button>
      <Button variant="ghost" size="icon" onClick={() => palette.open()} aria-label="Pesquisar">
        <Search />
      </Button>
    </header>
  );
}

export function MobileTabbar() {
  const groups = useNavGroups();
  const TABS: NavItem[] = [
    HOME,
    ...groups.filter((g) => !g.secondary).map((g) => ({ title: g.label, description: g.summary, to: g.to, icon: g.icon })),
  ];
  const { pathname, search } = useLocation();
  const current = groupOf(pathname, search)?.label;
  return (
    <nav
      aria-label="Navegação rápida"
      className="grid shrink-0 grid-flow-col auto-cols-fr border-t border-border bg-background pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {TABS.map((tab) => {
        const active = tab.to === '/' ? pathname === '/' : tab.title === current;
        const Icon = tab.to === '/' ? House : tab.icon;
        return (
          <Link
            key={tab.to}
            to={tab.to}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex min-h-12 flex-col items-center justify-center gap-1 py-2 text-xs font-medium',
              active ? 'text-primary' : 'text-muted',
            )}
          >
            <Icon className="size-5" strokeWidth={active ? 2.25 : 1.75} aria-hidden />
            {groups.find((g) => g.label === tab.title)?.short ?? tab.title}
          </Link>
        );
      })}
    </nav>
  );
}
