import { Select } from '@/components/ui/field';
import { useDeferredValue, useMemo } from 'react';
import { Loading, Notice, Pagination, Section, Stat, VerseFilters, type BookOption } from '@/components/page';
import { StudyLink } from '@/components/study/ref-text';
import { Progress } from '@/components/ui/progress';
import { loadGroups } from '@/lib/legacy';
import { usePageState } from '@/lib/page-state';
import { useAsync } from '@/lib/use-async';
import { formatNumber } from '@/lib/utils';
import { Rank, Table, usePaged } from './shared';

export type CitationSource = { id: string; label: string; unit: string };

/** Where verses appear in the app; `unit` says what «items» counts for that source. */
export const CITATION_GROUPS: { label: string; sources: CitationSource[] }[] = [
  {
    label: 'Biblioteca',
    sources: [
      { id: 'study', label: 'Livros de estudo', unit: 'livros' },
      { id: 'prophecy', label: 'Espírito de Profecia', unit: 'livros' },
      { id: 'magazine', label: 'Revistas', unit: 'números' },
      { id: 'dissertation', label: 'Dissertações', unit: 'dissertações' },
      { id: 'sabbath', label: 'Escola Sabatina', unit: 'livros de lições' },
      { id: 'literature', label: 'Literatura cristã', unit: 'obras' },
      { id: 'poetry', label: 'Poesia', unit: 'livros' },
      { id: 'music', label: 'Letras de músicas', unit: 'livros' },
    ],
  },
  {
    label: 'Ver e ouvir',
    sources: [
      { id: 'video', label: 'Vídeos', unit: 'vídeos' },
      { id: 'audio', label: 'Áudios', unit: 'áudios' },
      { id: 'social', label: 'Redes sociais', unit: 'publicações' },
    ],
  },
  {
    label: 'Temas e dicionários',
    sources: [
      { id: 'commentary', label: 'Comentário bíblico (versículos citados)', unit: 'comentários' },
      { id: 'theology', label: 'Biblioteca teológica', unit: 'obras' },
      { id: 'nave', label: 'Nave (temas)', unit: 'temas' },
      { id: 'torrey', label: 'Torrey (temas)', unit: 'temas' },
      { id: 'tcr', label: 'Thompson (temas)', unit: 'temas' },
      { id: 'tsk', label: 'Referências cruzadas (TSK)', unit: 'versículos que remetem para ele' },
    ],
  },
];

type Row = { ref: string; items: number; mentions: number; bookIdx: number; chapter: number; verse: number; rank: number; reference: string };

async function loadCitations(source: string, sort: string) {
  await loadGroups(['bible']);
  const response = await fetch(`/verse-ranking?source=${encodeURIComponent(source)}&sort=${sort}`, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`Não foi possível calcular este ranking (HTTP ${response.status}).`);
  const data = (await response.json()) as { total: number; verses: { ref: string; items: number; mentions: number }[] };
  const bible = window.BIBLE_PT!;
  const rows: Row[] = data.verses.map((v, i) => {
    const [b, c, n] = v.ref.split('.').map(Number);
    return { ...v, bookIdx: b, chapter: c, verse: n, rank: i + 1, reference: `${bible[b]?.name ?? '#' + b} ${c}:${n}` };
  });
  const books: BookOption[] = bible.map((b, i) => ({ value: String(i), label: b.name, chapters: b.chapters.length }));
  return { rows, books, total: data.total };
}

export function CitationRanking({ source }: { source: CitationSource }) {
  const [sort, setSort] = usePageState<'items' | 'mentions'>('ranking-sort', 'items');
  return (
    <div className="flex flex-col gap-6">
      <label className="flex max-w-md flex-col gap-1 text-sm font-medium">
        Ordenar por
        <Select value={sort} onChange={(e) => setSort(e.target.value as 'items' | 'mentions')}>
          <option value="items">Número de {source.unit} que citam</option>
          <option value="mentions">Número de menções</option>
        </Select>
      </label>
      <Loaded key={sort} source={source} sort={sort} />
    </div>
  );
}

function Loaded({ source, sort }: { source: CitationSource; sort: 'items' | 'mentions' }) {
  const state = useAsync(() => loadCitations(source.id, sort));
  if (state.status === 'loading') return <Loading>A contar os versículos…</Loading>;
  if (state.status === 'error') return <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>;
  return <Ranking source={source} sort={sort} {...state.data} />;
}

