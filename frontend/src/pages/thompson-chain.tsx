import { BookmarkCheck, BookmarkPlus, ChevronDown, ChevronRight, Download, Network, Pencil } from 'lucide-react';
import { VerseLinks } from '@/components/verse-links';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { Cluster, FormGroup, Loading, Notice, Page, PageHeader, ResultCard, ResultList, ResultsHeader, Section, useDensity } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input, Label, SearchInput, Segmented, Select } from '@/components/ui/field';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import {
  allowedBookCount,
  buildDownload,
  explore,
  referenceName,
  themeNodes,
  themeTree,
  topicInfo,
  topicNames,
  verseText,
  type ChainNode,
  type ChainResult,
  type Priority,
  type Testament,
  loadThompsonPt,
  trTopic,
} from '@/lib/thompson-chain';
import { saveManyWithUndo, toggleWithUndo } from '@/lib/memo-undo';
import { routeForLegacyHref } from '@/lib/routes';
import { useAsync } from '@/lib/use-async';
import { cn, downloadText, formatNumber, normalize } from '@/lib/utils';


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
      {state.status === 'error' && <Notice tone="error">{state.error}</Notice>}
      {state.status === 'ready' && <Chain books={state.data} />}
    </Page>
  );
}

interface Run {
  startRef: string;
  result: ChainResult;
  depth: number;
  limit: number;
  testament: Testament;
  priority: Priority;
  bookCount: number;
}

function legacyLink(href: string) {
  return routeForLegacyHref(href) ?? '/';
}

