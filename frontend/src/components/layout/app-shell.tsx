import { Dialog as D } from 'radix-ui';
import { House, Library, Menu, Moon, NotebookPen, PanelLeftClose, PanelLeftOpen, Search, Sun, GitFork, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { Toaster } from 'sonner';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { Tooltip } from '@/components/ui/tooltip';
import { ALL_ITEMS, HOME, NAV_GROUPS, isActive, type NavItem } from '@/lib/routes';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { usePalette } from './command-palette';

const COLLAPSE_KEY = 'bibliaSidebarCollapsed';
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

function Brand({ collapsed }: { collapsed?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5 rounded-lg px-1 py-1 text-foreground" aria-label="Início">
      <img
        src="https://sabbath-school.adventech.io/assets/logo.png"
        alt=""
        width={32}
        height={32}
        className="size-8 shrink-0 rounded-lg bg-white object-contain p-0.5 shadow-sm"
      />
      {!collapsed && <span className="font-serif text-[17px] font-semibold tracking-tight">Estudo bíblico</span>}
    </Link>
  );
}

function NavLink({ item, collapsed, onNavigate }: { item: NavItem; collapsed?: boolean; onNavigate?: () => void }) {
  const { pathname, search } = useLocation();
  const active = isActive(item, pathname, search);
  const link = (
    <Link
      to={item.to}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group flex min-h-10 items-center gap-3 rounded-lg px-2.5 py-1 text-[14px] leading-snug transition-colors lg:min-h-[34px]',
        active ? 'bg-primary-soft font-medium text-primary' : 'text-foreground/80 hover:bg-surface-2 hover:text-foreground',
        collapsed && 'justify-center px-0',
      )}
    >
      <item.icon className={cn('size-[18px] shrink-0', active ? 'text-primary' : 'text-muted group-hover:text-foreground')} aria-hidden />
      {collapsed ? <span className="sr-only">{item.title}</span> : <span>{item.title}</span>}
    </Link>
  );
  return collapsed ? <Tooltip content={item.title}>{link}</Tooltip> : link;
}

function SearchButton({ collapsed }: { collapsed?: boolean }) {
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

function ThemeButton({ collapsed, tooltip = true }: { collapsed?: boolean; tooltip?: boolean }) {
  const { theme, toggle } = useTheme();
  const label = theme === 'dark' ? 'Modo claro' : 'Modo escuro';
  const button = (
    <Button variant="ghost" size={collapsed ? 'icon' : 'sm'} onClick={toggle} aria-label={label} className={cn(!collapsed && 'justify-start px-2.5')}>
      {theme === 'dark' ? <Sun /> : <Moon />}
      {!collapsed && label}
    </Button>
  );
  return collapsed && tooltip ? <Tooltip content={label}>{button}</Tooltip> : button;
}

function SidebarNav({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  return (
    <nav aria-label="Navegação principal" className="flex flex-col gap-5 lg:gap-3">
      <div>
        <NavLink item={HOME} collapsed={collapsed} onNavigate={onNavigate} />
      </div>
      {NAV_GROUPS.map((group) => (
        <div key={group.label} className="flex flex-col gap-0.5 lg:gap-0">
          {collapsed ? (
            <div className="mx-auto mb-1 h-px w-6 bg-border" aria-hidden />
          ) : (
            <h2 className="mb-1 px-2.5 lg:mb-0.5 text-xs font-medium text-muted">{group.label}</h2>
          )}
          {group.items.map((item) => (
            <NavLink key={item.to} item={item} collapsed={collapsed} onNavigate={onNavigate} />
          ))}
        </div>
      ))}
    </nav>
  );
}

function Sidebar() {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const toggle = () =>
    setCollapsed((value) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, value ? '0' : '1');
      } catch {
        /* ignore */
      }
      return !value;
    });

  return (
    <aside
      className={cn(
        'hidden shrink-0 flex-col border-r border-border bg-background transition-[width] duration-200 lg:flex',
        collapsed ? 'w-[68px]' : 'w-64',
      )}
    >
      <div className={cn('flex items-center gap-2 px-4 pb-3 pt-4', collapsed && 'flex-col px-2')}>
        <Brand collapsed={collapsed} />
        <Tooltip content={collapsed ? 'Expandir menu' : 'Recolher menu'}>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggle}
            aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
            className={cn('size-8 text-muted', !collapsed && 'ml-auto')}
          >
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          </Button>
        </Tooltip>
      </div>
      <div className={cn('px-3 pb-3', collapsed && 'px-2')}>
        <SearchButton collapsed={collapsed} />
      </div>
      <div className={cn('min-h-0 flex-1 overflow-y-auto px-3 pb-4', collapsed && 'px-2')}>
        <SidebarNav collapsed={collapsed} />
      </div>
      <div className={cn('border-t border-border p-3', collapsed && 'flex justify-center p-2')}>
        <ThemeButton collapsed={collapsed} />
      </div>
    </aside>
  );
}

