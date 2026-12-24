import { Loading, Notice } from '@/components/page';
import { loadMeditateData, MeditateFlow } from '@/components/practice/meditate-flow';
import type { BibleBook } from '@/lib/legacy';
import type { Passage } from '@/lib/passage';
import { useAsync } from '@/lib/use-async';

/** «Meditar» inside the study panel: the exercises of /praticar/meditar for the first verse of the passage. */
export function InlineMeditate({ books, passage: p }: { books: BibleBook[]; passage: Passage }) {
  const state = useAsync(loadMeditateData);
  const text = books[p.bookIdx]?.chapters[p.chapter - 1]?.[p.verseStart - 1] ?? '';
  if (state.status === 'loading') return <Loading>A preparar…</Loading>;
  if (state.status === 'error') return <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>;
  if (!text) return null;
  return (
    <div className="mb-3">
      <MeditateFlow key={`${p.bookIdx}.${p.chapter}.${p.verseStart}`} lang="pt" at={{ bookIdx: p.bookIdx, chapterIdx: p.chapter - 1, verseIdx: p.verseStart - 1 }} text={text} />
    </div>
  );
}