function Ranking({ source, sort, rows, books, total }: { source: CitationSource; sort: 'items' | 'mentions'; rows: Row[]; books: BookOption[]; total: number }) {
  const [book, setBook] = usePageState('ranking-book', 'all');
  const [chapter, setChapter] = usePageState('ranking-chapter', 'all');
  const [query, setQuery] = usePageState('ranking-query', '');
  const deferred = useDeferredValue(query).trim().toLowerCase();
  const filtered = useMemo(
    () =>
      rows.filter(
        (r) => (book === 'all' || String(r.bookIdx) === book) && (chapter === 'all' || String(r.chapter) === chapter) && (!deferred || r.reference.toLowerCase().includes(deferred)),
      ),
    [rows, book, chapter, deferred],
  );
  const { page, pageCount, visible, setPage } = usePaged(filtered, `${source.id}|${book}|${chapter}|${deferred}`);
  const max = Math.max(1, ...rows.map((r) => (sort === 'mentions' ? r.mentions : r.items)));
  const bible = window.BIBLE_PT!;
  return (
    <div className="flex flex-col gap-6">
      <Section className="p-6">
        <div className="grid grid-cols-2 gap-6 md:grid-cols-3">
          <Stat value={formatNumber(total)} label="versículos diferentes" emphasis />
          <Stat value={rows[0]?.reference ?? 'Nenhum'} label="o mais citado" />
          <Stat value={formatNumber(sort === 'mentions' ? (rows[0]?.mentions ?? 0) : (rows[0]?.items ?? 0))} label={sort === 'mentions' ? 'menções' : source.unit} />
        </div>
        <p className="mt-6 border-t border-border pt-4 text-sm leading-relaxed text-muted [text-wrap:pretty]">
          {sort === 'mentions' ? 'Ordena pelo número de menções (parágrafos ou momentos em que o versículo é citado); o número de ' + source.unit + ' desempata.' : `Conta quantos(as) ${source.unit} citam cada versículo; o número de menções (parágrafos ou momentos) desempata.`} Mostra os 1500 primeiros.
        </p>
      </Section>
      <VerseFilters books={books} book={book} chapter={chapter} query={query} onBook={setBook} onChapter={setChapter} onQuery={setQuery} queryLabel="Pesquisar referência" queryPlaceholder="João 3:16" />
      <span className="tabular text-sm text-muted">{formatNumber(filtered.length)} versículos</span>
      {filtered.length ? (
        <>
          <Table
            head={
              <>
                <th className="w-16">Posição</th>
                <th>Versículo</th>
                <th className="w-[32%] min-w-40 capitalize">{sort === 'mentions' ? 'Menções' : source.unit.split(' ')[0]}</th>
                <th className="text-right">{sort === 'mentions' ? source.unit.split(' ')[0] : 'Menções'}</th>
              </>
            }
          >
            {visible.map((r) => (
              <tr key={r.ref} className="transition-colors hover:bg-surface-2">
                <td>
                  <Rank value={r.rank} />
                </td>
                <td>
                  <StudyLink to={r.ref} className="font-serif font-semibold text-primary underline-offset-4 hover:underline" title="Estudar este versículo">
                    {r.reference}
                  </StudyLink>
                  <p className="line-clamp-1 max-w-prose text-sm text-muted">{bible[r.bookIdx]?.chapters[r.chapter - 1]?.[r.verse - 1]?.replace(/\{[^}]*\}/g, '')}</p>
                </td>
                <td>
                  <div className="flex items-center gap-3">
                    <Progress decorative tone="primary" size="sm" value={((sort === 'mentions' ? r.mentions : r.items) / max) * 100} className="flex-1" />
                    <span className="tabular w-12 text-right font-semibold">{formatNumber(sort === 'mentions' ? r.mentions : r.items)}</span>
                  </div>
                </td>
                <td className="tabular text-right text-foreground/80">{formatNumber(sort === 'mentions' ? r.items : r.mentions)}</td>
              </tr>
            ))}
          </Table>
          <Pagination page={page} pageCount={pageCount} onChange={setPage} />
        </>
      ) : (
        <Notice>Nenhum versículo corresponde a este filtro.</Notice>
      )}
    </div>
  );
}
