import { useEffect, useRef, type ReactNode } from 'react';
import type { PracticeSource } from '@/lib/free-practice';
import type { Passage } from '@/lib/passage';
import { fetchApi } from '@/lib/sabbath';
import './study.css';
import './lesson.css';

/**
 * The lesson analysis that is still the plain-JS `sabbath-school-study.js` (the text under each paragraph, the
 * videos of a day, the whole-lesson study). React gives it a place in the page and the data; the script builds
 * what is inside. Its Bootstrap class names are styled in lesson.css.
 */
export interface SabbathStudyApi {
  engineWith(infos: unknown[]): Promise<unknown>;
  paragraphInfo(node: HTMLElement, root?: HTMLElement): unknown;
  lessonParagraphs(root: HTMLElement): HTMLElement[];
  dayBackground(root: HTMLElement): string;
  dayCited(root: HTMLElement): unknown;
  getWeights(): Record<string, number>;
  setWeights(w: Record<string, number>): void;
  defaultWeights: Record<string, number>;
  pool: number;
  dayRelations(day: { root: HTMLElement; passages: Passage[]; label: string }): Promise<Record<string, { kind: 'cited' | 'para' | 'tsk'; label: string }>>;
  renderLesson(container: HTMLElement, input: Record<string, unknown>): void;
  findVideos(input: { lesson: number; quarter: number; year: number; titles: string[] }): Promise<unknown>;
  setPractice(fn: (passages: Passage[], button?: HTMLElement, origin?: PracticeSource) => unknown): void;
}
declare global {
  interface Window {
    SabbathStudy?: SabbathStudyApi;
    SabbathBibleSearch?: { highlight(text: string, matched: string[]): string };
  }
}

/** Puts a DOM node built outside React in the page and keeps it there. */
export function Mounted({ node, className, onClick }: { node: HTMLElement; className?: string; onClick?: (event: MouseEvent) => void }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    el.replaceChildren(node);
    if (!onClick) return;
    el.addEventListener('click', onClick);
    return () => el.removeEventListener('click', onClick);
  }, [node, onClick]);
  return <div ref={host} className={className} />;
}

/** A box the legacy script fills; `build` runs again when `deps` change. */
export function LegacyBox({ build, deps, className }: { build: (box: HTMLDivElement) => void | (() => void); deps: readonly unknown[]; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    box.replaceChildren();
    return build(box);
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- `deps` is the list the caller chose
  }, deps);
  return <div ref={ref} className={className} />;
}

export function Frame({ children }: { children: ReactNode }) {
  return <div className="ss-legacy">{children}</div>;
}

/** English title of the lesson (for the video search), from the English edition of the same quarter. */
export async function lessonVideos(quarterId: string, lessonId: string, ptTitle: string) {
  const base = quarterId.slice(0, 7);
  const enTitle = await fetchApi<{ lessons?: { id: string; title: string }[] }>(`en/quarterlies/${base}/index.json`).then(
    ({ data }) => data.lessons?.find((l) => l.id === lessonId)?.title ?? null,
    () => null,
  );
  return window.SabbathStudy!.findVideos({
    lesson: Number(lessonId),
    quarter: Number(base.slice(5, 7)),
    year: Number(base.slice(0, 4)),
    titles: [ptTitle, ...(enTitle ? [enTitle] : [])],
  });
}

/** Free practice from a button: the box opens under it; with no button, the full practice page opens. */
export function openFreePractice(tabName: string) {
  return (passages: Passage[], button?: HTMLElement, origin?: PracticeSource) => {
    const link = window.FreePracticeLink;
    const openFull = () => link?.openPassages(passages, tabName, origin);
    if (button && window.InlinePractice && link) return window.InlinePractice.toggle(button, link.verseLines(passages), { openFull, source: origin });
    return openFull();
  };
}
