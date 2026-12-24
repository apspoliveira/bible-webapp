import { BookmarkCheck, BookOpen, ChevronLeft, ChevronRight, ClipboardCopy, Grid3x3, Link2, TextSelect } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { QuickTools, useCommentaryIds } from '@/components/bible/quick-tools';
import { NextSteps } from '@/components/study/next-steps';
import { StudySheet } from '@/components/bible/study-sheet';
import { PassageStudy } from '@/components/study/passage-study';
import { StudyNavContext } from '@/components/study/ref-text';
import { usePageState } from '@/lib/page-state';
import '@/components/bible/bible.css';
import { Loading, Notice, Page, PageHeader } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/field';
import { bibleQuery, fromQuery, parseReference, selectionPassage, selectionText, turnChapter, type Selection } from '@/lib/bible-nav';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { formatPassage, loadPericopes, passageFromKey, passageFromRef, pericopeRange, type Passage, type Pericope } from '@/lib/passage';
import { CONTENT_ID, scrollContentToTop } from '@/lib/scroll';
import { useAsync } from '@/lib/use-async';
import { cn } from '@/lib/utils';

const LAST_KEY = 'bibleStudy.last.v1';

async function load() {
  await loadGroups(['bible', 'memoList']);
  return window.BIBLE_PT as BibleBook[];
}

function readLast(): { book?: number; chapter?: number } {
  try {
    return (JSON.parse(localStorage.getItem(LAST_KEY) || '{}') as { book?: number; chapter?: number }) || {};
  } catch {
    return {};
  }
}

/** Verses of the chapter that are on the memorisation list. */
function useMemoVerses(book: number, chapter: number): Set<number> {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const bump = () => setVersion((n) => n + 1);
    window.addEventListener('memolistchange', bump);
    return () => window.removeEventListener('memolistchange', bump);
  }, []);
  return useMemo(() => {
    const set = new Set<number>();
    void version;
    for (const i of (window.BibleMemoList?.getAll() ?? []) as { bookIdx: number; chapter: number; verseStart: number; verseEnd?: number }[]) {
      if (i.bookIdx !== book || i.chapter !== chapter) continue;
      for (let v = i.verseStart; v <= (i.verseEnd || i.verseStart); v++) set.add(v);
    }
    return set;
  }, [book, chapter, version]);
}

/** The chapter bar's thin line: how far down the chapter you are. */
function useReadingProgress(ref: React.RefObject<HTMLElement | null>, deps: unknown[]): number {
  const [done, setDone] = useState(0);
  useEffect(() => {
    const scroller = document.getElementById(CONTENT_ID);
    const update = () => {
      const box = ref.current?.getBoundingClientRect();
      if (!box) return;
      const span = box.height - window.innerHeight * 0.6;
      setDone(span > 0 ? Math.min(1, Math.max(0, (window.innerHeight * 0.2 - box.top) / span)) : 0);
    };
    update();
    scroller?.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      scroller?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- deps are the caller's: the chapter changed
  }, deps);
  return done;
}

function ChapterGrid({ books, book, chapter, onPick, onClose }: { books: BibleBook[]; book: number; chapter: number; onPick: (c: number) => void; onClose: () => void }) {
  const current = useRef<HTMLButtonElement>(null);
  useEffect(() => current.current?.focus({ preventScroll: true }), []);
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape closes the popover from any cell
    <div role="dialog" aria-label={`Capítulos de ${books[book].name}`} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), onClose())} className="absolute left-0 top-full z-30 mt-2 w-[min(92vw,26rem)] rounded-2xl border border-border bg-surface p-3 shadow-xl">
      <p className="mb-2 font-serif text-base font-semibold">{books[book].name}</p>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5">
        {books[book].chapters.map((_, i) => (
          <button
            key={i}
            ref={i + 1 === chapter ? current : undefined}
            type="button"
            aria-label={`${books[book].name} ${i + 1}`}
            aria-current={i + 1 === chapter || undefined}
            onClick={() => onPick(i + 1)}
            className={cn('min-h-11 cursor-pointer rounded-lg border border-border text-sm hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-primary', i + 1 === chapter && 'border-primary bg-primary-soft font-semibold text-primary')}
          >
            {i + 1}
          </button>
        ))}
      </div>
    </div>
  );
}

