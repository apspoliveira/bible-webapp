import { Download } from 'lucide-react';
import { useDeferredValue, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Loading, Notice, Page, PageHeader, Pagination, Section, Stat, VerseFilters, type BookOption } from '@/components/page';
import { Button } from '@/components/ui/button';
import { loadGroups, nextFrame, type HighlightRecord } from '@/lib/legacy';
import { useAsync } from '@/lib/use-async';
import { csvField, downloadText, formatNumber } from '@/lib/utils';
import { Rank, Table, usePaged } from './shared';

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
        title="Palavras mais marcadas"
        description="Versículos da Bíblia ACF ordenados pelas palavras destacadas com as mesmas cores da prática de memorização."
      />
      {state.status === 'loading' && <Loading>A analisar as palavras coloridas de toda a Bíblia…</Loading>}
      {state.status === 'error' && <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>}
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
                    to={`/praticar/memorizar?book=${r.bookIdx}&chapter=${r.chapter}&verse=${r.verse}`}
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
