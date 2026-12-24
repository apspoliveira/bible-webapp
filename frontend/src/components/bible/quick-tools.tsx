import { BookMarked, Bookmark, BookmarkCheck, Ellipsis, Highlighter, Maximize2, MessageSquareQuote, Moon, Network, Pencil, X } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Button } from '@/components/ui/button';
import { AddToStudy } from '@/components/study/add-to-study';
import { InlineMeditate } from '@/components/study/inline-meditate';
import { InlineTrain } from '@/components/study/inline-train';
import { PracticeButton } from '@/components/study/practice';
import { loadGroups, type BibleBook } from '@/lib/legacy';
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

/** The commentary's name for each book (by book index), loaded the first time it is needed. */
export function useCommentaryIds(): string[] | null {
  const [ids, setIds] = useState<string[] | null>(() => window.COMMENTARY_BOOK_IDS ?? null);
  useEffect(() => {
    if (ids) return;
    let alive = true;
    loadGroups(['commentaryBooks']).then(
      () => alive && setIds(window.COMMENTARY_BOOK_IDS as string[]),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [ids]);
  return ids;
}

/** «Com este versículo»: every tool that applies to a passage, in sight wherever one is being read. */
export function QuickTools({ books, passage: p, pageLink = true, commentaryLink = true, origin }: { books: BibleBook[]; passage: Passage; pageLink?: boolean; /** Off on the commentary page itself. */ commentaryLink?: boolean; origin?: { source: string; context: string } }) {
  const at = `book=${p.bookIdx}&chapter=${p.chapter}&verse=${p.verseStart}`;
  const onMeditatePage = useLocation().pathname.endsWith('/praticar/meditar');
  const key = `${p.bookIdx}.${p.chapter}.${p.verseStart}`;
  // a tool belongs to one verse: another verse closes it
  const [chosen, setChosen] = usePageState<{ key: string; tool: 'train' | 'meditate' | null }>('panel-tool', { key, tool: null }, true);
  const tool = chosen.key === key ? chosen.tool : null;
  const setTool = (next: 'train' | 'meditate' | null) => setChosen({ key, tool: next });
  const toggle = (next: 'train' | 'meditate') => setTool(tool === next ? null : next);
  const commentaryId = useCommentaryIds()?.[p.bookIdx];
  const several = p.chapterEnd !== p.chapter || p.verseEnd !== p.verseStart;
  const title = several ? 'Com esta passagem' : 'Com este versículo';
  return (
    <>
    <div className="mb-3" role="group" aria-label={title}>
      <p className="eyebrow mb-1.5" aria-hidden>{title}</p>
      <div className="flex flex-wrap items-start gap-1.5">
        <MemoButton books={books} passage={p} origin={origin} short />
        <PracticeButton passages={[p]} className="" short />
        <AddToStudy item={{ kind: 'verse', title: formatPassage(p, books), passage: p }} />
        {!onMeditatePage && (
          <Button size="sm" variant={tool === 'meditate' ? 'soft' : 'secondary'} aria-pressed={tool === 'meditate'} onClick={() => toggle('meditate')}>
            <Moon aria-hidden /> Meditar
          </Button>
        )}
        <Button size="sm" variant="secondary" asChild>
          <Link to={`/estudar/referencias?${at}&toChapter=${p.chapterEnd}&toVerse=${p.verseEnd}&sources=all`}>
            <Network aria-hidden /> Referências
          </Link>
        </Button>
        {commentaryLink && commentaryId && (
          <Button size="sm" variant="secondary" asChild>
            <Link to={`/estudar/comentario?book=${commentaryId}&chapter=${p.chapter}&verse=${p.verseStart}`}>
              <MessageSquareQuote aria-hidden /> Comentário
            </Link>
          </Button>
        )}
        <Button size="sm" variant="secondary" asChild>
          <Link to={`/estudar/marcar?${at}`}>
            <Highlighter aria-hidden /> Marcar
          </Link>
        </Button>
        <Button size="sm" variant="secondary" asChild>
          <Link to={`/temas/cadeia-thompson?${at}`}>
            <BookMarked aria-hidden /> Temas
          </Link>
        </Button>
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
