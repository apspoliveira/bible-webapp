import { ArrowLeft, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { MemoButton, QuickTools } from '@/components/bible/quick-tools';
import { SidePanel } from '@/components/study/side-panel';
import { Button } from '@/components/ui/button';
import { PassageStudy } from '@/components/study/passage-study';
import { PracticeButton } from '@/components/study/practice';
import { StudyNavContext } from '@/components/study/ref-text';
import type { BibleBook } from '@/lib/legacy';
import { formatPassage, passageFromKey, passageFromRef, type Passage } from '@/lib/passage';
import { PREFS_KEY, readJson, refs, versionsFor, writeJson, type DayRead } from '@/lib/sabbath';
import { cn } from '@/lib/utils';

export interface PanelEntry {
  passages: Passage[];
  label?: string;
  /** The lesson's own verse attribute and day: they give the ARC/NVI text the lesson carries. */
  attr?: string | null;
  dayId?: string | null;
}

/** The lesson's own text of the verse (ARC, NVI…), one button per version; the choice is kept. */
function Versions({ versions }: { versions: { name: string; html: string }[] }) {
  const pref = readJson<{ version?: string }>(PREFS_KEY, {}).version;
  const [name, setName] = useState(versions.some((v) => v.name === pref) ? pref! : versions[0].name);
  const current = versions.find((v) => v.name === name) ?? versions[0];
  const html = useMemo(() => refs().sanitizeHtml(current.html), [current]);
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => host.current?.replaceChildren(html), [html]);
  return (
    <div className="mb-3">
      <div role="group" aria-label="Versão bíblica" className="mb-3 flex w-full overflow-hidden rounded-lg border border-border">
        {versions.map((v) => (
          <button
            key={v.name}
            type="button"
            aria-pressed={v.name === current.name}
            className={cn('min-h-8 flex-1 cursor-pointer px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-primary', v.name === current.name ? 'bg-primary text-primary-foreground' : 'bg-surface text-primary hover:bg-surface-2')}
            onClick={() => {
              setName(v.name);
              writeJson(PREFS_KEY, { ...readJson(PREFS_KEY, {}), version: v.name });
            }}
          >
            {v.name}
          </button>
        ))}
      </div>
      <div ref={host} className="ss-verse-text reading-text leading-relaxed" />
    </div>
  );
}

/** The side panel of the lesson: the study of a text (or the list of texts of a reading), with a stack for nested references. */
export function LessonPanel({
  books,
  stack,
  days,
  tabName,
  onOpen,
  onBack,
  onClose,
}: {
  books: BibleBook[];
  stack: PanelEntry[];
  days: Record<string, DayRead>;
  tabName: string;
  onOpen: (p: Passage) => void;
  onBack: () => void;
  onClose: () => void;
}) {
  const entry = stack[stack.length - 1];
  const body = useRef<HTMLDivElement>(null);
  const open = useMemo(
    () => (ref: string) => {
      const next = passageFromKey(ref) ?? passageFromRef(ref);
      if (next && books[next.bookIdx]) onOpen(next);
    },
    [books, onOpen],
  );
  useEffect(() => body.current?.scrollTo({ top: 0 }), [entry]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const versions = entry.attr ? versionsFor(days, entry.attr, entry.dayId ?? undefined) : [];
  const title = entry.label || entry.passages.map((p) => formatPassage(p, books)).join('; ');
  const origin = { source: 'escola-sabatina', context: tabName };
  const single = entry.passages.length === 1 ? entry.passages[0] : null;
  return (
    <SidePanel>
      <header className="flex items-center gap-2 border-b border-border px-3 py-2">
        {stack.length > 1 && (
          <Button variant="ghost" size="icon" aria-label="Voltar ao texto anterior" onClick={onBack}>
            <ArrowLeft />
          </Button>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted">Texto bíblico</p>
          <h2 className="truncate font-serif text-xl font-semibold">{title}</h2>
        </div>
        <Button variant="ghost" size="icon" aria-label="Fechar" onClick={onClose}>
          <X />
        </Button>
      </header>
      <div ref={body} data-keep-scroll="lesson" className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
        <StudyNavContext.Provider value={open}>
          {versions.length > 0 && <Versions versions={versions} />}
          {!entry.passages.length && <p className="text-muted">Não foi possível identificar esta referência.</p>}
          {single && (
            <>
              <QuickTools books={books} passage={single} origin={origin} />
              <PassageStudy key={`${single.bookIdx}.${single.chapter}.${single.verseStart}.${single.chapterEnd}.${single.verseEnd}`} books={books} passage={single} rememberTabs={stack.length === 1 ? 'lesson' : `lesson:${stack.length}`} />
            </>
          )}
          {entry.passages.length > 1 && (
            <div className="grid gap-4">
              <PracticeButton passages={entry.passages} label="Todos na prática livre" />
              {entry.passages.map((p) => {
                const first = books[p.bookIdx]?.chapters[p.chapter - 1]?.[p.verseStart - 1];
                const more = p.verseEnd !== p.verseStart || p.chapterEnd !== p.chapter;
                return (
                  <section key={`${p.bookIdx}.${p.chapter}.${p.verseStart}.${p.chapterEnd}.${p.verseEnd}`} className="rounded-xl border border-border p-3">
                    <h3 className="font-semibold">{formatPassage(p, books)}</h3>
                    {!versions.length && first && (
                      <p className="reading-text mb-2 mt-1 text-base text-muted">
                        {first}
                        {more ? ' …' : ''}
                      </p>
                    )}
                    <div className="flex flex-wrap items-start gap-1.5">
                      <Button size="sm" onClick={() => onOpen(p)}>
                        <Search aria-hidden /> Estudar
                      </Button>
                      <PracticeButton passages={[p]} label="Praticar" noCount />
                      <MemoButton books={books} passage={p} origin={origin} />
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </StudyNavContext.Provider>
      </div>
    </SidePanel>
  );
}
