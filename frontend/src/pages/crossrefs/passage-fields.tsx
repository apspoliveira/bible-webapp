import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox, Chip, Field, Input, Select } from '@/components/ui/field';
import { utils } from '@/lib/crossrefs';
import type { BibleBook } from '@/lib/legacy';
import { describe, type Passage } from './shared';

/** Start passage(s): the selects, the quick-reference box and the list of added ranges. */
export function usePassageForm(books: BibleBook[]) {
  const [params] = useSearchParams();
  const [book, setBook] = useState(() => Math.min(Math.max(Number(params.get('book')) || 0, 0), books.length - 1));
  const [chapter, setChapter] = useState(Math.max((Number(params.get('chapter')) || 1) - 1, 0));
  const [verse, setVerse] = useState(Math.max((Number(params.get('verse')) || 1) - 1, 0));
  const [endChapter, setEndChapter] = useState(chapter);
  const [endVerse, setEndVerse] = useState(verse);
  const [whole, setWhole] = useState(false);
  const [ranges, setRanges] = useState<Passage[]>([]);
  const [quick, setQuick] = useState('');
  const chapters = books[book].chapters;
  const endVerses = (chapters[endChapter] ?? []).map((_, i) => i).filter((i) => endChapter > chapter || i >= verse);

  const current = (): Passage => ({
    bookIdx: book,
    chapter: chapter + 1,
    verse: whole ? 1 : verse + 1,
    endChapter: whole ? chapter + 1 : endChapter + 1,
    endVerse: whole ? chapters[chapter].length : endVerse + 1,
    wholeChapter: whole,
  });
  const applyQuick = () => {
    const parsed = utils().parseMultiplePassages(quick, books) as Passage[] | null;
    if (!parsed) {
      toast.warning('Não percebi a referência. Exemplo: João 3:16-18; Romanos 8:28-30; Salmos 23');
      return;
    }
    setRanges(parsed);
    setQuick('');
  };
  return { book, setBook, chapter, setChapter, verse, setVerse, endChapter, setEndChapter, endVerse, setEndVerse, whole, setWhole, ranges, setRanges, quick, setQuick, chapters, endVerses, current, applyQuick };
}

export type PassageForm = ReturnType<typeof usePassageForm>;

export function PassageFields({ books, form }: { books: BibleBook[]; form: PassageForm }) {
  const { book, setBook, chapter, setChapter, verse, setVerse, endChapter, setEndChapter, endVerse, setEndVerse, whole, setWhole, ranges, setRanges, quick, setQuick, chapters, endVerses, current, applyQuick } = form;
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-1 font-serif text-lg font-semibold">1. Passagem inicial</legend>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Referência rápida ou vários intervalos" htmlFor="x-quick" className="min-w-64 flex-1">
          <Input id="x-quick"  value={quick} onChange={(e) => setQuick(e.target.value)} placeholder="Ex.: João 3:16-18; Romanos 8:28-30; Gn 1:28-2:3 ou Salmos 23" />
        </Field>
        <Button type="button" onClick={applyQuick} disabled={!quick.trim()}>
          Aplicar
        </Button>
      </div>
      {ranges.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {ranges.map((p, i) => (
            <Chip key={i} onRemove={() => setRanges(ranges.filter((_, j) => j !== i))} removeLabel={`Remover ${describe(books, p)}`}>{describe(books, p)}</Chip>
          ))}
          <Button type="button" size="sm" variant="ghost" onClick={() => setRanges([])}>
            Limpar lista
          </Button>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-5">
        <Field label="Livro" htmlFor="x-book" className="sm:col-span-2">
          <Select
            id="x-book"
            value={book}
            onChange={(e) => {
              setBook(Number(e.target.value));
              setChapter(0);
              setVerse(0);
              setEndChapter(0);
              setEndVerse(0);
            }}
          >
            {books.map((b, i) => (
              <option key={b.name} value={i}>
                {b.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Capítulo inicial" htmlFor="x-chapter">
          <Select
            id="x-chapter"
            value={chapter}
            onChange={(e) => {
              const c = Number(e.target.value);
              setChapter(c);
              setVerse(0);
              setEndChapter(c);
              setEndVerse(0);
            }}
          >
            {chapters.map((_, i) => (
              <option key={i} value={i}>
                {i + 1}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Versículo inicial" htmlFor="x-verse">
          <Select
            id="x-verse"
            value={verse}
            disabled={whole}
            onChange={(e) => {
              const v = Number(e.target.value);
              setVerse(v);
              if (endChapter === chapter && endVerse < v) setEndVerse(v);
            }}
          >
            {chapters[chapter].map((_, i) => (
              <option key={i} value={i}>
                {i + 1}
              </option>
            ))}
          </Select>
        </Field>
        <div />
        <Field label="Capítulo final" htmlFor="x-end-chapter">
          <Select
            id="x-end-chapter"
            value={endChapter}
            disabled={whole}
            onChange={(e) => {
              const c = Number(e.target.value);
              setEndChapter(c);
              setEndVerse(c > chapter ? chapters[c].length - 1 : verse);
            }}
          >
            {chapters.map((_, i) => i).filter((i) => i >= chapter).map((i) => (
              <option key={i} value={i}>
                {i + 1}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Versículo final" htmlFor="x-end-verse">
          <Select id="x-end-verse" value={endVerse} disabled={whole} onChange={(e) => setEndVerse(Number(e.target.value))}>
            {endVerses.map((i) => (
              <option key={i} value={i}>
                {i + 1}
              </option>
            ))}
          </Select>
        </Field>
        <label className="flex items-center gap-2 text-sm sm:col-span-2 sm:pt-6">
          <Checkbox checked={whole} onChange={(e) => setWhole(e.target.checked)} />
          Explorar o capítulo inteiro
        </label>
        <div className="sm:pt-6">
          <Button type="button" size="sm" onClick={() => setRanges([...ranges, current()])}>
            <Plus aria-hidden /> Adicionar à lista
          </Button>
        </div>
      </div>
    </fieldset>
  );
}
