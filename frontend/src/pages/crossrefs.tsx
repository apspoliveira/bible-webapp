import { BookmarkCheck, BookmarkPlus, ClipboardCopy, Download, Network, Plus } from 'lucide-react';
import { VerseLinks } from '@/components/verse-links';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { Cluster, Loading, Notice, Page, PageHeader, ResultCard, ResultList, ResultsHeader, Section } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Checkbox, Chip, Field, Input, SearchInput, Select } from '@/components/ui/field';
import { SCOPE_GROUPS } from '@/lib/crossref-groups';
import { explore, formatRef, utils, type Options, type Priority, type Scope, type Sort, type Strategy, type Weights, type ExploreResult, type Start } from '@/lib/crossrefs';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { saveManyWithUndo, toggleWithUndo } from '@/lib/memo-undo';
import { routeForLegacyHref } from '@/lib/routes';
import { useAsync } from '@/lib/use-async';
import { downloadText, formatNumber, normalize } from '@/lib/utils';

const WEIGHTS_KEY = 'crossrefsWeights.v1';
const DEFAULT_WEIGHTS: Weights = { coloredWord: 1, divineTerm: 1, synonym: 1, strong: 1, incoming: 1 };

interface Passage {
  bookIdx: number;
  chapter: number;
  verse: number;
  endChapter: number;
  endVerse: number;
  wholeChapter: boolean;
}

async function load() {
  // The TSK index (~4 MB) and the colour ranking load when a search needs them, not with the page.
  await loadGroups(['bible', 'refs', 'memoList', 'crossrefsUtils']);
  return window.BIBLE_PT as BibleBook[];
}

export function CrossrefsPage() {
  const state = useAsync(load);
  return (
    <Page>
      <PageHeader
        title="Explorar referências"
        description="Percorra as ligações do Treasury of Scripture Knowledge a partir de qualquer versículo."
        actions={
          <Button asChild size="sm">
            <Link to="/estudar/referencias/completas">Outras fontes (comentário, livros, YouTube…)</Link>
          </Button>
        }
      />
      {state.status === 'loading' && <Loading>A carregar os dados bíblicos…</Loading>}
      {state.status === 'error' && <Notice tone="error">{state.error}</Notice>}
      {state.status === 'ready' && <Explorer books={state.data} />}
    </Page>
  );
}

function describe(books: BibleBook[], p: Passage) {
  const name = books[p.bookIdx].name;
  if (p.wholeChapter) return `${name} ${p.chapter} (capítulo inteiro)`;
  if (p.chapter === p.endChapter) return formatRef(books, p.bookIdx, p.chapter, p.verse, p.endVerse);
  return `${name} ${p.chapter}:${p.verse}-${p.endChapter}:${p.endVerse}`;
}

function readWeights(): Weights {
  try {
    const saved = localStorage.getItem(WEIGHTS_KEY);
    if (saved) return utils().normalizeWeights(JSON.parse(saved));
  } catch {
    /* ignore */
  }
  return DEFAULT_WEIGHTS;
}