function MobileTopbar() {
  const [open, setOpen] = useState(false);
  const palette = usePalette();
  const { pathname, search } = useLocation();
  const current = ALL_ITEMS.find((item) => isActive(item, pathname, search));

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background/90 px-3 backdrop-blur lg:hidden">
      <D.Root open={open} onOpenChange={setOpen}>
        <D.Trigger asChild>
          <Button variant="ghost" size="icon" aria-label="Abrir menu">
            <Menu />
          </Button>
        </D.Trigger>
        <D.Portal>
          <D.Overlay className="fixed inset-0 z-50 bg-[#0b1020]/40 data-[state=open]:animate-[fade-in_150ms_ease-out]" />
          <D.Content className="fixed inset-y-0 left-0 z-50 flex w-[min(86vw,300px)] flex-col bg-background shadow-2xl focus:outline-none data-[state=open]:animate-[slide-in_200ms_ease-out]">
            <D.Title className="sr-only">Menu</D.Title>
            <D.Description className="sr-only">Todas as ferramentas de estudo</D.Description>
            <div className="flex items-center justify-between gap-2 p-4">
              <Brand />
              <div className="flex items-center">
                <ThemeButton collapsed tooltip={false} />
                <D.Close asChild>
                  <Button variant="ghost" size="icon" aria-label="Fechar menu"><X /></Button>
                </D.Close>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-6">
              <SidebarNav onNavigate={() => setOpen(false)} />
            </div>
          </D.Content>
        </D.Portal>
      </D.Root>
      <Brand collapsed />
      <span className="min-w-0 flex-1 truncate font-serif text-[16px] font-semibold">{current?.title ?? 'Estudo bíblico'}</span>
      <Button variant="ghost" size="icon" onClick={() => palette.open()} aria-label="Pesquisar">
        <Search />
      </Button>
    </header>
  );
}

const TABS: NavItem[] = [
  HOME,
  { title: 'Prática', description: '', to: '/pratica', icon: NotebookPen },
  { title: 'Biblioteca', description: '', to: '/biblioteca', icon: Library },
  { title: 'Referências', description: '', to: '/referencias', icon: GitFork },
];

function MobileTabbar() {
  const { pathname } = useLocation();
  return (
    <nav
      aria-label="Navegação rápida"
      className="grid shrink-0 grid-cols-4 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      {TABS.map((tab) => {
        const active = tab.to === '/' ? pathname === '/' : pathname.startsWith(tab.to);
        const Icon = tab.to === '/' ? House : tab.icon;
        return (
          <Link
            key={tab.to}
            to={tab.to}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex flex-col items-center gap-1 py-2 text-[11px] font-medium',
              active ? 'text-primary' : 'text-muted',
            )}
          >
            <Icon className="size-5" strokeWidth={active ? 2.25 : 1.75} aria-hidden />
            {tab.title}
          </Link>
        );
      })}
    </nav>
  );
}

export function AppShell() {
  const { pathname, search } = useLocation();
  const { theme } = useTheme();

  useEffect(() => {
    const item = ALL_ITEMS.find((it) => isActive(it, pathname, search));
    if (item) document.title = item === HOME ? 'Estudo bíblico' : `${item.title} · Estudo bíblico`;
  }, [pathname, search]);

  return (
    <div className="flex h-dvh overflow-hidden">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Saltar para o conteúdo
      </a>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopbar />
        <main id="conteudo" className="relative min-h-0 flex-1 overflow-y-auto">
          <Outlet />
        </main>
        <MobileTabbar />
      </div>
      <Toaster theme={theme} position="bottom-right" richColors closeButton />
    </div>
  );
}
