import { ArrowLeft, ChevronDown, ChevronUp, X } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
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
}: {
  books: BibleBook[];
  stack: Passage[];
  onOpen: (p: Passage) => void;
  onBack: () => void;
  onClose: () => void;
  onTurnVerse: (step: 1 | -1) => void;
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
    <aside aria-label="Estudo do texto bíblico" className="fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-border bg-surface shadow-2xl sm:w-[30rem]">
      <header className="flex items-center gap-2 border-b border-border px-3 py-2">
        {stack.length > 1 && (
          <Button variant="ghost" size="icon" aria-label="Voltar ao texto anterior" onClick={onBack}>
            <ArrowLeft />
          </Button>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted">Texto bíblico</p>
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
      <div ref={body} className="min-h-0 flex-1 overflow-y-auto p-3">
        <StudyNavContext.Provider value={open}>
          <QuickTools books={books} passage={p} />
          <PassageStudy key={`${p.bookIdx}.${p.chapter}.${p.verseStart}.${p.chapterEnd}.${p.verseEnd}`} books={books} passage={p} />
        </StudyNavContext.Provider>
      </div>
    </aside>
  );
}
