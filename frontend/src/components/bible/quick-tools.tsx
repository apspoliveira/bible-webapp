import { Bookmark, BookmarkCheck, Ellipsis, Maximize2, Moon, Network, Pencil, X } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Button } from '@/components/ui/button';
import { InlineMeditate } from '@/components/study/inline-meditate';
import { InlineTrain } from '@/components/study/inline-train';
import { PracticeButton } from '@/components/study/practice';
import type { BibleBook } from '@/lib/legacy';
import { toggleWithUndo } from '@/lib/memo-undo';
import { usePageState } from '@/lib/page-state';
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
export function MemoButton({ books, passage, origin, short }: { books: BibleBook[]; passage: Passage; /** Where the verse was found (kept with the item of the list). */ origin?: { source: string; context: string }; /** «Na lista», for a narrow row. */ short?: boolean }) {
  const item = memoItemOf(books, passage, origin);
  const key = window.BibleMemoList?.makeKey(item.bookIdx, item.chapter, item.verseStart, item.verseEnd) ?? '';
  const saved = useMemoSaved(key);
  return (
    <Button variant={saved ? 'success' : 'secondary'} size="sm" aria-pressed={saved} onClick={() => toggleWithUndo(item, item.reference, () => undefined)}>
      {saved ? <BookmarkCheck aria-hidden /> : <Bookmark aria-hidden />} {saved ? (short ? 'Na lista' : 'Na lista de memorização') : 'Memorizar'}
    </Button>
  );
}

const ITEM = 'flex min-h-10 cursor-pointer items-center gap-2 rounded-md px-2.5 text-sm outline-none select-none data-[highlighted]:bg-surface-2 [&_svg]:size-4 [&_svg]:text-primary';

/** What can be done with a passage: memorise and practise in sight, the rest (train, meditate, all sources, page) in a menu. */
export function QuickTools({ books, passage: p, pageLink = true, origin }: { books: BibleBook[]; passage: Passage; pageLink?: boolean; origin?: { source: string; context: string } }) {
  const at = `book=${p.bookIdx}&chapter=${p.chapter}&verse=${p.verseStart}`;
  const onMeditatePage = useLocation().pathname.endsWith('/praticar/meditar');
  const key = `${p.bookIdx}.${p.chapter}.${p.verseStart}`;
  // a tool belongs to one verse: another verse closes it
  const [chosen, setChosen] = usePageState<{ key: string; tool: 'train' | 'meditate' | null }>('panel-tool', { key, tool: null }, true);
  const tool = chosen.key === key ? chosen.tool : null;
  const setTool = (next: 'train' | 'meditate' | null) => setChosen({ key, tool: next });
  const toggle = (next: 'train' | 'meditate') => setTool(tool === next ? null : next);
  return (
    <>
    <div className="mb-3 flex flex-wrap items-start gap-1.5" role="group" aria-label="Ferramentas da passagem">
      <MemoButton books={books} passage={p} origin={origin} short />
      <PracticeButton passages={[p]} className="" short />
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <Button size="sm" variant="ghost" className="px-2.5" aria-label="Mais ferramentas" title="Mais ferramentas">
            <Ellipsis aria-hidden />
          </Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="end" sideOffset={4} className="z-[100] min-w-52 rounded-lg border border-border bg-surface p-1 text-foreground shadow-lg">
            <DropdownMenu.Item className={ITEM} onSelect={() => toggle('train')}>
              <Pencil aria-hidden /> {tool === 'train' ? 'Fechar treino' : 'Treinar'}
            </DropdownMenu.Item>
            {!onMeditatePage && (
              <DropdownMenu.Item className={ITEM} onSelect={() => toggle('meditate')}>
                <Moon aria-hidden /> {tool === 'meditate' ? 'Fechar meditação' : 'Meditar'}
              </DropdownMenu.Item>
            )}
            <DropdownMenu.Item asChild className={ITEM}>
              <Link to={`/estudar/referencias?${at}&toChapter=${p.chapterEnd}&toVerse=${p.verseEnd}&sources=all`}>
                <Network aria-hidden /> Todas as fontes
              </Link>
            </DropdownMenu.Item>
            {pageLink && (
              <DropdownMenu.Item asChild className={ITEM}>
                <Link to={`/estudar/passagem?${at}${p.verseEnd > p.verseStart && p.chapterEnd === p.chapter ? `&toVerse=${p.verseEnd}` : ''}`}>
                  <Maximize2 aria-hidden /> Abrir página
                </Link>
              </DropdownMenu.Item>
            )}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
    {tool && (
      <Button size="sm" variant="ghost" className="mb-1" onClick={() => setTool(null)}>
        <X aria-hidden /> {tool === 'train' ? 'Fechar treino' : 'Fechar meditação'}
      </Button>
    )}
    {tool === 'train' && <InlineTrain books={books} passage={p} />}
    {tool === 'meditate' && <InlineMeditate books={books} passage={p} />}
    </>
  );
}
