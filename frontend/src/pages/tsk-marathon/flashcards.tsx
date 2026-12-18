import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, Eye } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Notice } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { type TskRecord } from '@/lib/legacy';
import { formatNumber } from '@/lib/utils';
import { Targets } from './catalog';

export function Flashcards({
  records,
  mastered,
  onMastered,
}: {
  records: TskRecord[];
  mastered: Set<string>;
  onMastered: (key: string) => void;
}) {
  const unknown = useMemo(() => records.filter((r) => !mastered.has(r.key)), [records, mastered]);
  const [current, setCurrent] = useState<TskRecord | null>(null);
  const [revealed, setRevealed] = useState(false);
  const reduceMotion = useReducedMotion();

  const pick = useCallback(
    (exclude?: string) => {
      const pool = unknown.filter((r) => r.key !== exclude);
      const list = pool.length ? pool : unknown;
      setCurrent(list.length ? list[Math.floor(Math.random() * list.length)] : null);
      setRevealed(false);
    },
    [unknown],
  );

  // New card when the filter changes or the current one is no longer pending.
  useEffect(() => {
    if (!current || !unknown.some((r) => r.key === current.key)) pick(current?.key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unknown]);

  const know = useCallback(() => {
    if (!current) return;
    onMastered(current.key);
  }, [current, onMastered]);
  const later = useCallback(() => pick(current?.key), [pick, current]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest('input, select, textarea, [role="dialog"]') || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === ' ' && !revealed) {
        event.preventDefault();
        setRevealed(true);
      } else if (revealed && event.key === '1') know();
      else if (revealed && event.key === '2') later();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [revealed, know, later]);

  if (!current) {
    return (
      <Notice>
        {records.length
          ? 'Todas as passagens deste filtro estão memorizadas. Escolha outro livro ou reveja-as no catálogo.'
          : 'Nenhuma passagem corresponde a este filtro. Experimente outro livro ou limpe a pesquisa.'}
      </Notice>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl">
      <p className="tabular mb-3 text-center text-sm text-muted">{formatNumber(unknown.length)} por memorizar neste filtro</p>
      <AnimatePresence mode="wait" initial={false}>
        <motion.article
          key={current.key}
          initial={reduceMotion ? false : { opacity: 0, y: 12, rotate: -0.6 }}
          animate={{ opacity: 1, y: 0, rotate: 0 }}
          exit={reduceMotion ? undefined : { opacity: 0, y: -10 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          aria-live="polite"
          className="relative overflow-hidden rounded-3xl border border-border bg-surface p-7 shadow-[0_1px_0_var(--border),0_18px_40px_-24px_rgb(24_33_58/0.35)] sm:p-10"
        >
          <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-primary to-accent" aria-hidden />
          <h2 className="font-serif text-2xl font-semibold tracking-tight sm:text-3xl">{current.reference}</h2>
          {current.text && <p className="scripture mt-4 text-lg text-foreground/85">{current.text}</p>}

          <AnimatePresence initial={false}>
            {revealed && (
              <motion.div
                initial={reduceMotion ? false : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
                className="overflow-hidden"
              >
                <div className="mt-6 border-t border-border pt-5">
                  <h3 className="mb-3 text-sm font-medium text-muted">
                    {current.targets.length === 1 ? '1 referência cruzada' : `${current.targets.length} referências cruzadas`}
                  </h3>
                  <Targets targets={current.targets} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.article>
      </AnimatePresence>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        {!revealed ? (
          <Button variant="primary" size="lg" onClick={() => setRevealed(true)}>
            <Eye /> Mostrar referências <Kbd className="ml-1 border-white/25 bg-white/15 text-current">Espaço</Kbd>
          </Button>
        ) : (
          <>
            <Button variant="success" size="lg" onClick={know}>
              <Check /> Memorizei todas <Kbd className="ml-1 border-white/25 bg-white/15 text-current">1</Kbd>
            </Button>
            <Button size="lg" onClick={later}>
              Rever depois <Kbd className="ml-1">2</Kbd>
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
