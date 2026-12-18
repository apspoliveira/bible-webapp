import { BookOpen, Bookmark } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/field';
import { Loading } from '@/components/page';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { formatPassage, isOldTestament, loadPericopes, pericopeRange, pericopesFor, verseText, versesOf, type Passage, type Pericope } from '@/lib/passage';
import { OriginalTab } from './original-tab';
import { PracticeButton } from './practice';
import { StudyLink } from './ref-text';

const PAGE = 40; // verses drawn at once before «Mostrar mais»

const VERSIONS = [
  { id: 'ms', label: 'Matos Soares (1956)', short: 'MS', global: 'BIBLE_PT_MS' as const },
  { id: 'kjv', label: 'King James (inglês)', short: 'KJV', global: 'BIBLE_KJV' as const },
];

function Context({ books, p, from, to, chapter }: { books: BibleBook[]; p: Passage; from: number; to: number; chapter: number }) {
  const lines = [];
  for (let v = from; v <= to; v++) {
    const text = verseText(books, p.bookIdx, chapter, v);
    if (text) lines.push(<p key={v} className="my-0.5"><sup className="mr-1 text-muted">{v}</sup>{text}</p>);
  }
  return <div className="rounded-lg bg-surface-2 px-3 py-2 text-sm text-muted">{lines}</div>;
}