function Chain({ books }: { books: BibleBook[] }) {
  const [params] = useSearchParams();
  const [book, setBook] = useState(() => Math.min(Math.max(Number(params.get('book')) || 0, 0), books.length - 1));
  const [chapter, setChapter] = useState(Math.max((Number(params.get('chapter')) || 1) - 1, 0));
  const [verse, setVerse] = useState(Math.max((Number(params.get('verse')) || 1) - 1, 0));
  const [endChapter, setEndChapter] = useState(chapter);
  const [endVerse, setEndVerse] = useState(verse);
  const [whole, setWhole] = useState(false);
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
  const [bookQuery, setBookQuery] = useState('');
  const [density] = useDensity();
  const [mode, setMode] = useState<'passage' | 'themes'>('passage');
  const [picked, setPicked] = useState<Set<string>>(() => new Set());
  const [run, setRun] = useState<Run | null>(null);
  const [off, setOff] = useState<Set<string>>(() => new Set());
  const [themeQuery, setThemeQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [memoTick, setMemoTick] = useState(0);
  const results = useRef<HTMLElement>(null);

  const chapters = books[book].chapters;
  const verses = chapters[chapter] ?? [];
  const endChapters = chapters.map((_, i) => i).filter((i) => i >= chapter);
  const endVerses = (chapters[endChapter] ?? []).map((_, i) => i).filter((i) => endChapter > chapter || i >= verse);

  useEffect(() => {
    const bump = () => setMemoTick((n) => n + 1);
    window.addEventListener('memolistchange', bump);
    window.addEventListener('storage', bump);
    return () => {
      window.removeEventListener('memolistchange', bump);
      window.removeEventListener('storage', bump);
    };
  }, []);

  const changeBook = (value: number) => {
    setBook(value);
    setChapter(0);
    setVerse(0);
    setEndChapter(0);
    setEndVerse(0);
  };
  const changeChapter = (value: number) => {
    setChapter(value);
    setVerse(0);
    setEndChapter(value);
    setEndVerse(0);
  };
  const changeVerse = (value: number) => {
    setVerse(value);
    if (endChapter === chapter && endVerse < value) setEndVerse(value);
  };
  const changeEndChapter = (value: number) => {
    setEndChapter(value);
    setEndVerse(value > chapter ? chapters[value].length - 1 : verse);
  };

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
          setOff(new Set());
          setThemeQuery('');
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
        setOff(new Set());
        setThemeQuery('');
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

  const shown = useMemo(() => (run ? run.result.verses.filter((v) => !off.has(v.topic)) : []), [run, off]);

  const summary = run
    ? [
        run.startRef,
        `${formatNumber(shown.length)} versículos únicos na cadeia`,
        `profundidade máxima: ${run.depth}`,
        run.testament === 'old' ? 'Antigo Testamento' : run.testament === 'new' ? 'Novo Testamento' : 'Antigo e Novo Testamento',
        `${run.bookCount} livros incluídos`,
        { level: 'nível da cadeia', topic: 'tópico Thompson', topics: 'número de tópicos associados', canonical: 'ordem bíblica' }[run.priority],
        ...(run.result.truncated ? [`resultados limitados a ${run.limit}`] : []),
        ...(off.size ? [`${shown.length} de ${run.result.verses.length} versículos (temas escolhidos)`] : []),
      ].join(' · ')
    : '';

  const memo = window.BibleMemoList!;
  const memoItem = useCallback(
    (item: ChainNode) => ({
      bookIdx: item.bookIdx,
      chapter: item.chapter,
      verseStart: item.verse,
      verseEnd: item.verse,
      reference: referenceName(books, item),
      source: 'tcr',
      context: `${trTopic(item.topic)} (a partir de ${item.from})`,
    }),
    [books],
  );
  void memoTick;

  const saveAll = () => saveManyWithUndo(shown.map(memoItem), () => setMemoTick((n) => n + 1));

  const download = () => {
    if (!run) return;
    const text = buildDownload(books, run.startRef, { ...run.result, verses: shown }, summary, run.limit);
    const file = run.startRef.toLocaleLowerCase('pt-PT').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').replace(/[. ]+$/g, '');
    downloadText(`${file} - cadeia thompson.txt`, '﻿' + text.replace(/\r\n/g, '\r\n'));
  };

  return (
    <div className="grid gap-6">
      <Section className="p-5">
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
          <div className={cn('grid gap-3 sm:grid-cols-4', mode === 'themes' && 'hidden')}>
            <Field label="Livro" htmlFor="tc-book" className="sm:col-span-2">
              <Select id="tc-book" value={book} onChange={(e) => changeBook(Number(e.target.value))}>
                {books.map((b, i) => (
                  <option key={b.name} value={i}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Capítulo" htmlFor="tc-chapter">
              <Select id="tc-chapter" value={chapter} onChange={(e) => changeChapter(Number(e.target.value))}>
                {chapters.map((_, i) => (
                  <option key={i} value={i}>
                    {i + 1}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Versículo" htmlFor="tc-verse">
              <Select id="tc-verse" value={verse} disabled={whole} onChange={(e) => changeVerse(Number(e.target.value))}>
                {verses.map((_, i) => (
                  <option key={i} value={i}>
                    {i + 1}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Até ao capítulo" htmlFor="tc-end-chapter">
              <Select id="tc-end-chapter" value={endChapter} disabled={whole} onChange={(e) => changeEndChapter(Number(e.target.value))}>
                {endChapters.map((i) => (
                  <option key={i} value={i}>
                    {i + 1}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Até ao versículo" htmlFor="tc-end-verse">
              <Select id="tc-end-verse" value={endVerse} disabled={whole} onChange={(e) => setEndVerse(Number(e.target.value))}>
                {endVerses.map((i) => (
                  <option key={i} value={i}>
                    {i + 1}
                  </option>
                ))}
              </Select>
            </Field>
            <label className="flex items-center gap-2 text-sm sm:col-span-2 sm:pt-6">
              <Checkbox checked={whole} onChange={(e) => setWhole(e.target.checked)} className="size-4 accent-[var(--primary)]" />
              Explorar o capítulo inteiro
            </label>
          </div>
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

          <details className="rounded-xl border border-border bg-surface p-3">
            <summary className="cursor-pointer text-sm font-medium">
              Escolher livros das referências{' '}
              <span className="font-normal text-muted">
                ({bookSet.size === books.length ? `todos os ${books.length}` : `${bookSet.size} de ${books.length}`})
              </span>
            </summary>
            <div className="mt-3 grid gap-3">
              <div className="flex flex-wrap gap-2">
                <div className="min-w-48 flex-1">
                  <SearchInput value={bookQuery} onChange={(e) => setBookQuery(e.target.value)} placeholder="Filtrar livros…" aria-label="Filtrar livros" />
                </div>
                <Button type="button" size="sm" onClick={() => setBookSet(new Set([...bookSet, ...books.map((_, i) => i).filter((i) => normalize(books[i].name).includes(normalize(bookQuery)))]))}>
                  Selecionar visíveis
                </Button>
                <Button type="button" size="sm" onClick={() => setBookSet(new Set(books.map((_, i) => i)))}>
                  Todos
                </Button>
                <Button type="button" size="sm" onClick={() => setBookSet(new Set())}>
                  Limpar
                </Button>
              </div>
              <div className="grid gap-x-4 gap-y-1 sm:grid-cols-3 lg:grid-cols-4">
                {books.map((b, i) =>
                  normalize(b.name).includes(normalize(bookQuery)) ? (
                    <label key={b.name} className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={bookSet.has(i)}
                        className="size-4 accent-[var(--primary)]"
                        onChange={(e) => {
                          const next = new Set(bookSet);
                          if (e.target.checked) next.add(i);
                          else next.delete(i);
                          setBookSet(next);
                        }}
                      />
                      {b.name}
                    </label>
                  ) : null,
                )}
              </div>
            </div>
          </details>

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

      {!run && (
        <div className="flex items-center gap-3 rounded-xl border border-dashed border-border px-4 py-3 text-sm text-muted">
          <ChevronDown className="size-4 -rotate-90" aria-hidden />
          <span>
            <strong className="font-medium text-foreground">Escolher temas da cadeia</strong> — carregue em «Explorar cadeia» e este painel abre aqui, com uma caixa por tema.
          </span>
        </div>
      )}

      {run && (
        <section ref={results} aria-labelledby="tc-results" className="grid scroll-mt-4 gap-4">
          <ResultsHeader id="tc-results" title="Versículos na cadeia" summary={summary}>
              <Cluster label="Lista de memorização">
                <Button size="sm" variant="soft" onClick={saveAll} disabled={!shown.length}>
                  <BookmarkPlus aria-hidden /> Guardar todos na lista
                </Button>
                <Button size="sm" asChild>
                  <Link to={legacyLink('index.html?tab=memo')}>Ver lista ({memo.count()})</Link>
                </Button>
              </Cluster>
              <Cluster label="Exportar">
                <Button size="sm" onClick={download}>
                  <Download aria-hidden /> Descarregar .txt
                </Button>
              </Cluster>
          </ResultsHeader>

          {run.result.topics.length > 8 ? (
            <details className="text-sm">
              <summary className="cursor-pointer font-medium">Tópicos ligados ao ponto de partida ({formatNumber(run.result.topics.length)})</summary>
              <p className="mt-2 text-muted">{run.result.topics.join('; ')}</p>
            </details>
          ) : (
            <p className="text-sm">
              {run.result.topics.length ? (
                <>
                  <strong>Tópicos ligados ao versículo inicial:</strong> {run.result.topics.join('; ')}
                </>
              ) : (
                <span className="text-muted">Não há tópicos Thompson indexados para o versículo inicial.</span>
              )}
            </p>
          )}

          <ThemePanel verses={run.result.verses} off={off} setOff={setOff} query={themeQuery} setQuery={setThemeQuery} />

          <ResultList empty={!shown.length && (run.result.verses.length ? 'Nenhum tema selecionado: marque pelo menos um tema acima.' : 'Não foram encontradas outras passagens nos tópicos deste versículo.')}>
            {shown.map((item) => {
              const key = memo.makeKey(item.bookIdx, item.chapter, item.verse, item.verse);
              const saved = memo.has(key);
              const commentary = window.COMMENTARY_BOOK_IDS?.[item.bookIdx];
              const name = referenceName(books, item);
              return (
                <ResultCard
                  key={`${item.bookIdx}.${item.chapter}.${item.verse}`}
                  title={name}
                  meta={`${item.depth > 0 ? `nível ${item.depth} · ` : ''}tópico: ${trTopic(item.topic)} · ${item.topicCount} ${item.topicCount === 1 ? 'tópico associado' : 'tópicos associados'}${item.depth > 0 ? ` · a partir de ${item.from}` : ''}`}
                  actions={
                    <>
                      <Cluster label="Ler mais">
                        <VerseLinks book={item.bookIdx} chapter={item.chapter} verse={item.verse} themes={false} />
                        {commentary && (
                          <Button size="sm" asChild>
                            <Link to={legacyLink(`commentary.html?book=${commentary}&chapter=${item.chapter}&verse=${item.verse}`)}>Comentário</Link>
                          </Button>
                        )}
                        <Button size="sm" asChild>
                          <Link to={legacyLink(memo.practiceUrl(item.bookIdx, item.chapter, item.verse))}>
                            <Pencil aria-hidden /> Praticar
                          </Link>
                        </Button>
                      </Cluster>
                      <Button
                        size="sm"
                        variant={saved ? 'success' : 'soft'}
                        aria-pressed={saved}
                        onClick={() => toggleWithUndo(memoItem(item), name, () => setMemoTick((n) => n + 1))}
                      >
                        {saved ? <BookmarkCheck aria-hidden /> : <BookmarkPlus aria-hidden />} {saved ? 'Guardado' : 'Memorizar'}
                      </Button>
                    </>
                  }
                >
                  {item.depth > 0 && density !== 'compact' && (
                    <p className="mt-2 text-sm leading-relaxed text-muted">
                      <span className="font-medium">Texto de origem ({item.from}):</span> {verseText(books, item.fromNode) || 'Texto indisponível nesta tradução.'}
                    </p>
                  )}
                  <p className="mt-1.5 text-base leading-relaxed">{verseText(books, item) || 'Texto indisponível nesta tradução.'}</p>
                </ResultCard>
              );
            })}
          </ResultList>
        </section>
      )}
    </div>
  );
}

function ThemePanel({
  verses,
  off,
  setOff,
  query,
  setQuery,
}: {
  verses: ChainNode[];
  off: Set<string>;
  setOff: (next: Set<string>) => void;
  query: string;
  setQuery: (value: string) => void;
}) {
  const tree = useMemo(() => themeTree(verses), [verses]);
  const total = tree.reduce((sum, t) => sum + t.themes.length, 0);
  if (!total) return null;
  const q = query.trim().toLocaleLowerCase('pt-PT');
  const visible = tree
    .map((t) => ({ ...t, themes: t.themes.filter((th) => !q || `${t.name} ${th.label}`.toLocaleLowerCase('pt-PT').includes(q)) }))
    .filter((t) => t.themes.length);
  const set = (fulls: string[], on: boolean) => {
    const next = new Set(off);
    for (const f of fulls) {
      if (on) next.delete(f);
      else next.add(f);
    }
    setOff(next);
  };
  return (
    <details className="group rounded-xl border border-border bg-surface p-3" open>
      <summary className="flex cursor-pointer items-center gap-2 text-sm font-medium">
        <ChevronDown className="size-4 transition-transform group-not-open:-rotate-90" aria-hidden />
        {off.size ? `Temas da cadeia: ${total - off.size} de ${total} escolhidos` : 'Escolher temas da cadeia'}
      </summary>
      <div className="mt-3 grid gap-3">
        <div className="flex flex-wrap gap-2">
          <div className="min-w-48 flex-1">
            <SearchInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filtrar temas…" aria-label="Filtrar temas" />
          </div>
          <Button type="button" size="sm" onClick={() => set(visible.flatMap((t) => t.themes.map((th) => th.full)), true)}>
            Todos
          </Button>
          <Button type="button" size="sm" onClick={() => set(visible.flatMap((t) => t.themes.map((th) => th.full)), false)}>
            Nenhum
          </Button>
        </div>
        <p className="text-sm text-muted">
          Cada caixa é um tema no nível mais fino do índice Thompson (tópico › secção › subsecção). Marque a caixa do tópico para marcar todos os seus temas.
        </p>
        <div className="pr-1">
          {visible.map((topic) => {
            const all = tree.find((t) => t.name === topic.name)!.themes;
            const on = all.filter((th) => !off.has(th.full)).length;
            return (
              <div key={topic.name} className="mb-3">
                <label className="flex items-center gap-2 text-sm font-semibold">
                  <Checkbox
                    checked={on === all.length}
                    ref={(el) => {
                      if (el) el.indeterminate = on > 0 && on < all.length;
                    }}
                    onChange={(e) => set(all.map((th) => th.full), e.target.checked)}
                  />
                  {topic.name} <span className="font-normal text-muted">({topic.count})</span>
                </label>
                <div className="ml-6 mt-1 grid gap-1">
                  {topic.themes.map((th) => (
                    <label key={th.full} className={cn('flex items-start gap-2 text-sm')}>
                      <Checkbox checked={!off.has(th.full)} onChange={(e) => set([th.full], e.target.checked)} />
                      <span>
                        {th.label} <span className="text-muted">· {th.count} {th.count === 1 ? 'versículo' : 'versículos'} · nível {th.depth}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </details>
  );
}

const PAGE = 150;

/** The book's topics (~4000) with their sub-topics: pick whole topics or single sub-topics. */
function TopicPicker({ picked, setPicked }: { picked: Set<string>; setPicked: (next: Set<string>) => void }) {
  const all = useMemo(() => topicNames(), []);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Set<number>>(() => new Set());
  const [limit, setLimit] = useState(PAGE);
  const q = normalize(query.trim());
  const matches = useMemo(() => (q ? all.filter((t) => normalize(`${t.name} ${t.en}`).includes(q)) : all), [all, q]);
  useEffect(() => setLimit(PAGE), [q]);

  const toggle = (key: string, on: boolean, clear: string[] = []) => {
    const next = new Set(picked);
    clear.forEach((k) => next.delete(k));
    if (on) next.add(key);
    else next.delete(key);
    setPicked(next);
  };
  const sectionKeys = (id: number) => topicInfo(id).sections.map((_, i) => `s:${id}:${i}`);

  return (
    <div className="grid gap-3 rounded-xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-56 flex-1">
          <Label htmlFor="tp-search">Procurar entre os {formatNumber(all.length)} temas</Label>
          <SearchInput id="tp-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ex.: Faith, Love, Salvation, Sabbath…" />
        </div>
        <Button type="button" size="sm" disabled={!picked.size} onClick={() => setPicked(new Set())}>
          Limpar ({picked.size})
        </Button>
      </div>
      <p className="text-sm text-muted">
        {formatNumber(matches.length)} {matches.length === 1 ? 'tema' : 'temas'}. Marque um tema para incluir todos os seus versículos, ou abra-o (▸) e marque só os subtemas que quiser. Os nomes seguem o índice Thompson original (em inglês).
      </p>
      <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
        {matches.slice(0, limit).map((t) => {
          const isOpen = open.has(t.id);
          const whole = picked.has(`t:${t.id}`);
          const info = isOpen || whole ? topicInfo(t.id) : null;
          const partial = !whole && sectionKeys(t.id).some((k) => picked.has(k));
          return (
            <li key={t.id} className="px-3 py-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-label={`${isOpen ? 'Fechar' : 'Abrir'} subtemas de ${t.name}`}
                  className="grid size-7 place-items-center rounded-md hover:bg-surface-2"
                  onClick={() => {
                    const next = new Set(open);
                    if (isOpen) next.delete(t.id);
                    else next.add(t.id);
                    setOpen(next);
                  }}
                >
                  <ChevronRight className={cn('size-4 transition-transform', isOpen && 'rotate-90')} aria-hidden />
                </button>
                <label className="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium">
                  <Checkbox
                    checked={whole}
                    ref={(el) => {
                      if (el) el.indeterminate = partial;
                    }}
                    onChange={(e) => toggle(`t:${t.id}`, e.target.checked, sectionKeys(t.id))}
                  />
                  <span className="truncate">{t.name}</span>
                  {info && <span className="shrink-0 font-normal text-muted">· {formatNumber(info.verses)} versículos</span>}
                </label>
              </div>
              {isOpen && info && (
                <div className="ml-9 mt-1 grid gap-1">
                  {info.sections.length === 0 && <span className="text-sm text-muted">Sem subtemas: só referências gerais.</span>}
                  {info.sections.map((s, i) => (
                    <label key={i} className="flex items-start gap-2 text-sm" style={{ paddingLeft: `${Math.max(0, s.depth - 1) * 14}px` }}>
                      <Checkbox
                        checked={whole || picked.has(`s:${t.id}:${i}`)}
                        disabled={whole}
                        onChange={(e) => toggle(`s:${t.id}:${i}`, e.target.checked)}
                      />
                      <span>
                        {s.name.split(' › ').at(-1)} <span className="text-muted">· {formatNumber(s.verses)}</span>
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </li>
          );
        })}
        {matches.length > limit && (
          <li className="p-3 text-center">
            <Button type="button" size="sm" onClick={() => setLimit(limit + PAGE * 2)}>
              Mostrar mais ({formatNumber(matches.length - limit)})
            </Button>
          </li>
        )}
        {!matches.length && <li className="p-4 text-sm text-muted">Nenhum tema encontrado.</li>}
      </ul>
    </div>
  );
}

/** Loads the Thompson index the first time the topic list is opened. */
function TopicPickerLoader(props: { picked: Set<string>; setPicked: (next: Set<string>) => void }) {
  const state = useAsync(() => Promise.all([loadGroups(['thompson']), loadThompsonPt()]));
  if (state.status === 'loading') return <Loading>A carregar o índice Thompson…</Loading>;
  if (state.status === 'error') return <Notice tone="error">{state.error}</Notice>;
  return <TopicPicker {...props} />;
}
