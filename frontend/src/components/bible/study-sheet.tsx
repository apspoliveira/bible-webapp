import { ArrowLeft, ChevronDown, ChevronUp, X } from 'lucide-react';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { SidePanel } from '@/components/study/side-panel';
import { Button } from '@/components/ui/button';
import { PassageStudy } from '@/components/study/passage-study';
import { StudyNavContext } from '@/components/study/ref-text';
import type { BibleBook } from '@/lib/legacy';
import { formatPassage, passageFromKey, passageFromRef, type Passage } from '@/lib/passage';
import { QuickTools } from './quick-tools';

/**
 * The side panel of the Bible page: the study of the chosen verses. A reference opened from inside it stacks
 * on top («Voltar» returns); the page keeps reading underneath.
 */
export function StudySheet({
  books,
  stack,
  onOpen,
  onBack,
  onClose,
  onTurnVerse,
  heading = 'Texto bíblico',
  extra,
}: {
  books: BibleBook[];
  stack: Passage[];
  onOpen: (p: Passage) => void;
  onBack: () => void;
  onClose: () => void;
  onTurnVerse: (step: 1 | -1) => void;
  /** Small line over the passage name («Texto bíblico» by default). */
  heading?: string;
  /** Shown under the title: what the study is for (a question, a belief) and the passages that go with it. */
  extra?: ReactNode;
}) {
  const p = stack[stack.length - 1];
  const body = useRef<HTMLDivElement>(null);
  const open = useMemo(
    () => (ref: string) => {
      const next = passageFromKey(ref) ?? passageFromRef(ref);
      if (next && books[next.bookIdx]) onOpen(next);
    },
    [books, onOpen],
  );
  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
  }, [p]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const single = stack.length === 1 && p.verseStart === p.verseEnd && p.chapter === p.chapterEnd;
  const lastVerse = (books[p.bookIdx]?.chapters[p.chapter - 1] ?? []).length;
  return (
    <SidePanel>
      <header className="flex items-center gap-2 border-b border-border px-3 py-2">
        {stack.length > 1 && (
          <Button variant="ghost" size="icon" aria-label="Voltar ao texto anterior" onClick={onBack}>
            <ArrowLeft />
          </Button>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted">{heading}</p>
          <h2 className="truncate font-serif text-xl font-semibold">{formatPassage(p, books)}</h2>
        </div>
        {single && (
          <div className="flex">
            <Button variant="ghost" size="icon" title="Versículo anterior" aria-label="Versículo anterior" disabled={p.verseStart <= 1} onClick={() => onTurnVerse(-1)}>
              <ChevronUp />
            </Button>
            <Button variant="ghost" size="icon" title="Versículo seguinte" aria-label="Versículo seguinte" disabled={p.verseEnd >= lastVerse} onClick={() => onTurnVerse(1)}>
              <ChevronDown />
            </Button>
          </div>
        )}
        <Button variant="ghost" size="icon" aria-label="Fechar" onClick={onClose}>
          <X />
        </Button>
      </header>
      <div ref={body} data-keep-scroll="sheet" className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
        {extra}
        <StudyNavContext.Provider value={open}>
          <QuickTools books={books} passage={p} />
          <PassageStudy key={`${p.bookIdx}.${p.chapter}.${p.verseStart}.${p.chapterEnd}.${p.verseEnd}`} books={books} passage={p} rememberTabs={stack.length === 1 ? 'sheet' : `sheet:${stack.length}`} />
        </StudyNavContext.Provider>
      </div>
    </SidePanel>
  );
}
