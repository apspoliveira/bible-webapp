import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect } from 'react';
import { useSearchParams } from 'react-router';
import { Loading, Notice, Page, PageHeader, Section } from '@/components/page';
import { PassageStudy } from '@/components/study/passage-study';
import { Button } from '@/components/ui/button';
import { Field, Select } from '@/components/ui/field';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { formatPassage, passageFromKey, passageFromRef, passageKey, type Passage } from '@/lib/passage';
import { useAsync } from '@/lib/use-async';
import { stepVerse, type Ref } from '@/lib/verse-step';

const LAST = 'passageStudy.last.v1';

async function load() {
  await loadGroups(['bible']);
  return window.BIBLE_PT as BibleBook[];
}

/** Book, chapter and verse, with the arrows to go verse by verse (also Alt+←/→). */
function VerseBar({ books, passage: p, onPick }: { books: BibleBook[]; passage: Passage; onPick: (ref: Ref) => void }) {
  const before = stepVerse(books, [p.bookIdx, p.chapter, p.verseStart], -1);
  const after = stepVerse(books, [p.bookIdx, p.chapterEnd, p.verseEnd], 1);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      if (e.target instanceof Element && e.target.closest('input, textarea, [contenteditable]')) return;
      e.preventDefault(); // also keeps the browser from going back in history
      const to = e.key === 'ArrowLeft' ? before : after;
      if (to) onPick(to);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const book = books[p.bookIdx];
  return (
    <Section className="grid grid-cols-[auto_1fr_5rem_5rem_auto] items-end gap-2 p-3 max-sm:grid-cols-[auto_1fr_1fr_auto]">
      <Button size="icon" aria-label="Versículo anterior" title="Versículo anterior (Alt+←)" disabled={!before} onClick={() => before && onPick(before)} className="max-sm:order-2">
        <ChevronLeft />
      </Button>
      <Field label="Livro" htmlFor="ps-book" className="max-sm:order-1 max-sm:col-span-4">
        <Select id="ps-book" value={p.bookIdx} onChange={(e) => onPick([+e.target.value, 1, 1])}>
          {books.map((b, i) => <option key={b.name} value={i}>{b.name}</option>)}
        </Select>
      </Field>
      <Field label="Cap." htmlFor="ps-chapter" className="max-sm:order-2">
        <Select id="ps-chapter" value={p.chapter} onChange={(e) => onPick([p.bookIdx, +e.target.value, 1])}>
          {book.chapters.map((c, i) => (c?.length ? <option key={i} value={i + 1}>{i + 1}</option> : null))}
        </Select>
      </Field>
      <Field label="Verso" htmlFor="ps-verse" className="max-sm:order-2">
        <Select id="ps-verse" value={p.verseStart} onChange={(e) => onPick([p.bookIdx, p.chapter, +e.target.value])}>
          {(book.chapters[p.chapter - 1] ?? []).map((_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
        </Select>
      </Field>
      <Button size="icon" aria-label="Versículo seguinte" title="Versículo seguinte (Alt+→)" disabled={!after} onClick={() => after && onPick(after)} className="max-sm:order-2">
        <ChevronRight />
      </Button>
    </Section>
  );
}

/** The passage study, verse by verse (/estudar/estudo?ref=42.3.16 or ?passagem=42.3.16.3.16); without an address, where one stopped. */
export function PassageStudyPage() {
  const [params, setParams] = useSearchParams();
  const state = useAsync(load);
  const books = state.status === 'ready' ? state.data : undefined;
  const asked = passageFromKey(params.get('passagem')) ?? passageFromRef(params.get('ref')) ?? passageFromKey(localStorage.getItem(LAST)) ?? passageFromRef('42.3.16')!;
  const passage = books && books[asked.bookIdx]?.chapters[asked.chapter - 1]?.[asked.verseStart - 1] !== undefined ? asked : passageFromRef('42.3.16')!;
  const key = passageKey(passage);
  useEffect(() => {
    if (books) localStorage.setItem(LAST, key);
  }, [books, key]);
  return (
    <Page>
      <PageHeader title={books ? formatPassage(passage, books) : 'Estudo da passagem'} />
      {state.status === 'loading' && <Loading>A carregar a Bíblia…</Loading>}
      {state.status === 'error' && <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>}
      {books && (
        <>
          <VerseBar books={books} passage={passage} onPick={([b, c, v]) => setParams({ ref: `${b}.${c}.${v}` }, { replace: true })} />
          <PassageStudy key={key} books={books} passage={passage} rememberTabs="study-page" />
        </>
      )}
    </Page>
  );
}
