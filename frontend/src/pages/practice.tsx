import { BookOpen, Maximize2, Minimize2, Settings2, ZoomIn, ZoomOut } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Loading, Notice } from '@/components/page';
import { FreePractice } from '@/components/practice/free-practice';
import { MeditateTab } from '@/components/practice/meditate-tab';
import { MemoList, type MemoItem } from '@/components/practice/memo-list';
import { StudyPanelFrame } from '@/components/practice/study-panel';
import { VersePractice } from '@/components/practice/verse-practice';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Segmented, Select } from '@/components/ui/field';
import { FONTS, useAppearance } from '@/lib/editor-appearance';
import { cn } from '@/lib/utils';
import { loadGroups } from '@/lib/legacy';
import { dueToday } from '@/lib/spaced';
import { usePageState } from '@/lib/page-state';
import { bibleFor, clampRef, loadBible, loadPractice, savePractice, type Lang, type Practice, type VerseRef } from '@/lib/practice';
import '@/components/practice/practice.css';

type Tab = 'verse' | 'file' | 'memo' | 'meditate';

function tabFrom(params: URLSearchParams): Tab {
  if (params.get('tab') === 'memo') return 'memo';
  if (params.get('tab') === 'meditate') return 'meditate';
  if (params.get('tab') === 'file' || params.get('freePractice') === 'import') return 'file';
  return 'verse';
}

async function prepare() {
  window.__DATA_BASE__ = '/';
  await loadGroups(['bible', 'eastonPt', 'highlight', 'autocomplete', 'dataLoader', 'memoList', 'commentaryBooks', 'verseSuggestions', 'practiceSourceContext', 'fileApp']);
  const lang = loadPractice().lang;
  if (!(await loadBible(lang))) savePractice({ ...loadPractice(), lang: 'pt' });
}

export function PracticePage() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    prepare().then(
      () => setReady(true),
      (e: Error) => setError(e.message),
    );
  }, []);
  if (error) return <div className="p-6"><Notice tone="error">{error}</Notice></div>;
  return ready ? <PracticeView /> : <Loading>A carregar a Bíblia…</Loading>;
}

/** ?book=0&chapter=1&verse=1 (book 0-based, the rest 1-based), as the other pages link here. */
function refFrom(params: URLSearchParams): VerseRef | null {
  const book = params.get('book');
  const chapter = params.get('chapter');
  if (book === null || chapter === null) return null;
  return { bookIdx: Number(book), chapterIdx: Number(chapter) - 1, verseIdx: Number(params.get('verse') ?? 1) - 1 };
}

