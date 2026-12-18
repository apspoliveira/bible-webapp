import { CheckCircle2, Download, FileText, LayoutGrid, SearchCheck } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { DayView } from '@/components/lesson/day-view';
import { DeepStudy } from '@/components/lesson/deep-study';
import { LessonPanel, type PanelEntry } from '@/components/lesson/lesson-panel';
import { LessonProvider, useStudy, type LessonCtx } from '@/components/lesson/lesson-context';
import { openFreePractice } from '@/components/lesson/legacy-study';
import { Overview } from '@/components/lesson/overview';
import { useLesson } from '@/components/lesson/use-lesson';
import { Loading, Notice, Page } from '@/components/page';
import { StudyNavContext } from '@/components/study/ref-text';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { Field, Select } from '@/components/ui/field';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { passageFromKey, passageFromRef, type Passage } from '@/lib/passage';
import { useAsync } from '@/lib/use-async';
import { cn } from '@/lib/utils';
import {
  download, exportMarkdown, formatDateRange, groupQuarterlies, infoOf, PREFS_KEY, readJson, refs, shortDay, writeJson, type DayInfo,
} from '@/lib/sabbath';

async function load() {
  await loadGroups(['bible', 'dataLoader', 'memoList', 'refs', 'lookups', 'tskCode', 'lexiconCode', 'highlight', 'crossrefsUtils', 'freePracticeLink', 'autocomplete', 'inlinePractice', 'sabbathRefs', 'sabbathStudy']);
  return window.BIBLE_PT as BibleBook[];
}

/** Escola Sabatina: the week's lesson, day by day (React; the analysis under each paragraph is still sabbath-school-study.js). */
export function LessonPage() {
  const boot = useAsync(load);
  return (
    <Page className="max-w-5xl">
      {boot.status === 'loading' && <Loading>A preparar a lição…</Loading>}
      {boot.status === 'error' && <Notice tone="error" onRetry={boot.retry}>{boot.error}</Notice>}
      {boot.status === 'ready' && <Lesson books={boot.data} />}
    </Page>
  );
}

