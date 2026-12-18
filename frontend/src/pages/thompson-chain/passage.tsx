import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Checkbox, Field, Select } from '@/components/ui/field';
import type { BibleBook } from '@/lib/legacy';
import { cn } from '@/lib/utils';

/** Start passage (book, chapter, verse range) with the dependent resets between the selects. */
export function usePassage(books: BibleBook[]) {
  const [params] = useSearchParams();
  const [book, setBook] = useState(() => Math.min(Math.max(Number(params.get('book')) || 0, 0), books.length - 1));
  const [chapter, setChapter] = useState(Math.max((Number(params.get('chapter')) || 1) - 1, 0));
  const [verse, setVerse] = useState(Math.max((Number(params.get('verse')) || 1) - 1, 0));
  const [endChapter, setEndChapter] = useState(chapter);
  const [endVerse, setEndVerse] = useState(verse);
  const [whole, setWhole] = useState(false);
  const chapters = books[book].chapters;
  const verses = chapters[chapter] ?? [];
  const endChapters = chapters.map((_, i) => i).filter((i) => i >= chapter);
  const endVerses = (chapters[endChapter] ?? []).map((_, i) => i).filter((i) => endChapter > chapter || i >= verse);

  const changeBook = (value: number) => {
    setBook(value);
    setChapter(0);
    setVerse(0);
    setEndChapter(0);
    setEndVerse(0);
  };
  const changeChapter = (value: number) => {
    setChapter(value);
    setVerse(0);
    setEndChapter(value);
    setEndVerse(0);
  };
  const changeVerse = (value: number) => {
    setVerse(value);
    if (endChapter === chapter && endVerse < value) setEndVerse(value);
  };
  const changeEndChapter = (value: number) => {
    setEndChapter(value);
    setEndVerse(value > chapter ? chapters[value].length - 1 : verse);
  };

  return { book, chapter, verse, endChapter, endVerse, whole, setEndVerse, setWhole, chapters, verses, endChapters, endVerses, changeBook, changeChapter, changeVerse, changeEndChapter };
}

export type Passage = ReturnType<typeof usePassage>;

export function PassageSelects({ books, p, hidden }: { books: BibleBook[]; p: Passage; hidden: boolean }) {
  const { book, chapter, verse, endChapter, endVerse, whole, setEndVerse, setWhole, chapters, verses, endChapters, endVerses, changeBook, changeChapter, changeVerse, changeEndChapter } = p;
  return (
    <div className={cn('grid gap-3 sm:grid-cols-4', hidden && 'hidden')}>
      <Field label="Livro" htmlFor="tc-book" className="sm:col-span-2">
        <Select id="tc-book" value={book} onChange={(e) => changeBook(Number(e.target.value))}>
          {books.map((b, i) => (
            <option key={b.name} value={i}>
              {b.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Capítulo" htmlFor="tc-chapter">
        <Select id="tc-chapter" value={chapter} onChange={(e) => changeChapter(Number(e.target.value))}>
          {chapters.map((_, i) => (
            <option key={i} value={i}>
              {i + 1}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Versículo" htmlFor="tc-verse">
        <Select id="tc-verse" value={verse} disabled={whole} onChange={(e) => changeVerse(Number(e.target.value))}>
          {verses.map((_, i) => (
            <option key={i} value={i}>
              {i + 1}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Até ao capítulo" htmlFor="tc-end-chapter">
        <Select id="tc-end-chapter" value={endChapter} disabled={whole} onChange={(e) => changeEndChapter(Number(e.target.value))}>
          {endChapters.map((i) => (
            <option key={i} value={i}>
              {i + 1}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Até ao versículo" htmlFor="tc-end-verse">
        <Select id="tc-end-verse" value={endVerse} disabled={whole} onChange={(e) => setEndVerse(Number(e.target.value))}>
          {endVerses.map((i) => (
            <option key={i} value={i}>
              {i + 1}
            </option>
          ))}
        </Select>
      </Field>
      <label className="flex items-center gap-2 text-sm sm:col-span-2 sm:pt-6">
        <Checkbox checked={whole} onChange={(e) => setWhole(e.target.checked)} className="size-4 accent-[var(--primary)]" />
        Explorar o capítulo inteiro
      </label>
    </div>
  );
}
