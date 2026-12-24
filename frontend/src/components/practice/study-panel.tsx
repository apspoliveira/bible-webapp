import { ArrowLeft, X } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { QuickTools } from '@/components/bible/quick-tools';
import { Button } from '@/components/ui/button';
import { PassageStudy } from '@/components/study/passage-study';
import { StudyNavContext } from '@/components/study/ref-text';
import type { BibleBook } from '@/lib/legacy';
import { usePageState } from '@/lib/page-state';
import { formatPassage, passageFromKey, passageFromRef, type Passage } from '@/lib/passage';

const DISABLED_KEY = 'eastonPopupDisabled';
const SIZE_KEY = { w: 'studyPanelWidth', h: 'studyPanelHeight' } as const;
const MOBILE = '(max-width: 991.98px)';

interface Wanted {
  bookIdx: number;
  chapter: number;
  verse: number;
}

declare global {
  interface Window {
    /** The study panel of the practice pages (this component answers it). */
    StudyPanel?: { show(ctx: { bookIdx: number; chapter: number; verse: number; words?: string[]; isPt?: boolean }, key?: string): void; hide(): void };
  }
}

const storedFlag = (key: string) => {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
};

/** Applies the saved width (column) or height (sheet) and returns a function to change it. */
function useResize(panel: React.RefObject<HTMLElement | null>) {
  const apply = useCallback((kind: 'w' | 'h', px: number) => {
    const max = kind === 'w' ? window.innerWidth * 0.7 : window.innerHeight * 0.8;
    const min = kind === 'w' ? 280 : 120;
    const value = Math.round(Math.max(min, Math.min(max, px)));
    // on the .practice element itself: practice.css defines the variable there, which would shadow a value set on <html>
    (document.querySelector<HTMLElement>('.practice') ?? document.documentElement).style.setProperty(kind === 'w' ? '--panel-w' : '--sheet-h', `${value}px`);
    return value;
  }, []);
  const save = (kind: 'w' | 'h', px: number) => {
    try {
      localStorage.setItem(SIZE_KEY[kind], String(px));
    } catch {
      /* private mode */
    }
  };
  useEffect(() => {
    for (const kind of ['w', 'h'] as const) {
      const saved = Number(localStorage.getItem(SIZE_KEY[kind]));
      if (saved) apply(kind, saved);
    }
  }, [apply]);

  const size = () => {
    const box = panel.current?.getBoundingClientRect();
    return window.matchMedia(MOBILE).matches ? (box?.height ?? 0) : (box?.width ?? 0);
  };
  return {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      document.body.classList.add('panel-resizing');
      e.preventDefault();
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
      if (window.matchMedia(MOBILE).matches) apply('h', window.innerHeight - e.clientY);
      else apply('w', window.innerWidth - e.clientX);
    },
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => {
      if (!document.body.classList.contains('panel-resizing')) return;
      document.body.classList.remove('panel-resizing');
      e.currentTarget.releasePointerCapture?.(e.pointerId);
      save(window.matchMedia(MOBILE).matches ? 'h' : 'w', Math.round(size()));
    },
    // arrows grow or shrink it (toward the editor = bigger panel)
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      const phone = window.matchMedia(MOBILE).matches;
      const grow = phone ? 'ArrowUp' : 'ArrowLeft';
      const shrink = phone ? 'ArrowDown' : 'ArrowRight';
      if (e.key !== grow && e.key !== shrink) return;
      e.preventDefault();
      const kind = phone ? 'h' : 'w';
      save(kind, apply(kind, size() + (e.key === grow ? 24 : -24)));
    },
  };
}

/**
 * The study panel of the practice pages: a column on the right (a sheet on phones) with the study of the verse being
 * practised, the same as in the Bible page. It follows the verse; closing it hides it only for the current verse; on a
 * phone it starts closed (the «Estudo» button opens it). The practice editors call it through window.StudyPanel.
 */
