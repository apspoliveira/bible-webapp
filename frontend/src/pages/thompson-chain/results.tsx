import { BookmarkCheck, BookmarkPlus, ChevronDown, Download, Pencil } from 'lucide-react';
import { useCallback, useMemo, useState, type Ref } from 'react';
import { Link } from 'react-router';
import { Cluster, ResultCard, ResultList, ResultsHeader, useDensity } from '@/components/page';
import { Button } from '@/components/ui/button';
import { VerseLinks } from '@/components/verse-links';
import type { BibleBook } from '@/lib/legacy';
import { saveManyWithUndo, toggleWithUndo } from '@/lib/memo-undo';
import { buildDownload, referenceName, trTopic, verseText, type ChainNode } from '@/lib/thompson-chain';
import { downloadText, formatNumber, safeFileName } from '@/lib/utils';
import { legacyLink, type Run } from './shared';
import { ThemePanel } from './theme-panel';

/** The result of one exploration. Remounted (key) for each new run, so the theme filter starts fresh. */
export function Results({ books, run, sectionRef, refresh }: { books: BibleBook[]; run: Run; sectionRef: Ref<HTMLElement>; refresh: () => void }) {
  const [off, setOff] = useState<Set<string>>(() => new Set());
  const [themeQuery, setThemeQuery] = useState('');
  const [density] = useDensity();
  const shown = useMemo(() => run.result.verses.filter((v) => !off.has(v.topic)), [run, off]);

  const summary = [
        run.startRef,
        `${formatNumber(shown.length)} versículos únicos na cadeia`,
        `profundidade máxima: ${run.depth}`,
        run.testament === 'old' ? 'Antigo Testamento' : run.testament === 'new' ? 'Novo Testamento' : 'Antigo e Novo Testamento',
        `${run.bookCount} livros incluídos`,
        { level: 'nível da cadeia', topic: 'tópico Thompson', topics: 'número de tópicos associados', canonical: 'ordem bíblica' }[run.priority],
        ...(run.result.truncated ? [`resultados limitados a ${run.limit}`] : []),
        ...(off.size ? [`${shown.length} de ${run.result.verses.length} versículos (temas escolhidos)`] : []),
      ].join(' · ');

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

  const saveAll = () => saveManyWithUndo(shown.map(memoItem), () => refresh());

  const download = () => {
    const text = buildDownload(books, run.startRef, { ...run.result, verses: shown }, summary, run.limit);
    const file = safeFileName(run.startRef);
    downloadText(`${file} - cadeia thompson.txt`, '﻿' + text.replace(/\r\n/g, '\r\n'));
  };

  return (
      <section ref={sectionRef} aria-labelledby="tc-results" className="grid scroll-mt-4 gap-4">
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
            const inMemo = memo.has(key);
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
                      variant={inMemo ? 'success' : 'soft'}
                      aria-pressed={inMemo}
                      onClick={() => toggleWithUndo(memoItem(item), name, () => refresh())}
                    >
                      {inMemo ? <BookmarkCheck aria-hidden /> : <BookmarkPlus aria-hidden />} {inMemo ? 'Guardado' : 'Memorizar'}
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
  );
}

export function ResultsHint() {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-dashed border-border px-4 py-3 text-sm text-muted">
        <ChevronDown className="size-4 -rotate-90" aria-hidden />
        <span>
          <strong className="font-medium text-foreground">Escolher temas da cadeia</strong> — carregue em «Explorar cadeia» e este painel abre aqui, com uma caixa por tema.
        </span>
    </div>
  );
}