function Lesson({ books }: { books: BibleBook[] }) {
  const [params, setParams] = useSearchParams();
  const wantedDay = useRef(params.get('day'));
  const { state, pickQuarter, pickLesson, retryDay } = useLesson({ quarterly: params.get('quarterly'), lesson: params.get('lesson') }, () => wantedDay.current);
  const { quarterly, lesson, days } = state;
  const R = refs();
  const { study, failed, saveAnswer, saveNote, saveGeneral, setRead } = useStudy(lesson?.lesson.index ?? null);

  // which tab is open: the one asked in the address, else today's, else the overview
  const [active, setActive] = useState<string>('');
  const [deepScope, setDeepScope] = useState('all');
  const [deepAuto, setDeepAuto] = useState(false);
  const focus = useRef<number | null>(null);
  useEffect(() => {
    if (!lesson) return;
    const ids = lesson.days.map((d) => d.id);
    const want = wantedDay.current;
    const today = lesson.days.find((d) => R.sameDay(d.date));
    setActive(want && (ids.includes(want) || want === 'deep' || want === 'overview') ? want : (today?.id ?? 'overview'));
    wantedDay.current = null;
    document.title = `Escola Sabatina — ${lesson.lesson.title}`;
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- when another lesson arrives
  }, [lesson?.lesson.index]);

  useEffect(() => {
    if (!state.quarterId || !state.lessonId || !active) return;
    const next = new URLSearchParams({ quarterly: state.quarterId, lesson: state.lessonId });
    if (active !== 'overview') next.set('day', active);
    setParams(next, { replace: true });
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [state.quarterId, state.lessonId, active]);

  const infos = useMemo(() => {
    const out: Record<string, DayInfo> = {};
    if (lesson) for (const d of lesson.days) if (days[d.id]) out[d.id] = infoOf(days[d.id], books);
    return out;
  }, [lesson, days, books]);

  // ---- the study panel
  const [stack, setStack] = useState<PanelEntry[]>([]);
  const open = useCallback((passages: Passage[], label?: string, attr?: string | null, dayId?: string | null, nested?: boolean) => {
    const entry = { passages, label, attr, dayId };
    setStack((s) => (nested ? [...s, entry] : [entry]));
  }, []);
  // body padding so the text is not hidden behind the panel on a wide screen
  useEffect(() => {
    const main = document.getElementById('conteudo');
    if (!main) return;
    const wide = window.matchMedia('(min-width: 1280px)').matches;
    main.style.paddingRight = stack.length && wide ? '30rem' : '';
    return () => {
      main.style.paddingRight = '';
    };
  }, [stack.length]);

  const select = useCallback((id: string, focusQuestion?: number | null, scope?: string) => {
    focus.current = focusQuestion ?? null;
    if (id === 'deep') {
      setDeepScope(scope ?? 'all');
      setDeepAuto(!!scope);
    }
    setActive(id);
    if (focusQuestion == null) document.getElementById('ss-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);
  useEffect(() => {
    if (focus.current == null) return;
    const answers = document.querySelectorAll<HTMLTextAreaElement>('.ss-day .ss-answer-box');
    const target = answers[focus.current];
    if (target) {
      focus.current = null;
      target.scrollIntoView({ block: 'center' });
      target.focus({ preventScroll: true });
    }
  }, [active, days]);

  useEffect(() => {
    window.SabbathStudy?.setPractice(openFreePractice(lesson ? `Escola Sabatina · Lição ${Number(lesson.lesson.id)}` : 'Escola Sabatina'));
  }, [lesson]);

  const engine = useRef<{ forParagraph(info: unknown, n: number): { passage: Passage }[] } | null>(null);
  const onEngine = useCallback((e: unknown) => {
    engine.current = e as typeof engine.current;
  }, []);
  const onExport = () => {
    if (!quarterly || !lesson) return;
    const out = exportMarkdown({
      quarterly: quarterly.quarterly, data: lesson, days, study, books,
      related: (_id, p, root) => engine.current?.forParagraph(window.SabbathStudy!.paragraphInfo(p, root), 6).map((r) => r.passage) ?? [],
    });
    download(out.name, out.text);
  };

  const ctx: LessonCtx | null = quarterly && lesson
    ? { books, quarterly: quarterly.quarterly, data: lesson, days, dayErrors: state.dayErrors, study, retryDay, open, select, saveAnswer, saveNote, saveGeneral, setRead }
    : null;

  const readCount = lesson ? lesson.days.filter((d) => study.read[d.id]).length : 0;
  const total = lesson?.days.length ?? 0;
  const questions = lesson ? lesson.days.reduce((n, d) => n + (infos[d.id]?.questions.length ?? 0), 0) : 0;
  const answered = lesson ? lesson.days.reduce((n, d) => n + (infos[d.id]?.questions.filter((_, i) => (study.answers[`${d.id}.${i}`] ?? '').trim()).length ?? 0), 0) : 0;
  const l = lesson?.lesson;
  const q = quarterly?.quarterly;
  const cover = q?.cover && /^https:\/\//.test(q.cover) ? q.cover : null;
  const pdf = lesson?.pdfs?.[0]?.src && /^https:\/\//.test(lesson.pdfs[0].src) ? lesson.pdfs[0].src : null;
  const tabName = l ? `Escola Sabatina · Lição ${Number(l.id)}` : 'Escola Sabatina';

  return (
    <>
      <header className="area-wash reveal -mx-4 mb-6 flex items-center gap-4 rounded-2xl px-4 py-5">
        {cover && <img src={cover} alt={`Capa do trimestre: ${q!.title}`} className="hidden h-28 w-auto rounded-lg shadow-md sm:block" />}
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-primary">Lição em estudo</p>
          <h1 className="display text-3xl">{l?.title ?? 'A carregar a lição…'}</h1>
          {l && q && <p className="mt-1 text-muted">Lição {Number(l.id)} · {formatDateRange(l.start_date, l.end_date)} · {q.title}</p>}
        </div>
      </header>

      <section aria-label="Escolher lição e acompanhar progresso" className="mb-4 rounded-2xl border border-border bg-surface p-4">
        <div className="grid gap-3 md:grid-cols-[5fr_4fr_auto] md:items-end">
          <Field label="Edição e trimestre" htmlFor="ss-quarterly">
            <Select
              id="ss-quarterly"
              disabled={!state.index || !state.quarterId}
              value={state.quarterId ?? ''}
              onChange={(e) => {
                writeJson(PREFS_KEY, { ...readJson(PREFS_KEY, {}), edition: e.target.value.slice(7) });
                wantedDay.current = null;
                setActive('');
                pickQuarter(e.target.value);
              }}
            >
              {groupQuarterlies(state.index ?? []).map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.quarterly_group?.name ? `${item.quarterly_group.name} — ` : ''}{item.title} ({item.human_date})
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </Field>
          <Field label="Lição" htmlFor="ss-lesson">
            <Select
              id="ss-lesson"
              disabled={!quarterly || !state.lessonId}
              value={state.lessonId ?? ''}
              onChange={(e) => {
                wantedDay.current = 'overview';
                pickLesson(e.target.value);
              }}
            >
              {(quarterly?.lessons ?? []).map((item) => (
                <option key={item.id} value={item.id}>
                  {Number(item.id)}. {item.title} ({item.start_date.slice(0, 5)})
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex flex-wrap gap-2">
            {pdf && (
              <Button asChild size="md">
                <a href={pdf} target="_blank" rel="noopener noreferrer">
                  <FileText aria-hidden /> PDF
                </a>
              </Button>
            )}
            <Button variant="primary" disabled={!lesson || state.loadingDays} onClick={onExport}>
              <Download aria-hidden /> Exportar estudo
            </Button>
          </div>
        </div>
        <div className="mt-4" aria-live="polite">
          <div className="mb-1 flex justify-between gap-3 text-sm text-muted">
            <span>{readCount} de {total || 7} dias estudados</span>
            <span>{questions ? `${answered} de ${questions} perguntas respondidas` : ''}</span>
          </div>
          <Progress value={total ? (readCount * 100) / total : 0} label="Progresso da semana" tone="success" />
        </div>
      </section>

      {failed && <div className="mb-3"><Notice tone="error">Não foi possível guardar neste navegador (armazenamento cheio ou bloqueado).</Notice></div>}
      {state.status && <div className="mb-3"><Notice tone={state.status.tone === 'error' ? 'error' : 'info'} onRetry={state.status.tone === 'error' ? () => location.reload() : undefined}>{state.status.text}</Notice></div>}

      {/* oxlint-disable-next-line react/refs -- the callbacks in `ctx` read refs only when called, never while rendering */}
      {ctx && (
        <StudyNavContext.Provider value={(ref) => { const p = passageFromKey(ref) ?? passageFromRef(ref); if (p && books[p.bookIdx]) open([p], undefined, null, null, stack.length > 0); }}>
        <LessonProvider value={ctx}>
          <nav id="ss-tabs" aria-label="Dias da lição" className="sticky top-0 z-20 -mx-4 mb-4 bg-background/95 px-4 py-2 backdrop-blur">
            <ul role="tablist" className="flex gap-1.5 overflow-x-auto pb-1">
              {[
                { id: 'overview', label: 'Visão geral', icon: <LayoutGrid className="size-4" aria-hidden /> },
                { id: 'deep', label: 'Estudo exaustivo', icon: <SearchCheck className="size-4" aria-hidden /> },
                ...lesson!.days.map((d) => ({ id: d.id, label: shortDay(d.date), title: d.title, today: R.sameDay(d.date), read: !!study.read[d.id] })),
              ].map((t) => (
                <li key={t.id} role="presentation">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={active === t.id}
                    title={'title' in t ? `${t.title}${t.today ? ' (hoje)' : ''}` : undefined}
                    onClick={() => select(t.id)}
                    className={cn(
                      'inline-flex min-h-12 items-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-base font-medium focus-visible:outline-2 focus-visible:outline-primary',
                      active === t.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-surface hover:bg-surface-2',
                      'today' in t && t.today && active !== t.id && 'border-accent',
                    )}
                  >
                    {'icon' in t && t.icon}
                    {t.label}
                    {'read' in t && t.read && <CheckCircle2 className="size-4 text-success" aria-label="estudado" />}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          {active === 'overview' && <Overview infos={infos} />}
          {active === 'deep' && <DeepStudy books={books} scope={deepScope} autoRun={deepAuto} tabName={tabName} />}
          {active && active !== 'overview' && active !== 'deep' && lesson!.days.some((d) => d.id === active) && (
            <DayView key={active} dayId={active} onParagraphEngine={onEngine} />
          )}
          {stack.length > 0 && (
            <LessonPanel
              books={books}
              stack={stack}
              days={days}
              tabName={tabName}
              onOpen={(p) => open([p], undefined, null, null, true)}
              onBack={() => setStack((s) => s.slice(0, -1))}
              onClose={() => setStack([])}
            />
          )}
        </LessonProvider>
        </StudyNavContext.Provider>
      )}
    </>
  );
}
