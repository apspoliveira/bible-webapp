import { loadGroups } from '@/lib/legacy';
import type { Passage } from '@/lib/passage';

/** The free-practice box that opens under a «Prática livre» button (src/js/inline-practice.js: one editor for every page). */
export interface PracticeBox extends HTMLElement {
  focusFirst(): void;
}

declare global {
  interface Window {
    FreePracticeLink?: {
      verseLines(passages: Passage[]): string[];
      verseKeys(passages: Passage[]): string[];
      openPassages(passages: Passage[], tabName?: string, origin?: PracticeSource): boolean;
    };
    InlinePractice?: {
      create(lines: string[], options: { openFull?: () => void; onState?: () => void; source?: PracticeSource }): PracticeBox;
      isDone(lines: string[]): boolean;
      toggle(button: HTMLElement, lines: string[], options: { openFull?: () => void; source?: PracticeSource }): unknown;
    };
  }
}

export interface PracticeSource {
  collection: string;
  id: string;
  references?: string[];
}

/** The Bible, the autocomplete and the two scripts the box needs (in this order: the box reads the autocomplete when it loads). */
export function loadPractice(): Promise<void> {
  return loadGroups(['bible', 'highlight', 'autocomplete', 'freePracticeLink', 'practiceSourceContext', 'inlinePractice']);
}

/** One line («João 3:16») per verse of the passages, in order, no repeats. Empty until the scripts load. */
export function linesOf(passages: Passage[]): string[] {
  return window.FreePracticeLink?.verseLines(passages) ?? [];
}

/** The Bible references found in a text (the same finder that makes the reference links). */
export function passagesInText(text: string, portuguese = false): Passage[] {
  const refs = window.BibleRefs as { linkify(t: string): string; linkifyPortuguese?(t: string): string } | undefined;
  if (!refs || !text) return [];
  const html = portuguese && refs.linkifyPortuguese ? refs.linkifyPortuguese(text) : refs.linkify(text);
  return passagesInHtml(html);
}

export function passagesInHtml(html: string): Passage[] {
  const out: Passage[] = [];
  for (const m of html.matchAll(/data-ref="([\d.]+)"/g)) {
    const n = m[1].split('.').map(Number);
    if (n.length >= 3 && !n.some(Number.isNaN)) out.push({ bookIdx: n[0], chapter: n[1], verseStart: n[2], chapterEnd: n[1], verseEnd: n[3] || n[2] });
  }
  return out;
}
