import { useState, type ReactNode } from 'react';
import { Tabs as T } from 'radix-ui';
import { cn } from '@/lib/utils';

export interface TabSpec {
  id: string;
  label: string;
  icon?: ReactNode;
  content: ReactNode;
}

/**
 * Tabs under a shared context. A tab's content is built the first time it opens and kept after that
 * (the study panel's tabs load data on demand). `pill` for the few big groups, `line` for sections inside one.
 */
const remembered = new Map<string, string>();

/** Forgets the tabs kept between passages (for tests). */
export function forgetTabs() {
  remembered.clear();
}

export function Tabs({ tabs, variant = 'line', label, defaultId, remember, compact }: { tabs: TabSpec[]; variant?: 'pill' | 'line'; label: string; defaultId?: string; remember?: string; /** Smaller tabs, in proportion to the text of a side panel. */ compact?: boolean }) {
  const kept = remember ? remembered.get(remember) : undefined;
  const first = kept && tabs.some((t) => t.id === kept) ? kept : (defaultId ?? tabs[0]?.id);
  const [active, setActive] = useState(first);
  const [seen, setSeen] = useState<Set<string>>(() => new Set(first ? [first] : []));
  const change = (id: string) => {
    if (remember) remembered.set(remember, id);
    setActive(id);
    setSeen((prev) => (prev.has(id) ? prev : new Set(prev).add(id)));
  };
  if (!tabs.length) return null;
  return (
    <T.Root value={active} onValueChange={change}>
      <T.List
        aria-label={label}
        className={cn('@container mb-3 flex gap-1 overflow-x-auto', variant === 'line' && 'border-b border-border', variant === 'pill' && (compact ? 'rounded-lg bg-surface-2 p-0.5' : 'rounded-xl bg-surface-2 p-1'))}
      >
        {tabs.map((tab) => (
          <T.Trigger
            key={tab.id}
            value={tab.id}
            className={cn(
              compact ? 'min-h-8 px-2.5 text-sm' : 'min-h-11 px-3 text-base @min-[36rem]:px-4',
              'inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap font-medium text-muted transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary',
              variant === 'pill' && 'flex-1 justify-center rounded-lg data-[state=active]:bg-surface data-[state=active]:text-primary data-[state=active]:shadow-xs',
              variant === 'line' && '-mb-px border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:text-primary',
            )}
          >
            {tab.icon && <span className="hidden @min-[36rem]:inline-flex">{tab.icon}</span>}
            {tab.label}
          </T.Trigger>
        ))}
      </T.List>
      {tabs.map((tab) => (
        <T.Content key={tab.id} value={tab.id} forceMount hidden={active !== tab.id}>
          {seen.has(tab.id) ? tab.content : null}
        </T.Content>
      ))}
    </T.Root>
  );
}
