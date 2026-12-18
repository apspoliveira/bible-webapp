import { Network } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Cluster, FormGroup, Loading, Notice, Page, PageHeader, Section } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Field, Input, Segmented, Select } from '@/components/ui/field';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { allowedBookCount, explore, themeNodes, loadThompsonPt, type Priority, type Testament } from '@/lib/thompson-chain';
import { useAsync } from '@/lib/use-async';
import { formatNumber } from '@/lib/utils';
import { BookPicker } from './thompson-chain/book-picker';
import { PassageSelects, usePassage } from './thompson-chain/passage';
import { Results, ResultsHint } from './thompson-chain/results';
import type { Run } from './thompson-chain/shared';
import { TopicPickerLoader } from './thompson-chain/topic-picker';

async function load() {
  // The Thompson index (~1 MB) loads when it is first needed, not with the page.
  await loadGroups(['bible', 'refs', 'memoList', 'commentaryBooks']);
  return window.BIBLE_PT as BibleBook[];
}

export function ThompsonChainPage() {
  const state = useAsync(load);
  return (
    <Page>
      <PageHeader
        title="Cadeia Thompson"
        description="Siga os tópicos da Thompson Chain-Reference de versículo em versículo, nível a nível, e escolha os temas que quer manter."
      />
      {state.status === 'loading' && <Loading>A carregar o índice Thompson…</Loading>}
      {state.status === 'error' && <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>}
      {state.status === 'ready' && <Chain books={state.data} />}
    </Page>
  );
}

