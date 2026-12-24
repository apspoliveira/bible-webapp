import { Download, MessageSquareQuote } from 'lucide-react';
import { useDeferredValue, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { Loading, Notice, Page, PageHeader, Pagination, Section, Stat, VerseFilters, type BookOption } from '@/components/page';
import { Button } from '@/components/ui/button';
import { loadGroups, type CommentaryRecord } from '@/lib/legacy';
import { useAsync } from '@/lib/use-async';
import { Progress } from '@/components/ui/progress';
import { csvField, downloadText, formatNumber } from '@/lib/utils';
import { Select } from '@/components/ui/field';
import { Rank, Table, usePaged } from './shared';
import { CITATION_GROUPS, CitationRanking } from './citation-ranking';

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
  const [params, setParams] = useSearchParams();
  const state = useAsync(loadCommentaryRanking);
  const sources = CITATION_GROUPS.flatMap((g) => g.sources);
  const source = sources.find((s) => s.id === params.get('fonte'));
  return (
    <Page>
      <PageHeader
        title={source ? `Versículos mais citados · ${source.label}` : 'Versículos mais comentados'}
        description={
          source
            ? 'Os versículos que aparecem em mais obras, vídeos ou temas desta parte da app.'
            : 'Versículos ordenados pelo volume de texto do comentário bíblico adventista. Mede a quantidade de comentário, não a importância do versículo.'
        }
        actions={
          <Button asChild variant="secondary" size="sm">
            <Link to="/estudar/comentario">
              <MessageSquareQuote /> Abrir o comentário
            </Link>
          </Button>
        }
      />
      <label className="flex max-w-md flex-col gap-1 text-sm font-medium">
        Fonte dos versículos
        <Select
          value={source?.id ?? ''}
          onChange={(e) => setParams(e.target.value ? { fonte: e.target.value } : {}, { replace: true })}
        >
          <option value="">Comentário bíblico (texto)</option>
          {CITATION_GROUPS.map((g) => (
            <optgroup key={g.label} label={g.label}>
              {g.sources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </optgroup>
          ))}
        </Select>
      </label>
      {source ? (
        <CitationRanking key={source.id} source={source} />
      ) : (
        <>
          {state.status === 'loading' && <Loading>A carregar o índice de comentários…</Loading>}
          {state.status === 'error' && <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>}
          {state.status === 'ready' && <CommentaryRanking {...state.data} />}
        </>
      )}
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
                    to={`/estudar/comentario?book=${encodeURIComponent(r.bookId)}&chapter=${r.chapter}&verse=${r.verse}`}
                    className="font-serif font-semibold text-primary underline-offset-4 hover:underline"
                    title="Ler o comentário deste versículo"
                  >
                    {r.reference}
                  </Link>
                </td>
                <td>
                  <div className="flex items-center gap-3">
                    <Progress decorative tone="primary" size="sm" value={(r.words / maxWords) * 100} className="flex-1" />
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
