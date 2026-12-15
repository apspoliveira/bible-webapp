import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, Download, Eye, Layers, ListChecks, RotateCcw, Undo2 } from 'lucide-react';
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Loading, Notice, Page, PageHeader, Pagination, Section, Stat, VerseFilters, type BookOption } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Kbd } from '@/components/ui/kbd';
import { Progress } from '@/components/ui/progress';
import { loadGroups, nextFrame, TSK_STORAGE_KEY, type TskRecord } from '@/lib/legacy';
import { useAsync } from '@/lib/use-async';
import { cn, downloadText, formatNumber } from '@/lib/utils';

const PAGE_SIZE = 50;

function readMastered(valid: Set<string>): { mastered: Set<string>; error?: string } {
  try {
    const raw = localStorage.getItem(TSK_STORAGE_KEY);
    if (!raw) return { mastered: new Set() };
    const parsed = JSON.parse(raw) as { mastered?: unknown };
    if (!parsed || !Array.isArray(parsed.mastered)) throw new Error('o conteúdo guardado não tem o formato esperado');
    return { mastered: new Set(parsed.mastered.filter((k): k is string => typeof k === 'string' && valid.has(k))) };
  } catch (error) {
    return { mastered: new Set(), error: error instanceof Error ? error.message : String(error) };
  }
}

async function loadTsk() {
  await loadGroups(['bible', 'tsk', 'dailyCrossrefsData']);
  await nextFrame();
  const result = window.DailyCrossrefsData!.buildRecords(window.BIBLE_PT!, window.TSK_REFS!);
  const books: BookOption[] = window.BIBLE_PT!.map((b, i) => ({ value: String(i), label: b.name, chapters: b.chapters.length }));
  return { ...result, books };
}

export function TskMarathonPage() {
  const state = useAsync(loadTsk);
  return (
    <Page>
      <PageHeader
        title="Maratona de referências cruzadas"
        description="Percorra o índice Treasury of Scripture Knowledge incluído na aplicação e memorize, passagem a passagem, as referências ligadas a cada versículo."
      />
      {state.status === 'loading' && <Loading>A preparar o índice TSK…</Loading>}
      {state.status === 'error' && <Notice tone="error">{state.error}</Notice>}
      {state.status === 'ready' && <Marathon {...state.data} />}
    </Page>
  );
}

function Marathon({ records, totalLinks, books }: { records: TskRecord[]; totalLinks: number; books: BookOption[] }) {
  const [mastered, setMastered] = useState<Set<string>>(() => new Set());
  const [book, setBook] = useState('all');
  const [chapter, setChapter] = useState('all');
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<'catalog' | 'cards'>('catalog');
  const [page, setPage] = useState(0);
  const deferredQuery = useDeferredValue(query);

  useEffect(() => {
    const { mastered: saved, error } = readMastered(new Set(records.map((r) => r.key)));
    setMastered(saved);
    if (error) toast.warning(`Não foi possível ler o progresso guardado: ${error}.`);
  }, [records]);

  const persist = useCallback((next: Set<string>) => {
    setMastered(next);
    try {
      localStorage.setItem(TSK_STORAGE_KEY, JSON.stringify({ mastered: [...next] }));
    } catch (error) {
      toast.error(`O progresso não ficou guardado neste navegador: ${error instanceof Error ? error.message : error}.`);
    }
  }, []);

  const toggle = useCallback(
    (key: string, value?: boolean) => {
      const next = new Set(mastered);
      if (value ?? !next.has(key)) next.add(key);
      else next.delete(key);
      persist(next);
    },
    [mastered, persist],
  );

  const filtered = useMemo(
    () => window.DailyCrossrefsData!.filterRecords(records, book, chapter, deferredQuery),
    [records, book, chapter, deferredQuery],
  );
  useEffect(() => setPage(0), [book, chapter, deferredQuery]);

  const percent = records.length ? (mastered.size * 100) / records.length : 0;
  const filteredLinks = useMemo(() => filtered.reduce((sum, r) => sum + r.targets.length, 0), [filtered]);

  const exportAll = () => {
    downloadText(
      'referencias-cruzadas-TSK-completas.txt',
      records.map((r) => `${r.reference} -> ${r.targets.join('; ')}`).join('\r\n'),
    );
    toast.success('Lista completa descarregada.');
  };

  return (
    <div className="flex flex-col gap-6">
      <Section className="p-6">
        <div className="grid grid-cols-2 gap-6 md:grid-cols-[1.4fr_1fr_1fr] md:items-end">
          <div className="col-span-2 md:col-span-1">
            <div className="flex items-baseline gap-2">
              <span className="tabular font-serif text-4xl font-semibold tracking-tight">{formatNumber(mastered.size)}</span>
              <span className="text-muted">de {formatNumber(records.length)} passagens memorizadas</span>
            </div>
            <Progress value={percent} label="Progresso global" className="mt-4" />
          </div>
          <Stat value={formatNumber(totalLinks)} label="ligações no índice" />
          <Stat value={formatNumber(Math.ceil(records.length / 24))} label="passagens por hora para terminar em 24 h" />
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="max-w-2xl text-[13px] leading-relaxed text-muted">
            O índice é o TSK local desta aplicação, não uma lista de todas as ligações possíveis. O progresso fica guardado neste navegador.
          </p>
          <div className="flex gap-2">
            <Button size="sm" onClick={exportAll}>
              <Download /> Descarregar lista
            </Button>
            <ResetDialog disabled={!mastered.size} onConfirm={() => persist(new Set())} />
          </div>
        </div>
      </Section>

      <div className="flex flex-col gap-4">
        <VerseFilters
          books={books}
          book={book}
          chapter={chapter}
          query={query}
          onBook={setBook}
          onChapter={setChapter}
          onQuery={setQuery}
          queryLabel="Pesquisar origem ou destino"
          queryPlaceholder="João 3:16, Salmos ou Romanos"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ModeSwitch mode={mode} onChange={setMode} />
          <span className="tabular text-[13px] text-muted">
            {formatNumber(filtered.length)} passagens e {formatNumber(filteredLinks)} ligações neste filtro
          </span>
        </div>
      </div>

      {mode === 'catalog' ? (
        <Catalog records={filtered} page={page} onPage={setPage} mastered={mastered} onToggle={toggle} />
      ) : (
        <Flashcards records={filtered} mastered={mastered} onMastered={(key) => toggle(key, true)} />
      )}
    </div>
  );
}