function Chain({ books }: { books: BibleBook[] }) {
  const passage = usePassage(books);
  const { book, chapter, verse, endChapter, endVerse, whole, chapters } = passage;
  // Recognition over recall (Nielsen 6): the last settings come back.
  const saved = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('thompsonChain.settings') || '{}') as Record<string, unknown>;
    } catch {
      return {};
    }
  }, []);
  const [depth, setDepth] = useState(Number(saved.depth) || 3);
  const [limit, setLimit] = useState(Number(saved.limit) || 500);
  const [priority, setPriority] = useState<Priority>((saved.priority as Priority) || 'level');
  const [testament, setTestament] = useState<Testament>((saved.testament as Testament) || 'both');
  useEffect(() => {
    try {
      localStorage.setItem('thompsonChain.settings', JSON.stringify({ depth, limit, priority, testament }));
    } catch {
      /* storage full or blocked: nothing to do */
    }
  }, [depth, limit, priority, testament]);
  const [bookSet, setBookSet] = useState<Set<number>>(() => new Set(books.map((_, i) => i)));
  const [mode, setMode] = useState<'passage' | 'themes'>('passage');
  const [picked, setPicked] = useState<Set<string>>(() => new Set());
  const [run, setRun] = useState<Run | null>(null);
  const [runId, setRunId] = useState(0);
  const [busy, setBusy] = useState(false);
  const [, setMemoTick] = useState(0);
  const results = useRef<HTMLElement>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    go(false);
  };

  const go = (listOnly: boolean) => {
    if (!bookSet.size) {
      toast.warning('Selecione pelo menos um livro para as referências.');
      return;
    }
    setBusy(true);
    // Let the button repaint before the exploration blocks the thread.
    setTimeout(async () => {
      try {
        await Promise.all([loadGroups(['thompson']), loadThompsonPt()]);
        if (mode === 'themes') {
          if (!picked.size) {
            toast.warning('Marque pelo menos um tema (ou subtema) da lista.');
            return;
          }
          const { nodes: themed, start } = themeNodes(books, picked);
          const ok = (n: { bookIdx: number }) => (testament === 'old' ? n.bookIdx < 39 : testament === 'new' ? n.bookIdx >= 39 : true) && bookSet.has(n.bookIdx);
          const startRef = `${picked.size} ${picked.size === 1 ? 'tema escolhido' : 'temas escolhidos'}`;
          const options = { testament, books: bookSet, priority };
          const result = listOnly
            ? { topics: [...new Set(themed.map((n) => n.topic))], verses: themed.filter(ok).slice(0, limit), truncated: themed.filter(ok).length > limit }
            : explore(books, start, depth, limit, options);
          setRunId((n) => n + 1);
          setRun({ startRef, result, depth: listOnly ? 0 : depth, limit, testament, priority, bookCount: allowedBookCount(books.length, options) });
          toast.success(listOnly ? `${formatNumber(result.verses.length)} versículos nos temas escolhidos.` : 'Exploração da cadeia concluída.');
          setTimeout(() => results.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
          return;
        }
        const sc = chapter + 1;
        const ec = whole ? sc : endChapter + 1;
        const sv = whole ? 1 : verse + 1;
        const ev = whole ? chapters[chapter].length : endVerse + 1;
        if (ec < sc || (ec === sc && ev < sv)) {
          toast.warning('O fim do intervalo deve ser igual ou posterior ao início.');
          return;
        }
        const nodes = [];
        for (let c = sc; c <= ec; c++) {
          const first = c === sc ? sv : 1;
          const last = c === ec ? ev : chapters[c - 1].length;
          for (let v = first; v <= last; v++) nodes.push({ bookIdx: book, chapter: c, verse: v });
        }
        const name = books[book].name;
        const startRef = whole
          ? `${name} ${sc} (capítulo inteiro)`
          : sc === ec
            ? `${name} ${sc}:${sv}${ev > sv ? `-${ev}` : ''}`
            : `${name} ${sc}:${sv}-${ec}:${ev}`;
        const options = { testament, books: bookSet, priority };
        const result = explore(books, nodes, depth, limit, options);
        setRunId((n) => n + 1);
        setRun({ startRef, result, depth, limit, testament, priority, bookCount: allowedBookCount(books.length, options) });
        toast[result.truncated ? 'warning' : 'success'](
          result.truncated
            ? 'A pesquisa atingiu o limite de versículos. Reduza a profundidade ou aumente o limite para continuar.'
            : 'Exploração da cadeia concluída.',
        );
        setTimeout(() => results.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Não foi possível explorar a cadeia.');
      } finally {
        setBusy(false);
      }
    }, 30);
  };

  return (
    <div className="grid gap-6">
      <Section className="p-5">
        {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Ctrl+Enter submits from any field */}
        <form onSubmit={submit} onKeyDown={(e) => (e.ctrlKey || e.metaKey) && e.key === 'Enter' && submit(e)} className="grid gap-8">
          <FormGroup title="1. Ponto de partida" hint="Uma passagem da Bíblia, ou um ou mais temas do índice Thompson.">
          <Segmented
            role="tablist"
            panelId="tc-start-panel"
            label="Como escolher o ponto de partida"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'passage', label: 'Por passagem' },
              { value: 'themes', label: 'Por tema Thompson' },
            ]}
          />
          <div id="tc-start-panel" role="tabpanel" aria-label={mode === 'themes' ? 'Por tema Thompson' : 'Por passagem'} className="grid gap-3">
          {mode === 'themes' && <TopicPickerLoader picked={picked} setPicked={setPicked} />}
          <PassageSelects books={books} p={passage} hidden={mode === 'themes'} />
          </div>

          </FormGroup>

          <FormGroup title="2. Alcance e ordem" hint="Até onde seguir a cadeia e que referências mostrar.">
          <div className="grid gap-3 sm:grid-cols-4">
            <Field label="Profundidade máxima" htmlFor="tc-depth">
              <Input id="tc-depth"  type="number" min={1} max={20} value={depth} required onChange={(e) => setDepth(Number(e.target.value))} />
            </Field>
            <Field label="Máximo de versículos" htmlFor="tc-limit">
              <Input id="tc-limit"  type="number" min={1} max={100000000} value={limit} required onChange={(e) => setLimit(Number(e.target.value))} />
            </Field>
            <Field label="Prioridade dos resultados" htmlFor="tc-priority">
              <Select id="tc-priority" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
                <option value="level">Nível — mais próximos primeiro</option>
                <option value="topic">Tópico Thompson — alfabética</option>
                <option value="topics">Mais tópicos associados</option>
                <option value="canonical">Ordem bíblica</option>
              </Select>
            </Field>
            <Field label="Testamento das referências" htmlFor="tc-testament">
              <Select id="tc-testament" value={testament} onChange={(e) => setTestament(e.target.value as Testament)}>
                <option value="both">Antigo e Novo</option>
                <option value="old">Só Antigo Testamento</option>
                <option value="new">Só Novo Testamento</option>
              </Select>
            </Field>
          </div>

          <BookPicker books={books} bookSet={bookSet} setBookSet={setBookSet} />

          </FormGroup>

          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <p className="max-w-xl text-sm leading-relaxed text-muted">
              Cada nível segue as subdivisões dos tópicos Thompson. <strong>Depois de explorar</strong>, aparece o painel «Escolher temas da cadeia», para afinar o resultado. Atalho: Ctrl+Enter.
            </p>
            <Cluster>
            {mode === 'themes' && (
              <Button type="button" disabled={busy || !picked.size} onClick={() => go(true)}>
                Listar só os versículos dos temas
              </Button>
            )}
            <Button type="submit" variant="primary" disabled={busy || !bookSet.size || (mode === 'themes' && !picked.size)}>
              <Network aria-hidden /> {busy ? 'A explorar…' : 'Explorar cadeia'}
            </Button>
            </Cluster>
          </div>
        </form>
      </Section>

      {run ? <Results key={runId} books={books} run={run} sectionRef={results} refresh={() => setMemoTick((n) => n + 1)} /> : <ResultsHint />}
    </div>
  );
}
