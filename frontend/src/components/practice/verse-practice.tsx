import { ArrowLeft, ArrowRight, Bookmark, BookmarkCheck, Shuffle } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { Link } from 'react-router';
import { Section } from '@/components/page';
import { NeedFinder } from '@/components/practice/need-finder';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input, Select } from '@/components/ui/field';
import { bibleFor, firstChapter, randomRef, stepRef, type Lang, type Practice, type Settings, type VerseRef } from '@/lib/practice';
import { routeForLegacyHref } from '@/lib/routes';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';

const clock = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

export function VersePractice({
  practice,
  active,
  noWrap,
  onVerse,
  onLang,
  onSettings,
}: {
  practice: Practice;
  active: boolean;
  noWrap: boolean;
  onVerse: (ref: VerseRef) => void;
  onLang: (lang: Lang) => void;
  onSettings: (patch: Partial<Settings>) => void;
}) {
  const { lang, bookIdx, chapterIdx, verseIdx, lookahead, lenient, wordCount } = practice;
  const bible = bibleFor(lang);
  const book = bible[bookIdx];
  const text = book.chapters[chapterIdx][verseIdx];
  const words = window.BibleAutocomplete!.splitWords(text);
  const reference = `${book.name} ${chapterIdx + 1}:${verseIdx + 1}`;
  const verseKey = `${lang}:${bookIdx}:${chapterIdx}:${verseIdx}`;

  const editor = useRef<HTMLDivElement>(null);
  const [typed, setTyped] = useState('');
  const [canAccept, setCanAccept] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [reviewed, setReviewed] = useState(0);
  const done = useRef(false);

  const [saved, setSaved] = useState(false);
  const memoKey = window.BibleMemoList!.makeKey(bookIdx, chapterIdx + 1, verseIdx + 1, verseIdx + 1);
  useEffect(() => {
    const update = () => setSaved(window.BibleMemoList!.has(memoKey));
    update();
    window.addEventListener('memolistchange', update);
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener('memolistchange', update);
      window.removeEventListener('storage', update);
    };
  }, [memoKey]);

  // Highlights what is typed, shows the grey suggestion and re-reads the text.
  const refresh = () => {
    const AC = window.BibleAutocomplete!;
    const el = editor.current;
    if (!el) return;
    AC.removeGhost(el);
    const offset = AC.getCaretOffset(el);
    const full = AC.stripCaretAnchors(el.textContent ?? '');
    AC.rebuildHighlightedContent(el, full, offset);
    const result = AC.computeSuggestion(full, offset, { words, anchorOffset: 0 }, lenient, wordCount);
    setCanAccept(!!result?.suggestion);
    if (result?.suggestion) AC.insertGhost(el, offset, result.suggestion);
    setTyped(full);
  };

  const clear = () => {
    if (editor.current) editor.current.textContent = '';
    done.current = false;
    setReveal(false);
    setStartedAt(null);
    setSeconds(0);
    setReviewed(0);
  };

  // a new verse: empty editor, study panel for it, and remember it was opened
  useEffect(() => {
    clear();
    refresh();
    if (active) editor.current?.focus({ preventScroll: true });
    window.StudyPanel?.show({ bookIdx, chapter: chapterIdx + 1, verse: verseIdx + 1, words, isPt: lang !== 'en' }, `single:${bookIdx}:${chapterIdx}:${verseIdx}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verseKey]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(refresh, [lenient, wordCount]);

  const typedWords = window.BibleAutocomplete!.splitWords(typed);
  const matches = (word: string, i: number) => {
    const AC = window.BibleAutocomplete!;
    return lenient ? AC.normalizeWordForCompare(word) === AC.normalizeWordForCompare(words[i]) : word === words[i];
  };
  const correct = words.reduce((n, _, i) => n + (i < typedWords.length && matches(typedWords[i], i) ? 1 : 0), 0);
  const complete = words.length > 0 && correct === words.length;
  const percent = words.length ? Math.round((correct / words.length) * 100) : 0;

  useEffect(() => {
    if (!complete || done.current || !typed) return;
    done.current = true;
    setStartedAt(null);
    setReviewed(window.BibleMemoList!.recordReviewForVerse(bookIdx, chapterIdx + 1, verseIdx + 1));
  }, [complete, typed, bookIdx, chapterIdx, verseIdx]);

  useEffect(() => {
    if (startedAt === null) return;
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [startedAt]);

  const onType = () => {
    if (!done.current) setStartedAt((t) => t ?? Date.now());
    refresh();
  };
  const accept = () => {
    if (editor.current && window.BibleAutocomplete!.acceptGhost(editor.current)) onType();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Tab' && !e.shiftKey && canAccept) {
      e.preventDefault();
      accept();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      window.BibleAutocomplete!.removeGhost(editor.current!);
      window.BibleAutocomplete!.insertPlainText('\n');
      refresh();
    }
  };
  const onGhostClick = (e: MouseEvent) => {
    if ((e.target as HTMLElement).classList.contains('ac-ghost')) accept();
    else refresh();
  };

  const spans = window.BibleHighlight?.computeSpans(words) ?? [];
  const commentaryBook = window.COMMENTARY_BOOK_IDS?.[bookIdx];
  const chapters = book.chapters.map((c, i) => (c?.length ? i : -1)).filter((i) => i >= 0);

  return (
    <div className="grid gap-4">
      <NeedFinder bible={bible} current={[bookIdx, chapterIdx + 1, verseIdx + 1]} onOpen={onVerse} />

      <Section className="@container p-4">
        <div className="grid grid-cols-4 items-end gap-3 @2xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1.4fr)_5rem_5rem_auto]">
        <Field label="Tradução" htmlFor="pr-lang" className="col-span-4 @2xl:col-span-1">
          <Select id="pr-lang" value={lang} onChange={(e) => onLang(e.target.value as Lang)}>
            <option value="pt">Português (Almeida Corrigida Fiel)</option>
            <option value="ms">Português (Matos Soares, Católica)</option>
            <option value="en">English (KJV)</option>
          </Select>
        </Field>
        <Field label="Livro" htmlFor="pr-book" className="col-span-2 @2xl:col-span-1">
          <Select id="pr-book" value={bookIdx} onChange={(e) => onVerse({ bookIdx: +e.target.value, chapterIdx: firstChapter(bible[+e.target.value]), verseIdx: 0 })}>
            {bible.map((b, i) => (
              <option key={b.name} value={i}>
                {b.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Cap." htmlFor="pr-chapter">
          <Select id="pr-chapter" value={chapterIdx} onChange={(e) => onVerse({ bookIdx, chapterIdx: +e.target.value, verseIdx: 0 })}>
            {chapters.map((i) => (
              <option key={i} value={i}>
                {i + 1}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Verso" htmlFor="pr-verse">
          <Select id="pr-verse" value={verseIdx} onChange={(e) => onVerse({ bookIdx, chapterIdx, verseIdx: +e.target.value })}>
            {book.chapters[chapterIdx].map((_, i) => (
              <option key={i} value={i}>
                {i + 1}
              </option>
            ))}
          </Select>
        </Field>
        <Button className="col-span-4 @2xl:col-span-1" onClick={() => onVerse(randomRef(bible))}>
          <Shuffle /> Aleatório
        </Button>
        </div>
      </Section>

      <Section className="grid gap-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-2xl font-semibold text-primary">{reference}</h2>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link to={`/praticar/meditar?ref=${bookIdx}.${chapterIdx + 1}.${verseIdx + 1}`}>Meditar neste versículo</Link>
            </Button>
            {commentaryBook && (
              <Button asChild variant="ghost" size="sm">
                <Link to={routeForLegacyHref(`commentary.html?book=${commentaryBook}&chapter=${chapterIdx + 1}&verse=${verseIdx + 1}`)!}>Comentário do versículo</Link>
              </Button>
            )}
            <Button
              size="sm"
              variant={saved ? 'success' : 'secondary'}
              aria-pressed={saved}
              onClick={() =>
                window.BibleMemoList!.toggle({ bookIdx, chapter: chapterIdx + 1, verseStart: verseIdx + 1, verseEnd: verseIdx + 1, reference, source: 'manual' })
              }
            >
              {saved ? <BookmarkCheck /> : <Bookmark />} {saved ? 'Na lista' : 'Memorizar'}
            </Button>
            <span className="tabular text-sm text-muted">{clock(seconds)}</span>
          </div>
        </div>

        <div className={cn('verse-display reading-text', reveal && 'reveal-all')} aria-live="polite">
          {words.map((word, i) => {
            const state = i < typedWords.length ? (matches(typedWords[i], i) ? 'word-correct' : 'word-wrong') : i < typedWords.length + lookahead ? 'word-hint' : 'word-hidden';
            const mark = state !== 'word-hidden' ? spans[i] : null;
            return (
              <span key={i}>
                <span className={cn('word', state, mark && 'word-keyword')} style={mark ? { color: mark.color, backgroundColor: mark.backgroundColor } : undefined}>
                  {word}
                </span>{' '}
              </span>
            );
          })}
        </div>

        <Progress label="Progresso da prática" tone={percent === 100 ? 'success' : 'primary'} value={percent} />

        <div
          ref={editor}
          id="typingArea"
          className={cn('editable-area', noWrap && 'no-wrap')}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          tabIndex={0}
          aria-multiline
          aria-label="Escrever o versículo de memória"
          data-placeholder="Escreva o versículo de memória aqui… (Tab completa a palavra)"
          spellCheck={false}
          onInput={onType}
          onKeyDown={onKeyDown}
          onKeyUp={(e) => ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key) && refresh()}
          onPointerDown={(e) => (e.target as HTMLElement).classList.contains('ac-ghost') && e.preventDefault()}
          onClick={onGhostClick}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p role="status" className={cn('text-sm', complete ? 'font-semibold text-success' : typedWords.length > words.length ? 'text-danger' : 'text-muted')}>
            {complete
              ? `Versículo completo!${reviewed ? ' (+1 revisão registada na lista de memorização)' : ''}`
              : typedWords.length > words.length
                ? 'Texto mais longo que o versículo — verifique se não repetiu palavras.'
                : `${correct} / ${words.length} palavras certas`}
          </p>
          <Button size="sm" variant="soft" disabled={!canAccept} onPointerDown={(e) => e.preventDefault()} onClick={accept}>
            Completar sugestão
          </Button>
        </div>
      </Section>

      <Section className="@container p-4">
        <div className="grid gap-4 @xl:grid-cols-[minmax(0,2fr)_8rem_minmax(0,2fr)] @xl:items-end">
        <div>
          <label htmlFor="pr-lookahead" className="mb-1.5 block text-sm font-medium text-muted">
            Dica: mostrar {lookahead} palavra(s) seguinte(s)
          </label>
          <input id="pr-lookahead" type="range" min={0} max={15} value={lookahead} onChange={(e) => onSettings({ lookahead: +e.target.value })} className="h-11 w-full accent-[var(--primary)] sm:h-10" />
        </div>
        <Field label="Palavras por Tab" htmlFor="pr-words">
          <Input id="pr-words" type="number" min={1} max={10} value={wordCount} onChange={(e) => onSettings({ wordCount: Math.max(1, Math.min(10, +e.target.value || 1)) })} />
        </Field>
        <label className="flex min-h-10 items-center gap-2 text-sm">
          <Checkbox checked={lenient} onChange={(e) => onSettings({ lenient: e.target.checked })} />
          Modo simplificado (ignora maiúsculas, acentos e pontuação)
        </label>
        <div className="flex flex-wrap justify-end gap-2 @xl:col-span-3">
          <Button size="sm" variant="ghost" aria-pressed={reveal} onClick={() => setReveal(!reveal)}>
            {reveal ? 'Esconder resposta' : 'Mostrar resposta'}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => (clear(), refresh())}>
            Reiniciar
          </Button>
        </div>
        </div>
      </Section>

      <div className="flex justify-between gap-3">
        <Button onClick={() => onVerse(stepRef(bible, practice, -1))}>
          <ArrowLeft /> Verso anterior
        </Button>
        <Button variant="primary" onClick={() => onVerse(stepRef(bible, practice, 1))}>
          Próximo verso <ArrowRight />
        </Button>
      </div>
    </div>
  );
}