function ModeSwitch({ mode, onChange }: { mode: 'catalog' | 'cards'; onChange: (m: 'catalog' | 'cards') => void }) {
  const options = [
    { id: 'catalog' as const, label: 'Catálogo', icon: ListChecks },
    { id: 'cards' as const, label: 'Cartões', icon: Layers },
  ];
  return (
    <div role="radiogroup" aria-label="Modo de estudo" className="inline-flex rounded-xl bg-surface-2 p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={mode === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            'flex h-8 items-center gap-2 rounded-lg px-3.5 text-sm font-medium transition-colors',
            mode === o.id ? 'bg-surface text-foreground shadow-sm' : 'text-muted hover:text-foreground',
          )}
        >
          <o.icon className="size-4" aria-hidden />
          {o.label}
        </button>
      ))}
    </div>
  );
}

function ResetDialog({ disabled, onConfirm }: { disabled: boolean; onConfirm: () => void }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" variant="danger" disabled={disabled}>
          <RotateCcw /> Apagar progresso
        </Button>
      </DialogTrigger>
      <DialogContent
        title="Apagar todo o progresso?"
        description="As passagens marcadas como memorizadas neste navegador voltam a ficar por memorizar. Não é possível desfazer."
      >
        <div className="mt-6 flex justify-end gap-2">
          <DialogClose asChild>
            <Button>Manter progresso</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button
              variant="primary"
              className="bg-danger hover:bg-danger/90 dark:text-background"
              onClick={() => {
                onConfirm();
                toast.success('Progresso apagado.');
              }}
            >
              Apagar progresso
            </Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Targets({ targets }: { targets: string[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Referências cruzadas">
      {targets.map((t, i) => (
        <li key={i} className="tabular rounded-md bg-surface-2 px-2 py-0.5 text-[13px] text-foreground/85">
          {t}
        </li>
      ))}
    </ul>
  );
}

function Catalog({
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
                    <h3 className="font-serif text-[17px] font-semibold">{record.reference}</h3>
                    {done && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent-text">
                        <Check className="size-3" aria-hidden /> Memorizada
                      </span>
                    )}
                  </div>
                  {record.text && <p className="scripture mt-1.5 max-w-[70ch] text-[15px] text-foreground/80">{record.text}</p>}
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
          document.getElementById('conteudo')?.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
}

function Flashcards({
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
      <p className="tabular mb-3 text-center text-[13px] text-muted">{formatNumber(unknown.length)} por memorizar neste filtro</p>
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
          <h2 className="font-serif text-2xl font-semibold tracking-tight sm:text-[28px]">{current.reference}</h2>
          {current.text && <p className="scripture mt-4 text-[17px] text-foreground/85">{current.text}</p>}

          <AnimatePresence initial={false}>
            {revealed && (
              <motion.div
                initial={reduceMotion ? false : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
                className="overflow-hidden"
              >
                <div className="mt-6 border-t border-border pt-5">
                  <h3 className="mb-3 text-[13px] font-medium text-muted">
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
