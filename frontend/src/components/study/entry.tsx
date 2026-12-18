import { useState, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/** A dictionary or lexicon entry: a `details` whose body is built the first time it opens (long texts are costly). */
export function Entry({ name, badge, children, className, defaultOpen }: { name: ReactNode; badge?: ReactNode; children: ReactNode; className?: string; defaultOpen?: boolean }) {
  const [opened, setOpened] = useState(!!defaultOpen);
  return (
    <details
      open={defaultOpen}
      className={cn('group rounded-lg border border-border bg-surface', className)}
      onToggle={(event) => event.currentTarget.open && setOpened(true)}
    >
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 px-3 py-1.5 text-base font-medium">
        <ChevronRight aria-hidden className="size-4 shrink-0 text-muted transition-transform group-open:rotate-90" />
        <span className="min-w-0 flex-1 break-words">{name}</span>
        {badge != null && <span className="shrink-0 rounded-full border border-border px-2 text-base font-normal text-muted">{badge}</span>}
      </summary>
      {opened && <div className="grid gap-2 border-t border-border px-3 py-2">{children}</div>}
    </details>
  );
}
