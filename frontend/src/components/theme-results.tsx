import { VerseLinks } from '@/components/verse-links';
import { BookmarkCheck, BookmarkPlus, Download, Pencil } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Cluster, ResultCard, ResultList, ResultsHeader, useDensity } from '@/components/page';
import { Button } from '@/components/ui/button';
import type { BibleBook } from '@/lib/legacy';
import { saveManyWithUndo, toggleWithUndo } from '@/lib/memo-undo';
import { routeForLegacyHref } from '@/lib/routes';
import type { ThemeRef } from '@/lib/theme-sources';
import { downloadText, formatNumber } from '@/lib/utils';

const SHOWN = 300;

interface Hit {
  bookIdx: number;
  chapter: number;
  verse: number;
  themes: string[];
}

export interface Pick {
  label: string;
  refs: ThemeRef[];
}

/** The verses of the chosen themes, from any number of collections, with practise and memorise actions. */
export function ThemeResults({ books, picks, sectionRef }: { books: BibleBook[]; picks: Pick[]; sectionRef: React.RefObject<HTMLElement | null> }) {
  const [density] = useDensity();
  const [limit, setLimit] = useState(SHOWN);
  const [tick, setTick] = useState(0);
  const memo = window.BibleMemoList!;

  const hits = useMemo(() => {
    const map = new Map<string, Hit>();
    for (const { refs, label } of picks) {
      for (const r of refs) {
        const max = books[r.bookIdx]?.chapters[r.chapter - 1]?.length ?? 0;
        for (let v = r.verseStart; v <= Math.min(r.verseEnd, max); v++) {
          const key = `${r.bookIdx}.${r.chapter}.${v}`;
          let h = map.get(key);
          if (!h) map.set(key, (h = { bookIdx: r.bookIdx, chapter: r.chapter, verse: v, themes: [] }));
          if (!h.themes.includes(label)) h.themes.push(label);
        }
      }
    }
    return [...map.values()].sort((a, b) => a.bookIdx - b.bookIdx || a.chapter - b.chapter || a.verse - b.verse);
  }, [picks, books]);

  const name = (h: Hit) => `${books[h.bookIdx].name} ${h.chapter}:${h.verse}`;
  const memoItem = useCallback(
    (h: Hit) => ({
      bookIdx: h.bookIdx,
      chapter: h.chapter,
      verseStart: h.verse,
      verseEnd: h.verse,
      reference: `${books[h.bookIdx].name} ${h.chapter}:${h.verse}`,
      source: 'temas',
      context: h.themes.slice(0, 2).join('; '),
    }),
    [books],
  );
  void tick;
  const text = (h: Hit) => books[h.bookIdx]?.chapters[h.chapter - 1]?.[h.verse - 1] ?? '';

  const download = () => {
    const lines = ['Versículos por tema', `${formatNumber(hits.length)} versículos`, ''];
    hits.forEach((h, i) => lines.push(`${i + 1}. ${name(h)} (${h.themes.slice(0, 3).join('; ')}${h.themes.length > 3 ? '…' : ''})`, `   ${text(h)}`, ''));
    downloadText('versiculos por tema.txt', '﻿' + lines.join('\r\n'));
  };

  return (
    <section ref={sectionRef} aria-labelledby="tb-results" className="grid min-w-0 scroll-mt-4 gap-4">
      <ResultsHeader id="tb-results" title="Versículos dos temas escolhidos" summary={`${formatNumber(hits.length)} versículos únicos · ${picks.length} ${picks.length === 1 ? 'escolha' : 'escolhas'}`}>
        <Cluster label="Lista de memorização">
          <Button size="sm" variant="soft" disabled={!hits.length} onClick={() => saveManyWithUndo(hits.map(memoItem), () => setTick((n) => n + 1))}>
            <BookmarkPlus aria-hidden /> Guardar todos na lista
          </Button>
          <Button size="sm" asChild>
            <Link to={routeForLegacyHref('index.html?tab=memo') ?? '/'}>Ver lista ({memo.count()})</Link>
          </Button>
        </Cluster>
        <Cluster label="Exportar">
          <Button size="sm" disabled={!hits.length} onClick={download}>
            <Download aria-hidden /> Descarregar .txt
          </Button>
        </Cluster>
      </ResultsHeader>
      <ResultList empty={!hits.length && 'Os temas escolhidos não têm versículos reconhecidos. Experimente outros.'}>
        {hits.slice(0, limit).map((h) => {
          const key = memo.makeKey(h.bookIdx, h.chapter, h.verse, h.verse);
          const saved = memo.has(key);
          const n = name(h);
          return (
            <ResultCard
              key={key}
              title={n}
              meta={density === 'compact' ? h.themes[0] : `${h.themes.slice(0, 3).join(' · ')}${h.themes.length > 3 ? ` · +${h.themes.length - 3}` : ''}`}
              actions={
                <>
                  <VerseLinks book={h.bookIdx} chapter={h.chapter} verse={h.verse} />
                  <Button size="sm" asChild>
                    <Link to={routeForLegacyHref(memo.practiceUrl(h.bookIdx, h.chapter, h.verse)) ?? '/'}>
                      <Pencil aria-hidden /> Praticar
                    </Link>
                  </Button>
                  <Button size="sm" variant={saved ? 'success' : 'soft'} aria-pressed={saved} onClick={() => toggleWithUndo(memoItem(h), n, () => setTick((x) => x + 1))}>
                    {saved ? <BookmarkCheck aria-hidden /> : <BookmarkPlus aria-hidden />} {saved ? 'Guardado' : 'Memorizar'}
                  </Button>
                </>
              }
            >
              <p className="mt-1.5 text-base leading-relaxed">{text(h) || 'Texto indisponível nesta tradução.'}</p>
            </ResultCard>
          );
        })}
      </ResultList>
      {hits.length > limit && (
        <div className="text-center">
          <Button onClick={() => setLimit(limit + SHOWN)}>Mostrar mais ({formatNumber(hits.length - limit)})</Button>
        </div>
      )}
    </section>
  );
}
