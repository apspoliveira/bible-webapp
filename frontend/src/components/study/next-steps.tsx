// «A seguir»: at the end of a chapter or of a lesson day, what makes sense next, so it need not be remembered.
import { GraduationCap, MessageSquareQuote, Moon, PenLine, ScrollText } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import type { BibleBook } from '@/lib/legacy';
import { formatPassage, type Passage } from '@/lib/passage';
import { writtenIndex } from '@/lib/written';

interface Found {
  quiz: boolean;
  beliefs: { n: number; title: string }[];
}

/** The quiz banks and the beliefs are large: they are only loaded when the end block is shown. */
function useTheology(books: BibleBook[], bookIdx: number | undefined, chapter?: number): Found | null {
  const [found, setFound] = useState<{ key: string; data: Found } | null>(null);
  const key = `${bookIdx}.${chapter ?? ''}`;
  useEffect(() => {
    if (bookIdx === undefined) return;
    let alive = true;
    Promise.all([import('@/lib/theology'), import('@/lib/quiz')]).then(([theology, quiz]) => {
      if (!alive) return;
      const verses = chapter ? books[bookIdx].chapters[chapter - 1].length : 0;
      const beliefs = chapter ? theology.beliefsForPassage({ bookIdx, chapter, verseStart: 1, chapterEnd: chapter, verseEnd: verses }) : [];
      setFound({ key, data: { quiz: quiz.QUESTIONS.some((q) => q.book === books[bookIdx].name), beliefs } });
    }, () => undefined);
    return () => {
      alive = false;
    };
  }, [books, bookIdx, chapter, key]);
  return found?.key === key ? found.data : null;
}

function Step({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Button size="sm" variant="secondary" className="h-auto min-h-11 max-w-full shrink whitespace-normal py-1.5 text-left sm:h-auto sm:min-h-8" asChild>
      <Link to={to}>{children}</Link>
    </Button>
  );
}

export function NextSteps({ books, bookIdx, chapter, commentary, memoryVerse, children }: {
  books: BibleBook[];
  /** The book just read; absent when a day cites nothing. */
  bookIdx?: number;
  /** A chapter just read: its beliefs are listed. */
  chapter?: number;
  /** The commentary's name of the book, for a chapter. */
  commentary?: string;
  /** The lesson's memory verse, to meditate on. */
  memoryVerse?: Passage;
  children?: ReactNode;
}) {
  const found = useTheology(books, bookIdx, chapter);
  const name = bookIdx === undefined ? '' : books[bookIdx].name;
  const query = encodeURIComponent(name);
  return (
    <section aria-label="A seguir" className="mt-6">
      <p className="eyebrow mb-1.5" aria-hidden>A seguir</p>
      <div className="flex flex-wrap items-start gap-1.5">
        {memoryVerse && (
          <Step to={`/praticar/meditar?ref=${memoryVerse.bookIdx}.${memoryVerse.chapter}.${memoryVerse.verseStart}`}>
            <Moon aria-hidden /> Meditar o verso áureo ({formatPassage(memoryVerse, books)})
          </Step>
        )}
        {children}
        {found?.quiz && (
          <Step to={`/teologia/quiz?livro=${query}`}>
            <GraduationCap aria-hidden /> Quiz de {name}
          </Step>
        )}
        {writtenIndex.some((b) => b.name === name) && (
          <Step to={`/teologia/escrever?livro=${query}`}>
            <PenLine aria-hidden /> Escrever e comparar
          </Step>
        )}
        {commentary && (
          <Step to={`/estudar/comentario?book=${commentary}&chapter=${chapter}&verse=1`}>
            <MessageSquareQuote aria-hidden /> Comentário do capítulo
          </Step>
        )}
        {found?.beliefs.map((b) => (
          <Step key={b.n} to={`/teologia/crencas#crenca-${b.n}`}>
            <ScrollText aria-hidden /> Crença {b.n}: {b.title}
          </Step>
        ))}
      </div>
    </section>
  );
}