export function StudyPanelFrame() {
  const [wanted, setWanted] = useState<Wanted | null>(null);
  const [open, setOpen] = useState(false);
  const [nest, setNest] = usePageState<{ key: string; list: Passage[] }>('panel-nest', { key: '', list: [] }, true);
  // closed for a verse, opened on a phone: «Voltar» finds the panel as it was left
  const [view, setView] = usePageState<{ dismissed: string | null; phoneOpened: boolean }>('panel-view', { dismissed: null, phoneOpened: false }, true);
  const panel = useRef<HTMLElement>(null);
  const keyRef = useRef('');
  const dismissed = useRef<string | null>(view.dismissed);
  const phoneOpened = useRef(view.phoneOpened);
  const resize = useResize(panel);
  const books = window.BIBLE_PT as BibleBook[] | undefined;

  const show = useCallback((ctx: Wanted, key?: string) => {
    const k = key ?? `${ctx.bookIdx}:${ctx.chapter}:${ctx.verse}`;
    keyRef.current = k;
    setWanted((prev) => (prev && prev.bookIdx === ctx.bookIdx && prev.chapter === ctx.chapter && prev.verse === ctx.verse ? prev : { bookIdx: ctx.bookIdx, chapter: ctx.chapter, verse: ctx.verse }));
    if (storedFlag(DISABLED_KEY)) return setOpen(false);
    if (dismissed.current !== null && dismissed.current === k) return;
    // on a phone the sheet covers half of the typing area: closed at first, then it follows the person
    setOpen(!window.matchMedia(MOBILE).matches || phoneOpened.current);
  }, []);
  const hide = useCallback(() => setOpen(false), []);
  const keepView = useCallback(() => setView({ dismissed: dismissed.current, phoneOpened: phoneOpened.current }), [setView]);

  // before any effect of the page: the editors ask for the panel as soon as they show a verse
  useLayoutEffect(() => {
    window.StudyPanel = { show, hide };
    return () => {
      delete window.StudyPanel;
    };
  }, [show, hide]);

  // the «Estudo» button of the page opens and closes it
  useEffect(() => {
    const button = document.getElementById('panelToggle');
    const click = () => {
      if (open) {
        dismissed.current = keyRef.current || 'x';
        setOpen(false);
        keepView();
      } else if (wanted) {
        dismissed.current = null;
        phoneOpened.current = true;
        setOpen(true);
        keepView();
      }
    };
    button?.setAttribute('aria-expanded', String(open));
    button?.addEventListener('click', click);
    return () => button?.removeEventListener('click', click);
  }, [open, wanted, keepView]);
  useEffect(() => {
    document.body.classList.toggle('panel-open', open);
    return () => document.body.classList.remove('panel-open');
  }, [open]);

  const passage: Passage | null = wanted ? { bookIdx: wanted.bookIdx, chapter: wanted.chapter, verseStart: wanted.verse, chapterEnd: wanted.chapter, verseEnd: wanted.verse } : null;
  const key = passage ? `${passage.bookIdx}.${passage.chapter}.${passage.verseStart}` : '';
  const stack = passage ? [passage, ...(nest.key === key ? nest.list : [])] : [];
  const current = stack[stack.length - 1];
  const openRef = useMemo(
    () => (ref: string) => {
      const next = passageFromKey(ref) ?? passageFromRef(ref);
      if (next && books?.[next.bookIdx]) setNest((n) => ({ key, list: [...(n.key === key ? n.list : []), next] }));
    },
    [books, key, setNest],
  );

  return (
    <aside id="eastonPopup" ref={panel} className="study-panel" hidden={!open} aria-label="Painel de estudo do versículo">
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a focusable separator is the ARIA window-splitter pattern */}
      <div id="panelResizer" className="panel-resizer" role="separator" aria-orientation="vertical" aria-valuemin={280} aria-valuemax={900} aria-valuenow={420} aria-label="Redimensionar painel" tabIndex={0} title="Arraste para redimensionar (setas do teclado também)" {...resize} />
      <div className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-2">
        {stack.length > 1 && (
          <Button variant="ghost" size="icon" aria-label="Voltar ao texto anterior" onClick={() => setNest((n) => ({ key, list: n.list.slice(0, -1) }))}>
            <ArrowLeft />
          </Button>
        )}
        <span className="min-w-0 flex-1 truncate font-serif text-lg font-semibold">{current && books ? formatPassage(current, books) : 'Estudo'}</span>
        <Button
          id="eastonPopupClose"
          variant="ghost"
          size="icon"
          aria-label="Fechar painel"
          onClick={() => {
            dismissed.current = keyRef.current || 'x';
            setOpen(false);
            keepView();
          }}
        >
          <X />
        </Button>
      </div>
      <div id="eastonPopupBody" data-keep-scroll="panel" className="min-h-0 flex-1 overflow-y-auto p-3">
        {open && current && books && (
          <StudyNavContext.Provider value={openRef}>
            <QuickTools books={books} passage={current} />
            <PassageStudy key={`${current.bookIdx}.${current.chapter}.${current.verseStart}.${current.chapterEnd}.${current.verseEnd}`} books={books} passage={current} rememberTabs={stack.length === 1 ? 'panel' : `panel:${stack.length}`} />
          </StudyNavContext.Provider>
        )}
      </div>
    </aside>
  );
}
