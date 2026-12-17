import { ReadingButton } from '@/components/layout/reading-button';
import { Dialog as D } from 'radix-ui';
import { ChevronDown, House, Menu, Moon, Palette, PanelLeftClose, PanelLeftOpen, Search, Sparkles, Sun, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { Toaster } from 'sonner';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { Tooltip } from '@/components/ui/tooltip';
import { AREA_KEY, ALL_ITEMS, HOME, NAV_GROUPS, groupOf, isActive, type NavItem } from '@/lib/routes';
import { LOOKS, useTheme, type Look } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { usePalette } from './command-palette';

const COLLAPSE_KEY = 'bibliaSidebarCollapsed';
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

function Brand({ collapsed }: { collapsed?: boolean }) {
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

function NavLink({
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
        active ? 'relative bg-[var(--area-soft)] font-medium text-[var(--area-text)] before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-[var(--area,var(--primary))]' : 'text-foreground/80 hover:bg-surface-2 hover:text-foreground',
        collapsed && 'justify-center px-0',
      )}
    >
      <item.icon className={cn(nested ? 'size-4 shrink-0' : 'size-[18px] shrink-0', active ? 'text-[var(--area-text)]' : 'text-muted group-hover:text-foreground')} aria-hidden />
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

function LookSelect({ collapsed }: { collapsed?: boolean }) {
  const { look, setLook } = useTheme();
  if (collapsed) return null;
  return (
    <label className="flex items-center gap-2 px-2.5 py-1 text-sm text-muted">
      <Palette className="size-4 shrink-0" aria-hidden />
      <span className="sr-only">Aspeto</span>
      <select
        value={look}
        onChange={(e) => setLook(e.target.value as Look)}
        className="min-w-0 flex-1 rounded-md border border-border bg-surface px-2 py-1 text-sm text-foreground"
        title={LOOKS.find((l) => l.id === look)?.hint}
      >
        {LOOKS.map((l) => (
          <option key={l.id} value={l.id}>{l.label}</option>
        ))}
      </select>
    </label>
  );
}

/** The assistant (src/js/study-assistant.js) is opened from the shell: its floating button covered the text. */
function openAssistant() {
  document.querySelector<HTMLButtonElement>('#study-assistant .sa-launch')?.click();
}

function AssistantButton({ collapsed }: { collapsed?: boolean }) {
  return (
    <Button variant="ghost" size={collapsed ? 'icon' : 'sm'} onClick={openAssistant} aria-label="Assistente IA" title="Assistente IA" className={collapsed ? undefined : 'w-full justify-start'}>
      <Sparkles />
      {!collapsed && 'Assistente IA'}
    </Button>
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

const OPEN_KEY = 'bibliaMenuOpen';

function readOpen(): string[] | null {
  try {
    const value = JSON.parse(localStorage.getItem(OPEN_KEY) || 'null');
    return Array.isArray(value) ? value.filter((v) => typeof v === 'string') : null;
  } catch {
    return null;
  }
}

/** Sections by what one wants to do (read and study, themes, practise, library) and then the occasional tools; the one of the current page is open, the others fold. */
function SidebarNav({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const { pathname, search } = useLocation();
  const current = groupOf(pathname, search)?.label;
  const [open, setOpen] = useState<string[]>(() => readOpen() ?? [current ?? 'Ler e estudar']);

  // arriving at a page opens its section, without closing the ones the person opened
  useEffect(() => {
    if (current) setOpen((list) => (list.includes(current) ? list : [...list, current]));
  }, [current]);

  const toggle = (label: string) =>
    setOpen((list) => {
      const next = list.includes(label) ? list.filter((l) => l !== label) : [...list, label];
      try {
        localStorage.setItem(OPEN_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });

  if (collapsed) {
    return (
      <nav aria-label="Navegação principal" className="flex flex-col items-center gap-1">
        <NavLink item={HOME} collapsed onNavigate={onNavigate} />
        {NAV_GROUPS.map((group) => (
          <NavLink
            key={group.label}
            collapsed
            onNavigate={onNavigate}
            item={{ title: group.label, description: group.summary, to: group.to, icon: group.icon }}
            forceActive={group.label === current}
          />
        ))}
      </nav>
    );
  }

  return (
    <nav aria-label="Navegação principal" className="flex flex-col gap-1">
      <NavLink item={HOME} onNavigate={onNavigate} />
      <div className="my-1.5 h-px bg-border" aria-hidden />
      {NAV_GROUPS.map((group) => {
        const isOpen = open.includes(group.label);
        const panelId = 'menu-' + group.label.replace(/\s+/g, '-');
        return (
          <div key={group.label}>
            {group.secondary && <div className="my-1.5 h-px bg-border" aria-hidden />}
            <button
              type="button"
              onClick={() => toggle(group.label)}
              aria-expanded={isOpen}
              aria-controls={panelId}
              className={cn(
                'group flex min-h-10 w-full items-center gap-3 rounded-lg px-2.5 text-left text-sm font-semibold transition-colors lg:min-h-9',
                group.label === current ? 'text-primary' : 'text-foreground hover:bg-surface-2',
              )}
            >
              <span
                className={cn(
                  'grid size-7 shrink-0 place-items-center rounded-lg transition-colors',
                  group.label === current ? 'bg-[var(--area)] text-[var(--area-on,var(--primary-foreground))]' : 'bg-surface-2 text-muted group-hover:text-foreground',
                )}
              >
                <group.icon className="size-4" aria-hidden />
              </span>
              <span className="flex-1">{group.label}</span>
              <ChevronDown className={cn('size-4 text-muted transition-transform', isOpen && 'rotate-180')} aria-hidden />
            </button>
            {isOpen && (
              <ul id={panelId} className="ml-[1.1rem] mt-0.5 mb-1.5 flex flex-col gap-0.5 border-l border-border pl-2">
                {group.items.map((item, i) => (
                  <li key={item.to}>
                    {item.section && item.section !== group.items[i - 1]?.section && (
                      <span className="block px-2.5 pb-0.5 pt-2 text-xs font-medium text-muted">{item.section}</span>
                    )}
                    <NavLink item={item} onNavigate={onNavigate} nested />
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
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
        collapsed ? 'w-[4.25rem]' : 'w-64',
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
        <ReadingButton collapsed={collapsed} />
        <AssistantButton collapsed={collapsed} />
        <ThemeButton collapsed={collapsed} />
        <LookSelect collapsed={collapsed} />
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
      <span className="min-w-0 flex-1 truncate font-serif text-base font-semibold">{current?.title ?? 'Estudo bíblico'}</span>
      <ReadingButton collapsed />
      <Button variant="ghost" size="icon" onClick={openAssistant} aria-label="Assistente IA">
        <Sparkles />
      </Button>
      <Button variant="ghost" size="icon" onClick={() => palette.open()} aria-label="Pesquisar">
        <Search />
      </Button>
    </header>
  );
}

const TABS: NavItem[] = [
  HOME,
  ...NAV_GROUPS.filter((g) => !g.secondary).map((g) => ({ title: g.label, description: g.summary, to: g.to, icon: g.icon })),
];

function MobileTabbar() {
  const { pathname, search } = useLocation();
  const current = groupOf(pathname, search)?.label;
  return (
    <nav
      aria-label="Navegação rápida"
      className="grid shrink-0 grid-cols-5 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] lg:hidden"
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
            {NAV_GROUPS.find((g) => g.label === tab.title)?.short ?? tab.title}
          </Link>
        );
      })}
    </nav>
  );
}

// each area of the app has its own tone (src/index.css, [data-area]); the home page has none

export function AppShell() {
  const { pathname, search } = useLocation();
  const { theme } = useTheme();
  const mainRef = useRef<HTMLElement>(null);
  const firstRoute = useRef(true);

  useEffect(() => {
    const item = ALL_ITEMS.find((it) => isActive(it, pathname, search));
    if (item) document.title = item === HOME ? 'Estudo bíblico' : `${item.title} · Estudo bíblico`;
    if (firstRoute.current) {
      firstRoute.current = false;
      return;
    }
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname, search]);

  return (
    <div className="flex h-dvh overflow-hidden" data-area={AREA_KEY[groupOf(pathname, search)?.label ?? ''] ?? 'inicio'}>
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:flex focus:min-h-11 focus:items-center focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Saltar para o conteúdo
      </a>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopbar />
        <main ref={mainRef} tabIndex={-1} id="conteudo" className="relative min-h-0 flex-1 overflow-y-auto pb-[3.625rem] lg:pb-0">
          <Outlet />
        </main>
        <MobileTabbar />
      </div>
      <Toaster theme={theme} position="bottom-right" richColors closeButton />
    </div>
  );
}
