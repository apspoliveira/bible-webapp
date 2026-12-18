import { Download } from 'lucide-react';
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Loading, Notice, Page, PageHeader, Section, Stat, VerseFilters, type BookOption } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { loadGroups, nextFrame, TSK_STORAGE_KEY, type TskRecord } from '@/lib/legacy';
import { useAsync } from '@/lib/use-async';
import { downloadText, formatNumber } from '@/lib/utils';
import { ModeSwitch, ResetDialog } from './tsk-marathon/controls';
import { Catalog } from './tsk-marathon/catalog';
import { Flashcards } from './tsk-marathon/flashcards';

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
      {state.status === 'error' && <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>}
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
          <p className="max-w-2xl text-sm leading-relaxed text-muted">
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
          <span className="tabular text-sm text-muted">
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
