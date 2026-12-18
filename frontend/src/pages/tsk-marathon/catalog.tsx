import { scrollContentToTop } from '@/lib/scroll';
import { Check, Undo2 } from 'lucide-react';
import { Notice, Pagination, Section } from '@/components/page';
import { Button } from '@/components/ui/button';
import { type TskRecord } from '@/lib/legacy';
import { PAGE_SIZE } from './shared';

export function Targets({ targets }: { targets: string[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Referências cruzadas">
      {targets.map((t, i) => (
        <li key={i} className="tabular rounded-md bg-surface-2 px-2 py-0.5 text-sm text-foreground/85">
          {t}
        </li>
      ))}
    </ul>
  );
}

export function Catalog({
  records,
  page,
  onPage,
  mastered,
  onToggle,
}: {
  records: TskRecord[];
  page: number;
  onPage: (p: number) => void;
  mastered: Set<string>;
  onToggle: (key: string) => void;
}) {
  const pageCount = Math.ceil(records.length / PAGE_SIZE);
  const current = Math.min(page, Math.max(0, pageCount - 1));
  const visible = records.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);

  if (!records.length) {
    return <Notice>Nenhuma passagem corresponde a este filtro. Experimente outro livro ou limpe a pesquisa.</Notice>;
  }

  return (
    <div className="flex flex-col gap-4">
      <Section>
        <ol className="divide-y divide-border">
          {visible.map((record) => {
            const done = mastered.has(record.key);
            return (
              <li key={record.key} className="grid gap-3 p-5 sm:grid-cols-[1fr_auto] sm:gap-6">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-serif text-lg font-semibold">{record.reference}</h3>
                    {done && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-sm font-medium text-accent-text">
                        <Check className="size-3" aria-hidden /> Memorizada
                      </span>
                    )}
                  </div>
                  {record.text && <p className="scripture mt-1.5 max-w-[70ch] text-base text-foreground/80">{record.text}</p>}
                  <div className="mt-3">
                    <Targets targets={record.targets} />
                  </div>
                </div>
                <div className="sm:pt-0.5">
                  <Button size="sm" variant={done ? 'ghost' : 'soft'} onClick={() => onToggle(record.key)} aria-pressed={done}>
                    {done ? (
                      <>
                        <Undo2 /> Voltar a rever
                      </>
                    ) : (
                      <>
                        <Check /> Já sei todas
                      </>
                    )}
                  </Button>
                </div>
              </li>
            );
          })}
        </ol>
      </Section>
      <Pagination
        page={current}
        pageCount={pageCount}
        onChange={(p) => {
          onPage(p);
          scrollContentToTop();
        }}
      />
    </div>
  );
}