/** The «Texto» tab: the passage in Portuguese, other versions beside it, the sections, the verses around it. */
export function TextTab({ books, passage: p }: { books: BibleBook[]; passage: Passage }) {
  const [on, setOn] = useState<Record<string, boolean>>({ ms: true, kjv: true });
  const [shown, setShown] = useState(PAGE);
  const [wholeChapter, setWholeChapter] = useState(false);
  const [originalOpen, setOriginalOpen] = useState(false);
  const [sections, setSections] = useState<Pericope[]>([]);
  const [ready, setReady] = useState(() => VERSIONS.every((v) => window[v.global]));

  useEffect(() => {
    let alive = true;
    loadPericopes().then((list) => alive && setSections(pericopesFor(list, p)));
    if (!ready) {
      loadGroups(['bibleMs', 'kjv']).then(() => alive && setReady(true), () => alive && setReady(true));
    }
    return () => {
      alive = false;
    };
  }, [p, ready]);

  const verses = useMemo(() => versesOf(books, p), [books, p]);
  const multi = p.chapterEnd !== p.chapter;
  const chapterLen = (books[p.bookIdx]?.chapters[p.chapterEnd - 1] ?? []).length;
  const before = Math.max(1, p.verseStart - 3);
  const after = Math.min(chapterLen, p.verseEnd + 3);
  const chapterVerses = books[p.bookIdx]?.chapters[p.chapter - 1] ?? [];

  return (
    <div className="grid gap-3">
      {sections.length > 0 && (
        <ul className="grid gap-1 text-sm">
          {sections.map((x) => {
            const range = pericopeRange(x);
            return (
              <li key={x.start} className="flex flex-wrap items-center gap-1.5">
                <Bookmark aria-hidden className="size-4 text-accent" />
                <span className="font-medium">{x.title}</span>
                <StudyLink className="text-primary underline" to={`${range.bookIdx}.${range.chapter}.${range.verseStart}.${range.chapterEnd === range.chapter ? range.verseEnd : range.verseStart}`}>
                  ({formatPassage(range, books)})
                </StudyLink>
              </li>
            );
          })}
        </ul>
      )}

      <fieldset className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <legend className="sr-only">Versões a comparar</legend>
        {VERSIONS.map((v) => (
          <label key={v.id} className="flex min-h-9 items-center gap-2">
            <Checkbox checked={on[v.id]} onChange={(e) => setOn((prev) => ({ ...prev, [v.id]: e.target.checked }))} />
            {v.label}
          </label>
        ))}
      </fieldset>
      {!ready && <Loading>A carregar Matos Soares e King James…</Loading>}

      <div className="grid gap-2">
        {before < p.verseStart && (
          <>
            <p className="text-sm font-medium text-muted">Contexto anterior</p>
            <Context books={books} p={p} from={before} to={p.verseStart - 1} chapter={p.chapter} />
          </>
        )}
        {verses.slice(0, shown).map((item) => (
          <article key={`${item.chapter}:${item.verse}`} className="rounded-xl border border-border bg-surface px-3 py-2">
            <p className="reading-text font-serif">
              <sup className="mr-1 text-muted">{multi ? `${item.chapter}:` : ''}{item.verse}</sup>
              {verseText(books, item.bookIdx, item.chapter, item.verse)}
            </p>
            {VERSIONS.map((v) => {
              const text = on[v.id] ? verseText(window[v.global], item.bookIdx, item.chapter, item.verse) : '';
              return text ? (
                <p key={v.id} className="mt-1 border-t border-border pt-1 text-sm text-muted">
                  <span className="mr-1.5 rounded bg-surface-2 px-1.5 text-sm font-semibold">{v.short}</span>
                  {text}
                </p>
              ) : null;
            })}
          </article>
        ))}
        {shown < verses.length && (
          <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => setShown((n) => n + PAGE)}>
            Mostrar mais {Math.min(PAGE, verses.length - shown)} de {verses.length - shown}
          </Button>
        )}
        {after > p.verseEnd && (
          <>
            <p className="text-sm font-medium text-muted">Contexto seguinte</p>
            <Context books={books} p={p} from={p.verseEnd + 1} to={after} chapter={p.chapterEnd} />
          </>
        )}
      </div>

      <details className="rounded-xl border border-border bg-surface px-3 py-2" onToggle={(event) => event.currentTarget.open && setOriginalOpen(true)}>
        <summary className="cursor-pointer text-sm font-semibold">
          {isOldTestament(p) ? 'Palavras do original (hebraico)' : 'Palavras do original (grego)'}
        </summary>
        <div className="mt-2">{originalOpen && <OriginalTab books={books} passage={p} />}</div>
      </details>

      <details className="rounded-xl border border-border bg-surface px-3 py-2">
        <summary className="cursor-pointer text-sm font-semibold">Praticar mais do capítulo</summary>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {sections
          .map((x) => ({ x, range: pericopeRange(x) }))
          .filter(({ range }) => !(range.chapter === p.chapter && range.chapterEnd === p.chapter && range.verseStart <= 1 && range.verseEnd >= chapterVerses.length))
          .reverse()
          .map(({ x, range }) => (
            <PracticeButton key={x.start} passages={[range]} label={`Prática livre só com a perícope ${formatPassage(range, books)}`} className="" />
          ))}
        <PracticeButton passages={[{ bookIdx: p.bookIdx, chapter: p.chapter, verseStart: 1, chapterEnd: p.chapter, verseEnd: chapterVerses.length }]} label={`Prática livre com o capítulo ${p.chapter} inteiro`} className="" />
      </div>
      </details>

      {!wholeChapter ? (
        <Button variant="soft" size="sm" className="justify-self-start" onClick={() => setWholeChapter(true)}>
          <BookOpen aria-hidden /> Ler o capítulo {p.chapter} completo
        </Button>
      ) : (
        <section aria-label={`${books[p.bookIdx].name} ${p.chapter}`} className="rounded-xl bg-surface-2 p-3">
          <h4 className="mb-2 font-serif text-base font-semibold">{books[p.bookIdx].name} {p.chapter}</h4>
          {chapterVerses.map((t, i) => {
            const v = i + 1;
            const inside = p.chapterEnd > p.chapter ? v >= p.verseStart : v >= p.verseStart && v <= p.verseEnd;
            return (
              <p key={v} className={inside ? 'my-0.5 rounded bg-primary-soft px-1 font-medium' : 'my-0.5 px-1'}>
                <sup className="mr-1 text-muted">{v}</sup>
                {t}
              </p>
            );
          })}
        </section>
      )}
    </div>
  );
}
