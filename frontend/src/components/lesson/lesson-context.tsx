import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { BibleBook } from '@/lib/legacy';
import type { Passage } from '@/lib/passage';
import { answerKey, readStudy, saveStudy, type DayRead, type LessonData, type LessonStudy, type Quarterly } from '@/lib/sabbath';

export interface LessonCtx {
  books: BibleBook[];
  quarterly: Quarterly;
  data: LessonData;
  days: Record<string, DayRead>;
  dayErrors: Record<string, true>;
  study: LessonStudy;
  retryDay: (id: string) => void;
  /** Opens the study panel: `attr`/`dayId` let it show the lesson's own ARC/NVI text; `nested` keeps the previous text under «Voltar». */
  open: (passages: Passage[], label?: string, attr?: string | null, dayId?: string | null, nested?: boolean) => void;
  /** Goes to a tab ('overview', 'deep' or a day), optionally to a question or (deep) one day's analysis. */
  select: (id: string, focusQuestion?: number | null, deepScope?: string) => void;
  saveAnswer: (dayId: string, i: number, value: string) => void;
  saveNote: (dayId: string, value: string) => void;
  saveGeneral: (value: string) => void;
  setRead: (dayId: string, on: boolean) => void;
}

const Ctx = createContext<LessonCtx | null>(null);
export const LessonProvider = Ctx.Provider;
export function useLessonCtx(): LessonCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('LessonProvider em falta');
  return c;
}

/**
 * What the person wrote for one lesson. Typing is saved after a short pause (the study of a whole quarter sits in
 * one stored object); what is pending is saved when the lesson changes or the page closes.
 */
export function useStudy(lessonIndex: string | null) {
  const [study, setStudy] = useState<LessonStudy>(() => (lessonIndex ? readStudy(lessonIndex) : { read: {}, answers: {}, notes: {}, general: '' }));
  const [failed, setFailed] = useState(false);
  const current = useRef(study);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const pending = useRef(new Map<string, (s: LessonStudy) => void>());
  const key = useRef(lessonIndex);

  const flush = useCallback(() => {
    const k = key.current;
    if (!k || !pending.current.size) return;
    for (const t of timers.current.values()) clearTimeout(t);
    timers.current.clear();
    const next = structuredClone(current.current);
    for (const mutate of pending.current.values()) mutate(next);
    pending.current.clear();
    current.current = next;
    setFailed(!saveStudy(k, next));
    setStudy(next);
  }, []);

  useEffect(() => {
    flush();
    key.current = lessonIndex;
    const fresh = lessonIndex ? readStudy(lessonIndex) : { read: {}, answers: {}, notes: {}, general: '' };
    current.current = fresh;
    setStudy(fresh);
    return flush;
  }, [lessonIndex, flush]);

  useEffect(() => {
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, [flush]);

  const later = useCallback(
    (id: string, mutate: (s: LessonStudy) => void) => {
      pending.current.set(id, mutate);
      clearTimeout(timers.current.get(id));
      timers.current.set(
        id,
        setTimeout(() => {
          timers.current.delete(id);
          const m = pending.current.get(id);
          pending.current.delete(id);
          const k = key.current;
          if (!m || !k) return;
          const next = structuredClone(current.current);
          m(next);
          current.current = next;
          setFailed(!saveStudy(k, next));
          setStudy(next);
        }, 400),
      );
    },
    [],
  );
  const now = useCallback((mutate: (s: LessonStudy) => void) => {
    const k = key.current;
    if (!k) return;
    const next = structuredClone(current.current);
    mutate(next);
    current.current = next;
    setFailed(!saveStudy(k, next));
    setStudy(next);
  }, []);

  return {
    study,
    /** True when the browser refused to save (storage full or blocked). */
    failed,
    saveAnswer: useCallback((dayId: string, i: number, value: string) => later(`a${answerKey(dayId, i)}`, (s) => void (s.answers[answerKey(dayId, i)] = value)), [later]),
    saveNote: useCallback((dayId: string, value: string) => later(`n${dayId}`, (s) => void (s.notes[dayId] = value)), [later]),
    saveGeneral: useCallback((value: string) => later('general', (s) => void (s.general = value)), [later]),
    setRead: useCallback((dayId: string, on: boolean) => now((s) => (on ? void (s.read[dayId] = Date.now()) : void delete s.read[dayId])), [now]),
  };
}