function Explorer({ books }: { books: BibleBook[] }) {
  const [params] = useSearchParams();
  const [book, setBook] = useState(() => Math.min(Math.max(Number(params.get('book')) || 0, 0), books.length - 1));
  const [chapter, setChapter] = useState(Math.max((Number(params.get('chapter')) || 1) - 1, 0));
  const [verse, setVerse] = useState(Math.max((Number(params.get('verse')) || 1) - 1, 0));
  const [endChapter, setEndChapter] = useState(chapter);
  const [endVerse, setEndVerse] = useState(verse);
  const [whole, setWhole] = useState(false);
  const [ranges, setRanges] = useState<Passage[]>([]);
  const [quick, setQuick] = useState('');
  // Expert-tool habit: the last settings stay between visits.
  const saved = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('crossrefs.settings') || '{}') as Record<string, unknown>;
    } catch {
      return {};
    }
  }, []);
  const [depth, setDepth] = useState(Number(saved.depth) || 2);
  const [totalLimit, setTotalLimit] = useState(Number(saved.totalLimit) || 200);
  const [perVerse, setPerVerse] = useState(Number(saved.perVerse) || 100);
  const [strategy, setStrategy] = useState<Strategy>((saved.strategy as Strategy) || 'breadth');
  const [testament, setTestament] = useState<Options['testament']>((saved.testament as Options['testament']) || 'both');
  const [scope, setScope] = useState<Scope>(saved.scope === 'selected' ? 'all' : (saved.scope as Scope) || 'all');
  const [scopeBooks, setScopeBooks] = useState<Set<number>>(() => new Set());
  const [scopeQuery, setScopeQuery] = useState('');
  const [priority, setPriority] = useState<Priority>((saved.priority as Priority) || 'source');
  const [sort, setSort] = useState<Sort>((saved.sort as Sort) || 'relevance');
  const [includeRanges, setIncludeRanges] = useState(saved.includeRanges !== false);
  const [weights, setWeights] = useState<Weights>(readWeights);
  useEffect(() => {
    try {
      localStorage.setItem('crossrefs.settings', JSON.stringify({ depth, totalLimit, perVerse, strategy, testament, scope, priority, sort, includeRanges }));
    } catch {
      /* ignore */
    }
  }, [depth, totalLimit, perVerse, strategy, testament, scope, priority, sort, includeRanges]);
  const [busy, setBusy] = useState(false);
  const [run, setRun] = useState<{ start: Start; result: ExploreResult; options: Options } | null>(null);
  const [exportLimit, setExportLimit] = useState('');
  const [, setTick] = useState(0);
  const results = useRef<HTMLElement>(null);
  const memo = window.BibleMemoList!;

  const chapters = books[book].chapters;
  const endVerses = (chapters[endChapter] ?? []).map((_, i) => i).filter((i) => endChapter > chapter || i >= verse);

  useEffect(() => {
    const bump = () => setTick((n) => n + 1);
    window.addEventListener('memolistchange', bump);
    window.addEventListener('storage', bump);
    return () => {
      window.removeEventListener('memolistchange', bump);
      window.removeEventListener('storage', bump);
    };
  }, []);

  const current = (): Passage => ({
    bookIdx: book,
    chapter: chapter + 1,
    verse: whole ? 1 : verse + 1,
    endChapter: whole ? chapter + 1 : endChapter + 1,
    endVerse: whole ? chapters[chapter].length : endVerse + 1,
    wholeChapter: whole,
  });

  const applyQuick = () => {
    const parsed = utils().parseMultiplePassages(quick, books) as Passage[] | null;
    if (!parsed) {
      toast.warning('Não percebi a referência. Exemplo: João 3:16-18; Romanos 8:28-30; Salmos 23');
      return;
    }
    setRanges(parsed);
    setQuick('');
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    let passages = ranges;
    if (!passages.length) {
      const p = current();
      if (p.endChapter < p.chapter || (p.endChapter === p.chapter && p.endVerse < p.verse)) {
        toast.warning('O fim do intervalo deve ser igual ou posterior ao início.');
        return;
      }
      passages = [p];
    }
    if (scope === 'selected' && !scopeBooks.size) {
      toast.warning('Selecione pelo menos um grupo ou livro, ou escolha outro âmbito de livros.');
      return;
    }
    const nodes = utils().expandPassagesToNodes(passages, books);
    if (!nodes.length) {
      toast.warning('Os intervalos selecionados não contêm versículos válidos.');
      return;
    }
    const w = utils().normalizeWeights(weights) as Weights;
    try {
      localStorage.setItem(WEIGHTS_KEY, JSON.stringify(w));
    } catch {
      /* ignore */
    }
    const options: Options = { depth, totalLimit, perVerseLimit: perVerse, strategy, testament, scope, scopeBooks, priority, sort, includeRanges, weights: w };
    const start: Start = { reference: passages.map((p) => describe(books, p)).join('; '), nodes };
    setBusy(true);
    setTimeout(async () => {
      try {
        await loadGroups(['tsk']);
        if (priority === 'colored' || sort === 'colored') await loadGroups(['highlight', 'highlightRankingData']);
        if (w.strong > 0) await loadGroups(['hebrewRefs', 'greekRefs', 'lxxRefs']);
        const result = explore(books, start, options);
        setRun({ start, result, options });
        toast[result.truncated ? 'warning' : 'success'](
          result.truncated ? 'A exploração atingiu o limite de ligações listadas.' : 'Exploração concluída.',
        );
        setTimeout(() => results.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Não foi possível explorar as referências.');
      } finally {
        setBusy(false);
      }
    }, 30);
  };

  const exportList = useMemo(() => {
    if (!run) return [];
    const n = Number(exportLimit);
    return n > 0 ? run.result.references.slice(0, n) : run.result.references;
  }, [run, exportLimit]);

  const memoItem = (r: { bookIdx: number; chapter: number; verseStart: number; verseEnd: number; reference: string; from: string }) => ({
    bookIdx: r.bookIdx,
    chapter: r.chapter,
    verseStart: r.verseStart,
    verseEnd: r.verseEnd,
    reference: r.reference,
    source: 'crossrefs',
    context: `A partir de ${r.from}`,
  });

  const lines = () =>
    exportList.map((r) => `${r.reference} (nível ${r.depth}; ligação a partir de ${r.from})${r.text ? `\n${r.text}` : ''}`).join('\n\n');
  const copy = async (text: string, ok: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(ok);
    } catch {
      toast.error('Não foi possível copiar para a área de transferência.');
    }
  };

  const groups = SCOPE_GROUPS.filter((g) => normalize(`${g.section} ${g.name}`).includes(normalize(scopeQuery)));
  const toggleBooks = (list: number[], on: boolean) => {
    const next = new Set(scopeBooks);
    list.forEach((b) => (on ? next.add(b) : next.delete(b)));
    setScopeBooks(next);
    setScope('selected');
  };
  const wInput = (k: keyof Weights, label: string) => (
    <Field label={label} htmlFor={`w-${k}`}>
      <Input id={`w-${k}`}  type="number" min={0} max={50} step={0.5} value={weights[k]} onChange={(e) => setWeights({ ...weights, [k]: Number(e.target.value) })} />
    </Field>
  );

  return (
    <div className="grid gap-6">
      <Section className="p-5">
        <form onSubmit={submit} onKeyDown={(e) => (e.ctrlKey || e.metaKey) && e.key === 'Enter' && submit(e)} className="grid gap-10">
          <fieldset className="grid gap-3">
            <legend className="mb-1 font-serif text-lg font-semibold">1. Passagem inicial</legend>
            <div className="flex flex-wrap items-end gap-2">
              <Field label="Referência rápida ou vários intervalos" htmlFor="x-quick" className="min-w-64 flex-1">
                <Input id="x-quick"  value={quick} onChange={(e) => setQuick(e.target.value)} placeholder="Ex.: João 3:16-18; Romanos 8:28-30; Gn 1:28-2:3 ou Salmos 23" />
              </Field>
              <Button type="button" onClick={applyQuick} disabled={!quick.trim()}>
                Aplicar
              </Button>
            </div>
            {ranges.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {ranges.map((p, i) => (
                  <Chip key={i} onRemove={() => setRanges(ranges.filter((_, j) => j !== i))} removeLabel={`Remover ${describe(books, p)}`}>{describe(books, p)}</Chip>
                ))}
                <Button type="button" size="sm" variant="ghost" onClick={() => setRanges([])}>
                  Limpar lista
                </Button>
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-5">
              <Field label="Livro" htmlFor="x-book" className="sm:col-span-2">
                <Select
                  id="x-book"
                  value={book}
                  onChange={(e) => {
                    setBook(Number(e.target.value));
                    setChapter(0);
                    setVerse(0);
                    setEndChapter(0);
                    setEndVerse(0);
                  }}
                >
                  {books.map((b, i) => (
                    <option key={b.name} value={i}>
                      {b.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Capítulo inicial" htmlFor="x-chapter">
                <Select
                  id="x-chapter"
                  value={chapter}
                  onChange={(e) => {
                    const c = Number(e.target.value);
                    setChapter(c);
                    setVerse(0);
                    setEndChapter(c);
                    setEndVerse(0);
                  }}
                >
                  {chapters.map((_, i) => (
                    <option key={i} value={i}>
                      {i + 1}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Versículo inicial" htmlFor="x-verse">
                <Select
                  id="x-verse"
                  value={verse}
                  disabled={whole}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setVerse(v);
                    if (endChapter === chapter && endVerse < v) setEndVerse(v);
                  }}
                >
                  {chapters[chapter].map((_, i) => (
                    <option key={i} value={i}>
                      {i + 1}
                    </option>
                  ))}
                </Select>
              </Field>
              <div />
              <Field label="Capítulo final" htmlFor="x-end-chapter">
                <Select
                  id="x-end-chapter"
                  value={endChapter}
                  disabled={whole}
                  onChange={(e) => {
                    const c = Number(e.target.value);
                    setEndChapter(c);
                    setEndVerse(c > chapter ? chapters[c].length - 1 : verse);
                  }}
                >
                  {chapters.map((_, i) => i).filter((i) => i >= chapter).map((i) => (
                    <option key={i} value={i}>
                      {i + 1}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Versículo final" htmlFor="x-end-verse">
                <Select id="x-end-verse" value={endVerse} disabled={whole} onChange={(e) => setEndVerse(Number(e.target.value))}>
                  {endVerses.map((i) => (
                    <option key={i} value={i}>
                      {i + 1}
                    </option>
                  ))}
                </Select>
              </Field>
              <label className="flex items-center gap-2 text-sm sm:col-span-2 sm:pt-6">
                <Checkbox checked={whole} onChange={(e) => setWhole(e.target.checked)} />
                Explorar o capítulo inteiro
              </label>
              <div className="sm:pt-6">
                <Button type="button" size="sm" onClick={() => setRanges([...ranges, current()])}>
                  <Plus aria-hidden /> Adicionar à lista
                </Button>
              </div>
            </div>
          </fieldset>

          <fieldset className="grid gap-3">
            <legend className="mb-1 font-serif text-lg font-semibold">2. Profundidade, filtros e ordenação</legend>
            <div className="grid gap-3 sm:grid-cols-4">
              <Field label="Profundidade (1–1000)" htmlFor="x-depth">
                <Input id="x-depth"  type="number" min={1} max={1000} value={depth} required onChange={(e) => setDepth(Number(e.target.value))} />
              </Field>
              <Field label="Máx. ligações listadas" htmlFor="x-total">
                <Input id="x-total"  type="number" min={1} max={100000000} value={totalLimit} required onChange={(e) => setTotalLimit(Number(e.target.value))} />
              </Field>
              <Field label="Máx. por versículo explorado" htmlFor="x-per">
                <Input id="x-per"  type="number" min={1} max={100} value={perVerse} required onChange={(e) => setPerVerse(Number(e.target.value))} />
              </Field>
              <Field label="Ordem de exploração" htmlFor="x-strategy">
                <Select id="x-strategy" value={strategy} onChange={(e) => setStrategy(e.target.value as Strategy)}>
                  <option value="breadth">Em largura — ligações mais próximas primeiro</option>
                  <option value="depth">Em profundidade — seguir cada ramo</option>
                </Select>
              </Field>
              <Field label="Testamento" htmlFor="x-testament">
                <Select id="x-testament" value={testament} onChange={(e) => setTestament(e.target.value as Options['testament'])}>
                  <option value="both">Antigo e Novo Testamento</option>
                  <option value="old">Só Antigo Testamento</option>
                  <option value="new">Só Novo Testamento</option>
                </Select>
              </Field>
              <Field label="Âmbito dos livros" htmlFor="x-scope">
                <Select id="x-scope" value={scope} onChange={(e) => setScope(e.target.value as Scope)}>
                  <option value="all">Todos os livros</option>
                  <option value="same">Só o mesmo livro de origem</option>
                  <option value="other">Só outros livros</option>
                  <option value="selected">Grupos e livros selecionados</option>
                </Select>
              </Field>
              <Field label="Prioridade de exploração" htmlFor="x-priority">
                <Select id="x-priority" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
                  <option value="source">Ordem original do TSK</option>
                  <option value="connected">Mais ligações próprias</option>
                  <option value="sparse">Menos ligações próprias</option>
                  <option value="colored">Melhor ranking de palavras coloridas</option>
                </Select>
              </Field>
              <Field label="Ordenação dos resultados" htmlFor="x-sort">
                <Select id="x-sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                  <option value="relevance">Relevância na rede explorada</option>
                  <option value="closest">Mais próximos do inicial</option>
                  <option value="incoming">Mais ligações recebidas</option>
                  <option value="outgoing">Mais ligações próprias</option>
                  <option value="colored">Palavras coloridas ponderadas</option>
                  <option value="canonical">Ordem bíblica</option>
                </Select>
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={includeRanges} onChange={(e) => setIncludeRanges(e.target.checked)} />
              Incluir referências cruzadas que abrangem vários versículos
            </label>

            <details className="rounded-xl border border-border bg-surface p-3">
              <summary className="cursor-pointer text-sm font-medium">
                Escolher grupos e livros <span className="font-normal text-muted">({scopeBooks.size} livros marcados)</span>
              </summary>
              <div className="mt-3 grid gap-3">
                <div className="flex flex-wrap gap-2">
                  <div className="min-w-48 flex-1">
                    <SearchInput value={scopeQuery} onChange={(e) => setScopeQuery(e.target.value)} placeholder="Filtrar grupos e livros…" aria-label="Filtrar grupos e livros" />
                  </div>
                  <Button type="button" size="sm" onClick={() => setScopeBooks(new Set())}>
                    Limpar seleção
                  </Button>
                </div>
                <div className="grid gap-1 sm:grid-cols-2">
                  {groups.map((g) => {
                    const all = g.books.every((b) => scopeBooks.has(b));
                    return (
                      <label key={g.name} className="flex items-start gap-2 text-sm">
                        <Checkbox checked={all} onChange={(e) => toggleBooks(g.books, e.target.checked)} />
                        <span>
                          {g.name} <span className="text-muted">· {g.section}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
                <div className="grid gap-x-4 gap-y-1 sm:grid-cols-3 lg:grid-cols-4">
                  {books.map((b, i) =>
                    normalize(b.name).includes(normalize(scopeQuery)) ? (
                      <label key={b.name} className="flex items-center gap-2 text-sm">
                        <Checkbox checked={scopeBooks.has(i)} onChange={(e) => toggleBooks([i], e.target.checked)} />
                        {b.name}
                      </label>
                    ) : null,
                  )}
                </div>
              </div>
            </details>

            <details className="rounded-xl border border-border bg-surface p-3">
              <summary className="cursor-pointer text-sm font-medium">Pesos das valorizações</summary>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-6">
                {wInput('coloredWord', 'Palavras coloridas')}
                {wInput('divineTerm', 'Termos divinos')}
                {wInput('synonym', 'Sinónimos')}
                {wInput('strong', "Códigos Strong's")}
                {wInput('incoming', 'Ligações na rede')}
                <div className="flex items-end">
                  <Button type="button" size="sm" className="w-full" onClick={() => setWeights(DEFAULT_WEIGHTS)}>
                    Repor padrões
                  </Button>
                </div>
              </div>
              <p className="mt-2 text-sm text-muted">Define o peso de cada critério na ordenação. Um peso 0 desliga o critério (com Strong's a 0 os léxicos nem são carregados).</p>
            </details>
          </fieldset>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-xl text-sm text-muted">Esta página usa a fonte TSK. Para cruzar também comentário, Espírito de Profecia, livros, revistas, dissertações ou YouTube, use a versão completa. Atalho: Ctrl+Enter.</p>
            <Button type="submit" variant="primary" disabled={busy || (scope === 'selected' && !scopeBooks.size)}>
              <Network aria-hidden /> {busy ? 'A explorar…' : 'Explorar referências'}
            </Button>
          </div>
        </form>
      </Section>

      {run && (
        <section ref={results} aria-labelledby="x-results" className="grid scroll-mt-4 gap-4">
          <ResultsHeader
            id="x-results"
            title="Referências cruzadas"
            summary={
              <>
                {run.start.reference} · {formatNumber(run.result.references.length)} ligações listadas · {formatNumber(run.result.uniqueReferenceCount)} passagens únicas · {formatNumber(run.result.exploredVerses)} versículos explorados · profundidade atingida: {run.result.maxDepthReached}
                {run.result.truncated ? ` · limitado a ${formatNumber(run.options.totalLimit)}` : ''}
              </>
            }
          >
            <Cluster label="Lista de memorização">
              <Button
                size="sm"
                variant="soft"
                disabled={!run.result.references.length}
                onClick={() => saveManyWithUndo(run.result.references.map(memoItem), () => setTick((n) => n + 1))}
              >
                <BookmarkPlus aria-hidden /> Guardar todos na lista
              </Button>
              <Button size="sm" asChild>
                <Link to={routeForLegacyHref('index.html?tab=memo') ?? '/'}>Ver lista ({memo.count()})</Link>
              </Button>
            </Cluster>
          <Cluster label="Exportar" className="items-end">
            <Field label="Máx. refs. a exportar" htmlFor="x-export">
              <Input id="x-export" className="w-36" type="number" min={1} placeholder="todas" value={exportLimit} onChange={(e) => setExportLimit(e.target.value)} />
            </Field>
            <Button size="sm" onClick={() => copy(lines(), 'Lista copiada.')}>
              <ClipboardCopy aria-hidden /> Copiar lista
            </Button>
            <Button size="sm" onClick={() => copy([...new Set(exportList.map((r) => r.reference))].join('; '), 'Referências copiadas.')}>
              Copiar só referências
            </Button>
            <Button
              size="sm"
              onClick={() => downloadText(`${run.start.reference.toLocaleLowerCase('pt-PT').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').replace(/[. ]+$/g, '')}.txt`, '﻿' + lines())}
            >
              <Download aria-hidden /> Descarregar .txt
            </Button>
          </Cluster>
          </ResultsHeader>

          <ResultList empty={!run.result.references.length && 'Não foram encontradas referências com estes filtros.'}>
            {run.result.references.map((r, i) => {
              const key = memo.makeKey(r.bookIdx, r.chapter, r.verseStart, r.verseEnd);
              const saved = memo.has(key);
              const commentary = window.COMMENTARY_BOOK_IDS?.[r.bookIdx];
              return (
                <ResultCard
                  key={`${r.reference}-${r.from}-${i}`}
                  title={r.reference}
                  meta={
                    <>nível {r.depth} · ligação a partir de {r.from} · {r.incomingCount} origens na rede · {r.outgoingCount} ligações TSK
                        {r.synonymMatchCount > 0 && ` · ${r.synonymMatchCount} ${r.synonymMatchCount === 1 ? 'sinónimo' : 'sinónimos'}: ${r.synonymPairs.slice(0, 3).map((p) => `${p.source}↔${p.target}`).join(', ')}`}
                        {r.strongMatchCount > 0 && ` · ${r.strongMatchCount} códigos Strong's em comum`}
                        {run.options.sort === 'colored' && r.colorDensity && ` · densidade ponderada: ${utils().effectiveColoredScore(r.colorDensity, r.synonymPerWord, r.strongPerWord, run.options.weights).toLocaleString('pt', { maximumFractionDigits: 3 })} pontos/palavra`}</>
                  }
                  actions={
                    <>
                      <Cluster label="Ler mais">
                        <VerseLinks book={r.bookIdx} chapter={r.chapter} verse={r.verseStart} />
                        {commentary && (
                          <Button size="sm" asChild>
                            <Link to={routeForLegacyHref(`commentary.html?book=${commentary}&chapter=${r.chapter}&verse=${r.verseStart}`) ?? '/'}>Comentário</Link>
                          </Button>
                        )}
                        <Button size="sm" asChild>
                          <Link to={routeForLegacyHref(memo.practiceUrl(r.bookIdx, r.chapter, r.verseStart)) ?? '/'}>Praticar</Link>
                        </Button>
                      </Cluster>
                      <Button
                        size="sm"
                        variant={saved ? 'success' : 'soft'}
                        aria-pressed={saved}
                        onClick={() => toggleWithUndo(memoItem(r), r.reference, () => setTick((n) => n + 1))}
                      >
                        {saved ? <BookmarkCheck aria-hidden /> : <BookmarkPlus aria-hidden />} {saved ? 'Guardado' : 'Memorizar'}
                      </Button>
                    
                    </>
                  }
                >
                  <p className="mt-2 whitespace-pre-line text-base leading-relaxed">{r.text || 'Texto indisponível nesta tradução.'}</p>
                </ResultCard>
              );
            })}
          </ResultList>
        </section>
      )}
    </div>
  );
}