function PracticeView() {
  const [params, setParams] = useSearchParams();
  // the verse of this history entry: «Voltar» comes to the verse that was being practised, not to the one in the address
  const [entryRef, setEntryRef] = usePageState<VerseRef | null>('practice-ref', () => refFrom(params));
  const [practice, setPractice] = useState<Practice>(() => {
    const saved = loadPractice();
    return { ...saved, ...clampRef(bibleFor(saved.lang), entryRef ?? saved) };
  });
  const [tab, setTab] = usePageState<Tab>('practice-tab', () => tabFrom(params));
  const [memo, setMemo] = useState<MemoItem[]>(() => window.BibleMemoList!.getAll() as MemoItem[]);
  const { appearance, update, style } = useAppearance();
  // the whole practice page (either tab) in full screen
  const root = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === root.current);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void root.current?.requestFullscreen?.().catch(() => undefined);
  };
  const [meditateSeen, setMeditateSeen] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  useEffect(() => {
    if (tab === 'meditate') setMeditateSeen(true);
  }, [tab]);

  useEffect(() => savePractice(practice), [practice]);
  useEffect(() => setEntryRef({ bookIdx: practice.bookIdx, chapterIdx: practice.chapterIdx, verseIdx: practice.verseIdx }), [practice.bookIdx, practice.chapterIdx, practice.verseIdx, setEntryRef]);

  const setVerse = useCallback((ref: VerseRef) => setPractice((p) => ({ ...p, ...clampRef(bibleFor(p.lang), ref) })), []);

  // Opens a verse from the memo list or a reference card (those are Portuguese references).
  const goTo = useCallback((bookIdx: number, chapter: number, verse: number) => {
    setTab('verse');
    setPractice((p) => {
      const lang: Lang = p.lang === 'en' ? 'pt' : p.lang;
      return { ...p, lang, ...clampRef(bibleFor(lang), { bookIdx, chapterIdx: chapter - 1, verseIdx: verse - 1 }) };
    });
  }, [setTab]);

  // the review of the day: the verses due today, one after the other; a verse leaves the list as soon as its review is recorded
  const due = dueToday(memo);
  const here = window.BibleMemoList!.makeKey(practice.bookIdx, practice.chapterIdx + 1, practice.verseIdx + 1, practice.verseIdx + 1);
  const nextDue = due.find((item) => item.key !== here) ?? due[0];
  // keyboard only: once the verse is reviewed (it leaves today's list) the next one opens by itself and its editor takes the focus
  const wasDue = useRef(false);
  useEffect(() => {
    const isDue = due.some((item) => item.key === here);
    const justReviewed = wasDue.current && !isDue;
    wasDue.current = isDue;
    if (!reviewing || !justReviewed || !due.length) return;
    const timer = setTimeout(() => goTo(due[0].bookIdx, due[0].chapter, due[0].verseStart), 1200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [due.length, here, reviewing]);
  const startReview = () => {
    setReviewing(true);
    if (due[0]) goTo(due[0].bookIdx, due[0].chapter, due[0].verseStart);
  };

  // a link followed while the page is already open
  const followed = useRef(params);
  useEffect(() => {
    if (followed.current === params) return; // on arrival the state above already read the address
    followed.current = params;
    const ref = refFrom(params);
    if (ref) {
      setVerse(ref);
      setTab('verse');
    } else if (params.get('tab')) setTab(tabFrom(params));
  }, [params, setVerse, setTab]);

  // the study panel must exist before the verse (a child) asks it to show anything
  useLayoutEffect(() => {
    window.StudyPanel?.hide();
    window.BibleNav = { goTo };
    return () => {
      window.StudyPanel?.hide();
      delete window.BibleNav;
    };
  }, [goTo]);

  useEffect(() => {
    const reload = () => setMemo(window.BibleMemoList!.getAll() as MemoItem[]);
    window.addEventListener('memolistchange', reload);
    window.addEventListener('storage', reload);
    return () => {
      window.removeEventListener('memolistchange', reload);
      window.removeEventListener('storage', reload);
    };
  }, []);

  const changeTab = (next: Tab) => {
    setTab(next);
    if (params.size) setParams({}, { replace: true });
  };
  const changeLang = async (lang: Lang) => {
    if (await loadBible(lang)) setPractice((p) => ({ ...p, lang, ...clampRef(bibleFor(lang), p) }));
  };

  return (
    <div ref={root} className="practice absolute inset-x-0 top-0 bottom-[58px] flex bg-background lg:bottom-0" style={style}>
      <div className="practice-main min-w-0 flex-1 overflow-y-auto">
        <div className={cn("mx-auto grid w-full gap-4 px-4 pb-16 pt-5 sm:px-6", tab === "file" ? "max-w-none" : "max-w-4xl")}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="display text-2xl lg:text-3xl">Prática de memorização</h1>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" aria-label="Diminuir a letra" title="Diminuir a letra" disabled={appearance.fontSize <= 8} onClick={() => update({ fontSize: Math.max(8, appearance.fontSize - 1) })}>
                <ZoomOut />
              </Button>
              <span className="min-w-10 text-center text-sm text-muted" aria-live="polite">{appearance.fontSize}px</span>
              <Button size="sm" aria-label="Aumentar a letra" title="Aumentar a letra" disabled={appearance.fontSize >= 40} onClick={() => update({ fontSize: Math.min(40, appearance.fontSize + 1) })}>
                <ZoomIn />
              </Button>
              <Button size="sm" aria-pressed={fullscreen} onClick={toggleFullscreen}>
                {fullscreen ? <Minimize2 /> : <Maximize2 />} {fullscreen ? 'Reduzir' : 'Ecrã inteiro'}
              </Button>
              <Button id="panelToggle" size="sm" aria-controls="eastonPopup" aria-expanded={false}>
                <BookOpen /> Estudo
              </Button>
              <details className="relative">
                <summary aria-label="Aparência do editor" title="Aparência do editor" className="grid size-11 cursor-pointer list-none place-items-center rounded-lg border border-border bg-surface sm:size-8">
                  <Settings2 className="size-4" aria-hidden />
                </summary>
                <div className="absolute right-0 z-30 mt-2 grid w-72 gap-3 rounded-xl border border-border bg-surface p-3 shadow-lg">
                  <Field label="Fonte" htmlFor="pr-font">
                    <Select id="pr-font" value={appearance.fontFamily} onChange={(e) => update({ fontFamily: e.target.value })}>
                      {FONTS.map(([id, label]) => (
                        <option key={id} value={id}>
                          {label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <label className="text-sm text-muted">
                    Tamanho {appearance.fontSize}px
                    <input type="range" min={8} max={40} value={appearance.fontSize} onChange={(e) => update({ fontSize: +e.target.value })} className="w-full accent-[var(--primary)]" />
                  </label>
                  <label className="text-sm text-muted">
                    Entrelinha {appearance.lineHeight}
                    <input type="range" min={1.1} max={2.5} step={0.1} value={appearance.lineHeight} onChange={(e) => update({ lineHeight: +e.target.value })} className="w-full accent-[var(--primary)]" />
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox checked={appearance.noWrap} onChange={(e) => update({ noWrap: e.target.checked })} />
                    Não quebrar linha
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox id="eastonPopupDisabled" />
                    Esconder o painel de estudo
                  </label>
                </div>
              </details>
            </div>
          </div>

          {reviewing && (
            <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/40 bg-primary-soft px-4 py-2">
              <span className="text-sm font-medium">{due.length ? `Revisão de hoje: ${due.length} por rever · ao completar o versículo, o próximo abre sozinho` : '✓ Revisão de hoje concluída'}</span>
              <span className="flex gap-2">
                {nextDue && (
                  <Button size="sm" variant="primary" onClick={() => goTo(nextDue.bookIdx, nextDue.chapter, nextDue.verseStart)}>
                    Próximo versículo
                  </Button>
                )}
                <Button size="sm" onClick={() => setReviewing(false)}>Terminar</Button>
              </span>
            </div>
          )}

          <Segmented
            role="tablist"
            label="Modo de prática"
            value={tab}
            onChange={changeTab}
            options={[
              { value: 'verse', label: 'Verso único' },
              { value: 'file', label: 'Prática livre' },
              { value: 'meditate', label: 'Meditar' },
              { value: 'memo', label: due.length ? `Memorização (${memo.length} · ${due.length} hoje)` : `Memorização (${memo.length})` },
            ]}
          />

          {/* all three stay mounted, so what was typed is still there on the way back */}
          <div hidden={tab !== 'verse'}>
            <VersePractice
              practice={practice}
              active={tab === 'verse'}
              noWrap={appearance.noWrap}
              onVerse={setVerse}
              onLang={changeLang}
              onSettings={(patch) => setPractice((p) => ({ ...p, ...patch }))}
            />
          </div>
          {(tab === 'meditate' || meditateSeen) && (
            <div hidden={tab !== 'meditate'}>
              <MeditateTab practice={practice} onChooseVerse={() => changeTab('verse')} />
            </div>
          )}
          <div hidden={tab !== 'file'}>
            <FreePractice noWrap={appearance.noWrap} />
          </div>
          <div hidden={tab !== 'memo'}>
            <MemoList items={memo} lang={practice.lang} onPractice={(item) => goTo(item.bookIdx, item.chapter, item.verseStart)} onStartReview={startReview} />
          </div>
        </div>
      </div>
      <StudyPanelFrame />
    </div>
  );
}
