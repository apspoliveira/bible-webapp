import { Bookmark, BookmarkCheck, Maximize2, Moon, Network, Pencil } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { PracticeButton } from '@/components/study/practice';
import type { BibleBook } from '@/lib/legacy';
import { toggleWithUndo } from '@/lib/memo-undo';
import { formatPassage, type Passage } from '@/lib/passage';

/** The passage as an item of the memorisation list (a single-chapter passage; a longer one stops at the chapter's end). */
export function memoItemOf(books: BibleBook[], p: Passage, origin: { source: string; context: string } = { source: 'biblia', context: 'Bíblia' }) {
  const last = p.chapterEnd === p.chapter ? p.verseEnd : (books[p.bookIdx]?.chapters[p.chapter - 1] ?? []).length;
  return {
    bookIdx: p.bookIdx,
    chapter: p.chapter,
    verseStart: p.verseStart,
    verseEnd: last,
    reference: formatPassage({ ...p, chapterEnd: p.chapter, verseEnd: last }, books),
    ...origin,
  };
}

function useMemoSaved(key: string): boolean {
  const [saved, setSaved] = useState(() => !!window.BibleMemoList?.has(key));
  useEffect(() => {
    const update = () => setSaved(!!window.BibleMemoList?.has(key));
    update();
    window.addEventListener('memolistchange', update);
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener('memolistchange', update);
      window.removeEventListener('storage', update);
    };
  }, [key]);
  return saved;
}

/** «Memorizar» / «Na lista de memorização» for one passage. */
export function MemoButton({ books, passage, origin }: { books: BibleBook[]; passage: Passage; /** Where the verse was found (kept with the item of the list). */ origin?: { source: string; context: string } }) {
  const item = memoItemOf(books, passage, origin);
  const key = window.BibleMemoList?.makeKey(item.bookIdx, item.chapter, item.verseStart, item.verseEnd) ?? '';
  const saved = useMemoSaved(key);
  return (
    <Button variant={saved ? 'success' : 'secondary'} size="sm" aria-pressed={saved} onClick={() => toggleWithUndo(item, item.reference, () => undefined)}>
      {saved ? <BookmarkCheck aria-hidden /> : <Bookmark aria-hidden />} {saved ? 'Na lista de memorização' : 'Memorizar'}
    </Button>
  );
}

/** What can be done with a passage at a glance: all sources, memorise, train, practise, open as a page. */
export function QuickTools({ books, passage: p, pageLink = true, origin }: { books: BibleBook[]; passage: Passage; pageLink?: boolean; origin?: { source: string; context: string } }) {
  const at = `book=${p.bookIdx}&chapter=${p.chapter}&verse=${p.verseStart}`;
  return (
    <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Ferramentas da passagem">
      <MemoButton books={books} passage={p} origin={origin} />
      <Button asChild size="sm" variant="soft">
        <Link to={`/praticar/memorizar?${at}`}>
          <Pencil aria-hidden /> Treinar
        </Link>
      </Button>
      <Button asChild size="sm" variant="soft">
        <Link to={`/praticar/meditar?ref=${p.bookIdx}.${p.chapter}.${p.verseStart}`} title="Escrever o versículo em várias voltas, com ênfase, paráfrase e oração">
          <Moon aria-hidden /> Meditar
        </Link>
      </Button>
      <PracticeButton passages={[p]} className="" />
      <Button asChild size="sm" variant="ghost">
        <Link to={`/estudar/referencias?${at}&toChapter=${p.chapterEnd}&toVerse=${p.verseEnd}&sources=all`}>
          <Network aria-hidden /> Todas as fontes
        </Link>
      </Button>
      {pageLink && (
        <Button asChild size="sm" variant="ghost">
          <Link to={`/estudar/passagem?${at}${p.verseEnd > p.verseStart && p.chapterEnd === p.chapter ? `&toVerse=${p.verseEnd}` : ''}`}>
            <Maximize2 aria-hidden /> Abrir página
          </Link>
        </Button>
      )}
    </div>
  );
}
