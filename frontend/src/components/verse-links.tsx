import { BookMarked, BookOpen } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';

/**
 * «Estudar» and «Temas» for one verse, beside the «Praticar» and «Memorizar» each list already has,
 * so that every verse offers the same four things. `chapter` and `verse` count from 1.
 */
export function VerseLinks({ book, chapter, verse, themes = true }: { book: number; chapter: number; verse: number; themes?: boolean }) {
  const query = `book=${book}&chapter=${chapter}&verse=${verse}`;
  return (
    <>
      <Button size="sm" variant="secondary" asChild>
        <Link to={`/estudar/biblia?${query}`}>
          <BookOpen aria-hidden /> Estudar
        </Link>
      </Button>
      {themes && (
        <Button size="sm" variant="secondary" asChild>
          <Link to={`/temas/cadeia-thompson?${query}`}>
            <BookMarked aria-hidden /> Temas
          </Link>
        </Button>
      )}
    </>
  );
}
