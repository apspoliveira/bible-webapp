import { Download, MessageSquareQuote } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Loading, Notice, Page, PageHeader, Pagination, Section, Stat, VerseFilters, type BookOption } from '@/components/page';
import { Button } from '@/components/ui/button';
import { loadGroups, nextFrame, type CommentaryRecord, type HighlightRecord } from '@/lib/legacy';
import { useAsync } from '@/lib/use-async';
import { cn, csvField, downloadText, formatNumber } from '@/lib/utils';

const PAGE_SIZE = 100;

function usePaged<T>(rows: T[], resetKey: string) {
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
      document.getElementById('conteudo')?.scrollTo({ top: 0, behavior: 'smooth' });
    },
  };
}

function Rank({ value }: { value: number }) {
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

function Table({ head, children }: { head: ReactNode; children: ReactNode }) {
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

async function loadHighlightRanking() {
  await loadGroups(['bible', 'highlight', 'highlightRankingData']);
  await nextFrame();
  const result = window.HighlightRankingData!.buildRecords(window.BIBLE_PT!, window.BibleHighlight!);
  const books: BookOption[] = window.BIBLE_PT!.map((b, i) => ({ value: String(i), label: b.name, chapters: b.chapters.length }));
  return { ...result, books, coloredVerses: result.records.filter((r) => r.coloredWords > 0).length };
}

function ColoredWords({ text }: { text: string }) {
  const words = text.split(/\s+/).filter(Boolean);
  const spans = window.BibleHighlight!.computeSpans(words);
  const tokens = spans.flatMap((style, i) => (style ? [{ word: words[i], style, i }] : []));
  if (!tokens.length) return <span className="text-muted">Nenhuma</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {tokens.map((t) => (
        <span
          key={t.i}
          className="rounded px-1.5 py-px text-sm font-medium"
          style={{ color: t.style.color, backgroundColor: t.style.backgroundColor }}
        >
          {t.word}
        </span>
      ))}
    </span>
  );
}

export function HighlightRankingPage() {
  const state = useAsync(loadHighlightRanking);
  return (
    <Page>
      <PageHeader
        title="Ranking de palavras a cores"
        parent={{ label: 'Marcar palavras', to: '/marcar' }}
        description="Versículos da Bíblia ACF ordenados pelas palavras destacadas com as mesmas cores da prática de memorização."
      />
      {state.status === 'loading' && <Loading>A analisar as palavras coloridas de toda a Bíblia…</Loading>}
      {state.status === 'error' && <Notice tone="error">{state.error}</Notice>}
      {state.status === 'ready' && <HighlightRanking {...state.data} />}
    </Page>
  );
}

function HighlightRanking({
  records,
  books,
  totalColoredWords,
  totalDivineOccurrences,
  totalScore,
  coloredVerses,
}: {
  records: HighlightRecord[];
  books: BookOption[];
  totalColoredWords: number;
  totalDivineOccurrences: number;
  totalScore: number;
  coloredVerses: number;
}) {
  const [book, setBook] = useState('all');
  const [chapter, setChapter] = useState('all');
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const filtered = useMemo(
    () => window.HighlightRankingData!.filterRecords(records, book, chapter, deferred),
    [records, book, chapter, deferred],
  );
  const { page, pageCount, visible, setPage } = usePaged(filtered, `${book}|${chapter}|${deferred}`);

  const downloadCsv = () => {
    const lines = [['Posição', 'Versículo', 'Palavras coloridas', 'Termos relacionados com Deus', 'Pontuação ponderada'].join(';')];
    for (const r of records) {
      lines.push([r.rank, csvField(r.reference), r.coloredWords, csvField(r.divineTerms.join(', ')), r.score].join(';'));
    }
    downloadText('ranking-versiculos-palavras-coloridas.csv', '﻿' + lines.join('\r\n'), 'text/csv;charset=utf-8');
    toast.success('Ranking completo descarregado em CSV.');
  };

  return (
    <div className="flex flex-col gap-6">
      <Section className="p-6">
        <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
          <Stat value={formatNumber(coloredVerses)} label={`de ${formatNumber(records.length)} versículos com cor`} emphasis />
          <Stat value={formatNumber(totalColoredWords)} label="palavras coloridas" />
          <Stat value={formatNumber(totalDivineOccurrences)} label="ocorrências dos termos de Deus" />
          <Stat value={formatNumber(totalScore)} label="pontos ponderados" />
        </div>
        <p className="mt-6 border-t border-border pt-4 text-sm leading-relaxed text-muted [text-wrap:pretty]">
          Cada palavra colorida vale 1 ponto. Cada ocorrência de Jesus, Espírito (com E maiúsculo), Cristo, Senhor ou Deus
          acrescenta 1 ponto, mesmo sem cor; quando também está colorida, vale 2. Escolha um versículo para o praticar.
        </p>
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
          queryLabel="Pesquisar referência"
          queryPlaceholder="João 3:16"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="tabular text-sm text-muted">{formatNumber(filtered.length)} versículos</span>
          <Button size="sm" onClick={downloadCsv}>
            <Download /> Descarregar CSV
          </Button>
        </div>
      </div>

      {filtered.length ? (
        <>
          <Table
            head={
              <>
                <th className="w-16">Posição</th>
                <th>Versículo</th>
                <th>Palavras destacadas</th>
                <th className="hidden md:table-cell">Termos de Deus</th>
                <th className="text-right">Destaques</th>
                <th className="text-right">Pontos</th>
              </>
            }
          >
            {visible.map((r) => (
              <tr key={r.reference} className="transition-colors hover:bg-surface-2">
                <td>
                  <Rank value={r.rank} />
                </td>
                <td className="whitespace-nowrap">
                  <Link
                    to={`/pratica?book=${r.bookIdx}&chapter=${r.chapter}&verse=${r.verse}`}
                    className="font-serif font-semibold text-primary underline-offset-4 hover:underline"
                    title="Praticar este versículo"
                  >
                    {r.reference}
                  </Link>
                </td>
                <td>
                  <ColoredWords text={r.text} />
                </td>
                <td className="hidden text-foreground/80 md:table-cell">
                  {r.divineTerms.length ? r.divineTerms.join(', ') : <span className="text-muted">Nenhum</span>}
                </td>
                <td className="tabular text-right">{formatNumber(r.coloredWords)}</td>
                <td className="tabular text-right font-semibold">{formatNumber(r.score)}</td>
              </tr>
            ))}
          </Table>
          <Pagination page={page} pageCount={pageCount} onChange={setPage} />
        </>
      ) : (
        <Notice>Nenhum versículo corresponde a este filtro. Experimente outro livro ou limpe a pesquisa.</Notice>
      )}
    </div>
  );
}

/* ------------------------- Versículos mais comentados ------------------------- */

async function loadCommentaryRanking() {
  await loadGroups(['bible', 'commentaryBooks', 'commentaryRankingData']);
  const response = await fetch('/data/commentary/verse-stats.json', { cache: 'no-cache' });
  if (!response.ok) {
    throw new Error(
      `O índice de comentários não está disponível (HTTP ${response.status}). Gere-o com python scripts/build_commentary_data.py e recarregue a página.`,
    );
  }
  const stats = await response.json();
  const ids = window.COMMENTARY_BOOK_IDS!;
  const records = window.CommentaryRankingData!.prepare(stats, window.BIBLE_PT!, ids);
  const books: BookOption[] = ids.map((id, i) => ({ value: id, label: window.BIBLE_PT![i].name, chapters: window.BIBLE_PT![i].chapters.length }));
  return { records, books };
}

export function CommentaryRankingPage() {
  const state = useAsync(loadCommentaryRanking);
  return (
    <Page>
      <PageHeader
        title="Versículos mais comentados"
        parent={{ label: 'Comentário', to: '/comentario' }}
        description="Versículos ordenados pelo volume de texto do comentário bíblico adventista. Mede a quantidade de comentário, não a importância do versículo."
        actions={
          <Button asChild variant="secondary" size="sm">
            <Link to="/comentario">
              <MessageSquareQuote /> Abrir o comentário
            </Link>
          </Button>
        }
      />
      {state.status === 'loading' && <Loading>A carregar o índice de comentários…</Loading>}
      {state.status === 'error' && <Notice tone="error">{state.error}</Notice>}
      {state.status === 'ready' && <CommentaryRanking {...state.data} />}
    </Page>
  );
}

function CommentaryRanking({ records, books }: { records: CommentaryRecord[]; books: BookOption[] }) {
  const [book, setBook] = useState('all');
  const [chapter, setChapter] = useState('all');
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const filtered = useMemo(
    () => window.CommentaryRankingData!.filter(records, book, chapter, deferred),
    [records, book, chapter, deferred],
  );
  const { page, pageCount, visible, setPage } = usePaged(filtered, `${book}|${chapter}|${deferred}`);
  const totalWords = useMemo(() => records.reduce((sum, r) => sum + r.words, 0), [records]);
  const maxWords = records[0]?.words || 1;

  const downloadCsv = () => {
    const lines = [['Posição', 'Versículo', 'Palavras', 'Entradas'].join(';')];
    for (const r of records) lines.push([r.rank, csvField(r.reference), r.words, r.comments].join(';'));
    downloadText('ranking-comentario-biblico-adventista.csv', '﻿' + lines.join('\r\n'), 'text/csv;charset=utf-8');
    toast.success('Ranking completo descarregado em CSV.');
  };

  return (
    <div className="flex flex-col gap-6">
      <Section className="p-6">
        <div className="grid grid-cols-2 gap-6 md:grid-cols-3">
          <Stat value={formatNumber(records.length)} label="versículos com comentário" emphasis />
          <Stat value={formatNumber(totalWords)} label="palavras de comentário" />
          <Stat value={records[0]?.reference ?? 'Nenhum'} label="versículo mais comentado" />
        </div>
        <p className="mt-6 border-t border-border pt-4 text-sm leading-relaxed text-muted [text-wrap:pretty]">
          Soma das palavras dos parágrafos extraídos para cada versículo. Os empates ordenam-se pelo número de entradas e
          depois pela ordem bíblica. Só entram comentários numerados por versículo presentes nos dados locais.
        </p>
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
          queryLabel="Pesquisar referência"
          queryPlaceholder="Daniel 8:14"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="tabular text-sm text-muted">{formatNumber(filtered.length)} versículos</span>
          <Button size="sm" onClick={downloadCsv}>
            <Download /> Descarregar CSV
          </Button>
        </div>
      </div>

      {filtered.length ? (
        <>
          <Table
            head={
              <>
                <th className="w-16">Posição</th>
                <th>Versículo</th>
                <th className="w-[38%] min-w-40">Palavras</th>
                <th className="text-right">Entradas</th>
              </>
            }
          >
            {visible.map((r) => (
              <tr key={`${r.bookId}.${r.chapter}.${r.verse}`} className="transition-colors hover:bg-surface-2">
                <td>
                  <Rank value={r.rank} />
                </td>
                <td className="whitespace-nowrap">
                  <Link
                    to={`/comentario?book=${encodeURIComponent(r.bookId)}&chapter=${r.chapter}&verse=${r.verse}`}
                    className="font-serif font-semibold text-primary underline-offset-4 hover:underline"
                    title="Ler o comentário deste versículo"
                  >
                    {r.reference}
                  </Link>
                </td>
                <td>
                  <div className="flex items-center gap-3">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2" aria-hidden>
                      <div className="h-full rounded-full bg-primary" style={{ width: `${(r.words / maxWords) * 100}%` }} />
                    </div>
                    <span className="tabular w-16 text-right font-semibold">{formatNumber(r.words)}</span>
                  </div>
                </td>
                <td className="tabular text-right text-foreground/80">{formatNumber(r.comments)}</td>
              </tr>
            ))}
          </Table>
          <Pagination page={page} pageCount={pageCount} onChange={setPage} />
        </>
      ) : (
        <Notice>Nenhum versículo corresponde a este filtro. Experimente outro livro ou limpe a pesquisa.</Notice>
      )}
    </div>
  );
}
