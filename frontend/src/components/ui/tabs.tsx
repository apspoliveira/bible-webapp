import { useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { Tabs as T } from 'radix-ui';
import { Select } from './field';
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

/**
 * The chosen section: with `remember` it is kept from passage to passage, and each history entry also keeps its own,
 * so «Voltar» finds the section that was open there.
 */
function useSection(tabs: TabSpec[], defaultId: string | undefined, remember: string | undefined) {
  const entry = `pageTab:${useLocation().key}:${remember}`;
  const [active, setActive] = useState(() => {
    let kept: string | null | undefined;
    if (remember) {
      try {
        kept = sessionStorage.getItem(entry);
      } catch {
        /* private mode */
      }
      kept ??= remembered.get(remember);
    }
    return kept && tabs.some((t) => t.id === kept) ? kept : (defaultId ?? tabs[0]?.id);
  });
  const [seen, setSeen] = useState<Set<string>>(() => new Set(active ? [active] : []));
  useEffect(() => {
    if (!remember || !active) return;
    remembered.set(remember, active);
    try {
      sessionStorage.setItem(entry, active);
    } catch {
      /* private mode */
    }
  }, [entry, remember, active]);
  const change = (id: string) => {
    setActive(id);
    setSeen((prev) => (prev.has(id) ? prev : new Set(prev).add(id)));
  };
  return { active, seen, change };
}

/** Opens a section from outside (the summary's «Ver tudo»): each new `at` is one request. */
export interface OpenRequest {
  id: string;
  at: number;
}

function useOpenRequest(open: OpenRequest | undefined, change: (id: string) => void) {
  const at = open?.at;
  // oxlint-disable react/exhaustive-effect-dependencies, react-hooks/exhaustive-deps -- once per request
  useEffect(() => {
    if (open) change(open.id);
  }, [at]);
  // oxlint-enable react/exhaustive-effect-dependencies, react-hooks/exhaustive-deps
}

export function Tabs({ tabs, variant = 'line', label, defaultId, remember, compact, sticky, open }: { tabs: TabSpec[]; variant?: 'pill' | 'line'; label: string; defaultId?: string; remember?: string; /** Smaller tabs, in proportion to the text of a side panel. */ compact?: boolean; /** Stay in sight while a side panel scrolls. */ sticky?: boolean; open?: OpenRequest }) {
  const { active, seen, change } = useSection(tabs, defaultId, remember);
  useOpenRequest(open, change);
  if (!tabs.length) return null;
  return (
    <T.Root value={active} onValueChange={change}>
      <T.List
        aria-label={label}
        className={cn('@container mb-3 flex gap-1 overflow-x-auto', variant === 'line' && 'border-b border-border', variant === 'pill' && (compact ? 'rounded-lg bg-surface-2 p-0.5' : 'rounded-xl bg-surface-2 p-1'), sticky && 'in-data-[keep-scroll]:sticky in-data-[keep-scroll]:-top-3 in-data-[keep-scroll]:z-10')}
      >
        {tabs.map((tab) => (
          <T.Trigger
            key={tab.id}
            value={tab.id}
            className={cn(
              compact ? 'min-h-8 px-1.5 text-sm @min-[26rem]:px-2.5' : 'min-h-11 px-3 text-base @min-[36rem]:px-4',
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

/**
 * The same as Tabs for many sections that would not fit a narrow panel: one is chosen from a list.
 * A section's content is built the first time it is chosen and kept after that.
 */
export function Picker({ tabs, label, remember, open }: { tabs: TabSpec[]; label: string; remember?: string; open?: OpenRequest }) {
  const { active, seen, change } = useSection(tabs, undefined, remember);
  useOpenRequest(open, change);
  return (
    <>
      <div className="mb-3">
        <Select aria-label={label} value={active} onChange={(e) => change(e.target.value)}>
          {tabs.map((tab) => (
            <option key={tab.id} value={tab.id}>
              {tab.label}
            </option>
          ))}
        </Select>
      </div>
      {tabs.map((tab) => (
        <div key={tab.id} hidden={active !== tab.id}>
          {seen.has(tab.id) ? tab.content : null}
        </div>
      ))}
    </>
  );
}
