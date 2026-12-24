import { useEffect, useState } from 'react';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { versesOf, type Passage } from '@/lib/passage';
import { fetchNear } from '@/lib/similar';
import { TOPIC_SOURCES, loadData, summariseTsk, topicsFor } from '@/lib/study-data';
import { beliefsForPassage, quizForPassage, worksForBeliefs, writtenForPassage } from '@/lib/theology';

export type Counts = Record<string, number>;

/** «Temas (12)»; only the name while the number is not known. */
export const counted = (counts: Counts, id: string, label: string) => (id in counts ? `${label} (${counts[id]})` : label);

/** What each tab of Ligações has for the passage, by tab id. Each arrives when its data is read. */
export function useLinkCounts(books: BibleBook[], passage: Passage): Counts {
  const [counts, setCounts] = useState<Counts>({});
  useEffect(() => {
    let alive = true;
    const put = (id: string, n: number) => alive && setCounts((prev) => ({ ...prev, [id]: n }));
    const verses = versesOf(books, passage);
    loadGroups(['tskCode'])
      .then(() => loadData(['tsk']))
      .then((ok) => ok && window.TskLookup && put('tsk', summariseTsk(verses.map((v) => window.TskLookup!.getEntries(v.bookIdx, v.chapter, v.verse))).all.length))
      .catch(() => undefined);
    // Parecidos opens on the first verse, «Global»: the verses an Adventist source cites close to it (the list stops at 100)
    const first = verses[0];
    if (first) {
      const own = `${first.bookIdx}.${first.chapter}.${first.verse}`;
      void fetchNear([first.bookIdx, first.chapter, first.verse]).then(
        (near) => near && put('similar', Math.min(100, Object.entries(near).filter(([key, [sources]]) => sources && key !== own).length)),
      );
    }
    loadData(TOPIC_SOURCES.map((s) => s.group)).then(
      (ok) => ok && put('topics', TOPIC_SOURCES.reduce((n, src) => n + (window[src.lookup] ? topicsFor(window[src.lookup]!, verses).length : 0), 0)),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [books, passage]);
  return counts;
}

/** The same for Teologia. */
export function useTheologyCounts(books: BibleBook[], passage: Passage): Counts {
  const [counts, setCounts] = useState<Counts>({});
  useEffect(() => {
    let alive = true;
    const put = (id: string, n: number) => alive && setCounts((prev) => ({ ...prev, [id]: n }));
    const book = books[passage.bookIdx]?.name ?? '';
    const beliefs = beliefsForPassage(passage);
    put('beliefs', beliefs.length);
    put('works', worksForBeliefs(beliefs).length);
    quizForPassage(passage, book).then((list) => put('quiz', list.length), () => undefined);
    writtenForPassage(passage, book).then((list) => put('written', list.length), () => undefined);
    return () => {
      alive = false;
    };
  }, [books, passage]);
  return counts;
}