function Reader({ books }: { books: BibleBook[] }) {
  const [params, setParams] = useSearchParams();
  const { book, chapter, selected } = useMemo(() => fromQuery(books, params, readLast()), [books, params]);
  const verses = books[book].chapters[chapter - 1];
  const textRef = useRef<HTMLDivElement>(null);
  const [choosing, setChoosing] = useState<{ first: number | null } | null>(null);
  const [gridOpen, setGridOpen] = useState(false);
  const [error, setError] = useState('');
  const [typed, setTyped] = useState('');
  const [sections, setSections] = useState<Pericope[]>([]);
  const memo = useMemoVerses(book, chapter);
  const commentaryIds = useCommentaryIds();
  const progress = useReadingProgress(textRef, [book, chapter]);

  // the passages opened from inside the panel, on top of the chosen verses (reset when the chosen verses change)
  const selKey = selected ? `${book}.${chapter}.${selected.from}.${selected.to}` : '';
  const [nest, setNest] = usePageState<{ key: string; list: Passage[] }>('bible-nest', { key: '', list: [] }, true);
  // through the menu the address is bare: the passage that was being studied there comes back, with its panel
  const [lastQuery, setLastQuery] = usePageState('bible-query', '', true);
  const wanted = useRef(params.size ? '' : lastQuery);
  useEffect(() => {
    if (wanted.current && !params.size) {
      setParams(new URLSearchParams(wanted.current), { replace: true });
      return;
    }
    wanted.current = '';
    setLastQuery(params.toString());
  }, [params, setParams, setLastQuery]);
  const stack: Passage[] = selected ? [selectionPassage(book, chapter, selected), ...(nest.key === selKey ? nest.list : [])] : [];

  useEffect(() => {
    try {
      localStorage.setItem(LAST_KEY, JSON.stringify({ book, chapter }));
    } catch {
      /* private mode */
    }
    document.title = `${books[book].name} ${chapter}${selected ? `:${selected.from}${selected.to > selected.from ? `-${selected.to}` : ''}` : ''} — Bíblia`;
  }, [books, book, chapter, selected]);

  useEffect(() => {
    let alive = true;
    loadPericopes().then((list) => {
      if (!alive) return;
      setSections(list.filter((x) => Math.floor(x.start / 1_000_000) - 1 === book && Math.floor(x.start / 1000) % 1000 === chapter));
    });
    return () => {
      alive = false;
    };
  }, [book, chapter]);

  const go = useCallback(
    (b: number, c: number, from = 0, to = 0, push = true) => {
      setChoosing(null);
      setGridOpen(false);
      setParams(new URLSearchParams(bibleQuery(b, c, from ? { from, to: to || from } : null).slice(1)), { replace: !push });
    },
    [setParams],
  );
  const turn = useCallback(
    (step: 1 | -1) => {
      const next = turnChapter(books, book, chapter, step);
      if (!next) return;
      go(next.book, next.chapter);
      scrollContentToTop();
    },
    [books, book, chapter, go],
  );
  const turnVerse = useCallback(
    (step: 1 | -1) => {
      if (!selected) return;
      const to = selected.from + step;
      if (to >= 1 && to <= verses.length) go(book, chapter, to, 0, false);
    },
    [selected, verses.length, go, book, chapter],
  );

  // the keyboard: Alt + arrows turn the chapter; N / P turn the verse in the panel
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      const t = event.target as HTMLElement;
      const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) || t.isContentEditable;
      if (event.altKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        event.preventDefault();
        turn(event.key === 'ArrowLeft' ? -1 : 1);
        return;
      }
      if (typing || event.ctrlKey || event.metaKey || event.altKey || !selected || stack.length > 1) return;
      if (event.key === 'n' || event.key === 'N') turnVerse(1);
      else if (event.key === 'p' || event.key === 'P') turnVerse(-1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [turn, turnVerse, selected, stack.length]);

  useEffect(() => {
    if (!gridOpen) return;
    const away = (event: Event) => !(event.target as HTMLElement).closest('[data-grid]') && setGridOpen(false);
    document.addEventListener('click', away);
    return () => document.removeEventListener('click', away);
  }, [gridOpen]);

  const clickVerse = (v: number, extend: boolean) => {
    if (choosing && choosing.first === null) {
      setChoosing({ first: v });
      return;
    }
    const first = choosing ? choosing.first! : extend && selected ? selected.from : v;
    go(book, chapter, Math.min(first, v), Math.max(first, v));
  };
  const onTextClick = (event: MouseEvent) => {
    const line = (event.target as HTMLElement).closest<HTMLElement>('[data-verse]');
    if (line && !String(window.getSelection() ?? '').trim()) clickVerse(Number(line.dataset.verse), event.shiftKey);
  };
  const onTextKey = (event: KeyboardEvent) => {
    const line = (event.target as HTMLElement).closest<HTMLElement>('[data-verse]');
    if (!line || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      clickVerse(Number(line.dataset.verse), event.shiftKey);
      return;
    }
    const all = [...(textRef.current?.querySelectorAll<HTMLElement>('[data-verse]') ?? [])];
    const at = all.indexOf(line);
    const to = event.key === 'ArrowDown' ? Math.min(all.length - 1, at + 1) : event.key === 'ArrowUp' ? Math.max(0, at - 1) : event.key === 'Home' ? 0 : event.key === 'End' ? all.length - 1 : -1;
    if (to >= 0) {
      event.preventDefault();
      all[to].focus();
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = parseReference(books, typed);
    setError(found ? '' : 'Não encontrei essa passagem. Escreva, por exemplo, «João 3:16» ou «Salmos 23».');
    if (found) go(found.book, found.chapter, found.from, found.to);
  };

  const copy = async (text: string, ok: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(ok);
    } catch {
      toast.error('Não foi possível copiar.');
    }
  };

  const sel: Selection | null = selected;
  const sectionAt = new Map<number, { s: Pericope; i: number }>();
  sections.forEach((s, i) => {
    const range = pericopeRange(s);
    if (verses[range.verseStart - 1] !== undefined) sectionAt.set(range.verseStart, { s, i });
  });
  const lastChapter = book === books.length - 1 && chapter === books[book].chapters.length;
  const nextChapter = turnChapter(books, book, chapter, 1);
  const dropcap = (verses[0]?.length ?? 0) > 100;
  const title = `${books[book].name} ${chapter}`;

  return (
    <>
      <section className="mb-4 rounded-2xl border border-border bg-surface p-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_8rem] md:grid-cols-[1fr_8rem_1.6fr]">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-muted" htmlFor="bs-book">Livro</label>
            <Select id="bs-book" value={book} onChange={(e) => go(Number(e.target.value), 1)}>
              {books.map((b, i) => <option key={b.name} value={i}>{b.name}</option>)}
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-muted" htmlFor="bs-chapter">Capítulo</label>
            <Select id="bs-chapter" value={chapter} onChange={(e) => go(book, Number(e.target.value))}>
              {books[book].chapters.map((_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
            </Select>
          </div>
          <form onSubmit={submit} className="sm:col-span-2 md:col-span-1">
            <label className="mb-1.5 block text-sm font-medium text-muted" htmlFor="bs-ref">Ir para uma passagem</label>
            <div className="flex gap-2">
              <Input id="bs-ref" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="ex.: João 3:16, Salmo 23, Rom 8:28-30" autoComplete="off" />
              <Button type="submit">Abrir</Button>
            </div>
          </form>
        </div>
        {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      </section>

      <article className="rounded-2xl border border-border bg-surface p-4 sm:p-6">
        <div className="sticky top-0 z-20 -mx-4 -mt-4 mb-3 border-b border-border bg-surface/95 px-4 pb-2 pt-3 backdrop-blur sm:-mx-6 sm:-mt-6 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="icon" aria-label="Capítulo anterior" disabled={book === 0 && chapter === 1} onClick={() => turn(-1)}><ChevronLeft /></Button>
            <h2 className="font-serif text-2xl font-semibold">{title}</h2>
            <span data-grid className="relative">
              <Button variant="ghost" size="icon" aria-label="Escolher outro capítulo" aria-expanded={gridOpen} onClick={() => setGridOpen((v) => !v)}><Grid3x3 /></Button>
              {gridOpen && <ChapterGrid books={books} book={book} chapter={chapter} onPick={(c) => go(book, c)} onClose={() => setGridOpen(false)} />}
            </span>
            <Button variant="secondary" size="icon" aria-label="Capítulo seguinte" disabled={lastChapter} onClick={() => turn(1)}><ChevronRight /></Button>
            <div className="ml-auto flex flex-wrap gap-2">
              <Button variant={choosing ? 'primary' : 'soft'} size="sm" aria-pressed={!!choosing} onClick={() => setChoosing(choosing ? null : { first: null })}>
                <TextSelect aria-hidden /> Vários versículos
              </Button>
              <Button variant="soft" size="sm" onClick={() => go(book, chapter, 1, verses.length)}>
                <BookOpen aria-hidden /> Capítulo inteiro
              </Button>
            </div>
          </div>
          <p className="mt-1 text-sm text-muted">{verses.length} versículos · {book < 39 ? 'Antigo' : 'Novo'} Testamento</p>
          {sel && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold">{formatPassage(selectionPassage(book, chapter, sel), books)}</span>
              <Button variant="soft" size="sm" onClick={() => copy(selectionText(books, book, chapter, sel), 'Texto copiado ✓')}><ClipboardCopy aria-hidden /> Copiar texto</Button>
              <Button variant="soft" size="sm" onClick={() => copy(`${location.origin}/app/estudar/biblia${bibleQuery(book, chapter, sel)}`, 'Ligação copiada ✓')}><Link2 aria-hidden /> Copiar ligação</Button>
            </div>
          )}
          <div aria-hidden className="mt-2 h-0.5 overflow-hidden rounded bg-border"><i className="block h-full origin-left bg-primary" style={{ transform: `scaleX(${progress.toFixed(3)})` }} /></div>
        </div>

        {sections.length > 1 && (
          <nav aria-label="Secções do capítulo" className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {sections.map((s, i) => <a key={s.start} href={`#bs-sec-${i}`} className="text-primary underline" onClick={(e) => { e.preventDefault(); document.getElementById(`bs-sec-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>{s.title}</a>)}
          </nav>
        )}
        <p aria-hidden className="mb-3 text-sm text-muted max-sm:hidden"><kbd>↑</kbd> <kbd>↓</kbd> percorrer · <kbd>Enter</kbd> estudar · <kbd>Shift</kbd>+clique intervalo · <kbd>N</kbd> <kbd>P</kbd> versículo seguinte e anterior · <kbd>Alt</kbd>+<kbd>←</kbd><kbd>→</kbd> capítulo</p>
        {choosing && <p role="status" className="mb-3 rounded-lg bg-primary-soft px-3 py-2 text-sm text-primary">{choosing.first === null ? 'Clique no primeiro versículo do conjunto.' : 'Agora clique no último versículo do conjunto.'}</p>}

        {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- the verses inside are the focusable buttons; this only delegates */}
        <div ref={textRef} data-ch={chapter} className="bible-text reading-text" onClick={onTextClick} onKeyDown={onTextKey} onMouseDown={(e) => e.shiftKey && e.preventDefault()}>
          {verses.map((text, i) => {
            const v = i + 1;
            const head = sectionAt.get(v);
            const on = choosing?.first != null ? v === choosing.first : !!sel && v >= sel.from && v <= sel.to;
            return (
              <span key={v}>
                {head && (
                  <span id={`bs-sec-${head.i}`} className="bible-section">
                    <h3>{head.s.title}</h3>
                    <Button variant="ghost" size="sm" aria-label={`Estudar a secção ${head.s.title}`} onClick={() => { const r = pericopeRange(head.s); go(book, chapter, r.verseStart, r.chapterEnd === chapter ? r.verseEnd : verses.length); }}>Estudar a secção ›</Button>
                  </span>
                )}
                <span data-verse={v} tabIndex={0} role="button" className={cn('bible-verse', on && 'is-selected', v === 1 && dropcap && 'bible-dropcap')}>
                  <sup>{v}</sup>
                  {text}
                  {memo.has(v) && <BookmarkCheck aria-label="Na lista de memorização" role="img" className="bible-memo size-4" />}
                </span>{' '}
              </span>
            );
          })}
        </div>

        <NextSteps books={books} bookIdx={book} chapter={chapter} commentary={commentaryIds?.[book]} />

        {nextChapter && (
          <Button variant="soft" className="mt-6 h-auto w-full flex-col py-3" onClick={() => { go(nextChapter.book, nextChapter.chapter); scrollContentToTop(); }}>
            <span className="text-sm text-muted">Fim de {title}</span>
            <span className="font-serif text-lg">Continuar em {books[nextChapter.book].name} {nextChapter.chapter} →</span>
          </Button>
        )}
      </article>

      {stack.length > 0 && (
        <StudySheet
          books={books}
          stack={stack}
          onOpen={(p) => setNest({ key: selKey, list: [...(nest.key === selKey ? nest.list : []), p] })}
          onBack={() => setNest({ key: selKey, list: (nest.key === selKey ? nest.list : []).slice(0, -1) })}
          onClose={() => go(book, chapter, 0, 0, false)}
          onTurnVerse={turnVerse}
        />
      )}
    </>
  );
}

/** Read any chapter of the Bible; a click on a verse (or a set of verses, or the whole chapter) opens its study in a side panel. */
export function BiblePage() {
  const state = useAsync(load);
  return (
    <Page>
      <PageHeader title="Estudar versículo a versículo" description="Leia um capítulo e clique num versículo para ver o original, as referências, o comentário, os vídeos e os livros." />
      {state.status === 'loading' && <Loading>A carregar a Bíblia…</Loading>}
      {state.status === 'error' && <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>}
      {state.status === 'ready' && <Reader books={state.data} />}
    </Page>
  );
}

/** The study of one passage as the page itself (/estudar/passagem?book=&chapter=&verse=&toVerse=). */
export function PassagePage() {
  const [params] = useSearchParams();
  const state = useAsync(load);
  return (
    <Page>
      {state.status === 'loading' && <Loading>A carregar a Bíblia…</Loading>}
      {state.status === 'error' && <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>}
      {state.status === 'ready' && <PassageBody books={state.data} params={params} />}
    </Page>
  );
}

function PassageBody({ books, params }: { books: BibleBook[]; params: URLSearchParams }) {
  const { book, chapter, selected } = fromQuery(books, params, readLast());
  const verses = books[book].chapters[chapter - 1].length;
  const p = selectionPassage(book, chapter, selected ?? { from: 1, to: verses });
  const key = `${p.bookIdx}.${p.chapter}.${p.verseStart}.${p.verseEnd}`;
  // a passage opened from a reference inside the study replaces this one until the address changes
  const [nested, setNested] = useState<{ key: string; p: Passage } | null>(null);
  const current = nested && nested.key === key ? nested.p : p;
  const nav = useMemo(
    () => (ref: string) => {
      const next = passageFromKey(ref) ?? passageFromRef(ref);
      if (next && books[next.bookIdx]) setNested({ key, p: next });
    },
    [books, key],
  );
  return (
    <>
      <PageHeader
        title={formatPassage(current, books)}
        description={
          <Link className="text-primary underline" to={`/estudar/biblia${bibleQuery(current.bookIdx, current.chapter, { from: current.verseStart, to: current.verseEnd })}`}>
            Ler no capítulo
          </Link>
        }
      />
      <StudyNavContext.Provider value={nav}>
        <QuickTools books={books} passage={current} pageLink={false} />
        <PassageStudy key={`${current.bookIdx}.${current.chapter}.${current.verseStart}.${current.verseEnd}`} books={books} passage={current} rememberTabs="page" />
      </StudyNavContext.Provider>
    </>
  );
}
