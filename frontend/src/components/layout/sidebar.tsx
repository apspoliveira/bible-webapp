import { AppearanceButton } from './appearance-dialog';
import { ChevronDown, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { Button } from '@/components/ui/button';
import { Tooltip } from '@/components/ui/tooltip';
import { BACKUP, HOME, groupOf } from '@/lib/routes';
import { useNavGroups } from '@/lib/simple-mode';
import { cn } from '@/lib/utils';
import { Brand, NavLink, SearchButton } from './nav-parts';
import { AssistantButton } from './appearance';
import { SimpleModeSwitch } from './simple-switch';

export const COLLAPSE_KEY = 'bibliaSidebarCollapsed';
const OPEN_KEY = 'bibliaMenuOpen';

export function readOpen(): string[] | null {
  try {
    const value = JSON.parse(localStorage.getItem(OPEN_KEY) || 'null');
    return Array.isArray(value) ? value.filter((v) => typeof v === 'string') : null;
  } catch {
    return null;
  }
}

/** Sections by what one wants to do (read and study, themes, practise, library) and then the occasional tools; the one of the current page is open, the others fold. */
export function SidebarNav({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const { pathname, search } = useLocation();
  const groups = useNavGroups();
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
        {groups.map((group) => (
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
      {groups.map((group) => {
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
      <div className="my-1.5 h-px bg-border" aria-hidden />
      <SimpleModeSwitch />
    </nav>
  );
}

export function Sidebar() {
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
        <NavLink item={BACKUP} collapsed={collapsed} />
        <AssistantButton collapsed={collapsed} />
        <AppearanceButton collapsed={collapsed} />
        {collapsed && <SimpleModeSwitch collapsed />}
      </div>
    </aside>
  );
}
