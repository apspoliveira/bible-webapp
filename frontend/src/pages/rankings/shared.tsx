import { scrollContentToTop } from '@/lib/scroll';
import { useEffect, useState, type ReactNode } from 'react';
import { Section } from '@/components/page';
import { cn, formatNumber } from '@/lib/utils';

export const PAGE_SIZE = 100;

export function usePaged<T>(rows: T[], resetKey: string) {
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [resetKey]);
  const pageCount = Math.ceil(rows.length / PAGE_SIZE);
  const current = Math.min(page, Math.max(0, pageCount - 1));
  return {
    page: current,
    pageCount,
    visible: rows.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE),
    setPage: (p: number) => {
      setPage(p);
      scrollContentToTop();
    },
  };
}

export function Rank({ value }: { value: number }) {
  return (
    <span
      className={cn(
        'tabular inline-flex min-w-9 justify-center rounded-md px-1.5 py-0.5 text-sm font-semibold',
        value <= 10 ? 'bg-accent-soft text-accent-text' : 'text-muted',
      )}
    >
      {formatNumber(value)}
    </span>
  );
}

export function Table({ head, children }: { head: ReactNode; children: ReactNode }) {
  return (
    <Section className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead className="sticky top-0 bg-surface-2 text-left text-sm text-muted">
            <tr className="[&>th]:px-4 [&>th]:py-3 [&>th]:font-medium">{head}</tr>
          </thead>
          <tbody className="divide-y divide-border [&_td]:px-4 [&_td]:py-3 [&_td]:align-top">{children}</tbody>
        </table>
      </div>
    </Section>
  );
}

/* ----------------------------- Palavras a cores ----------------------------- */
