import { useCallback, useEffect, useRef, useState } from 'react';
import { defaultQuarterly, fetchApi, LANG, refs, type DayRead, type LessonData, type Quarterly, type QuarterlyData } from '@/lib/sabbath';

export interface LessonState {
  /** All editions and quarters (the language index). */
  index: Quarterly[] | null;
  quarterId: string | null;
  quarterly: QuarterlyData | null;
  lessonId: string | null;
  lesson: LessonData | null;
  days: Record<string, DayRead>;
  dayErrors: Record<string, true>;
  /** What is happening now (or went wrong); null when all is loaded. */
  status: { tone: 'info' | 'warning' | 'error'; text: string } | null;
  /** True until every day has been tried. */
  loadingDays: boolean;
  offline: boolean;
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Loads the quarters, the chosen quarter, the chosen lesson and then its days one at a time (the API resets
 * connections under parallel load), the day being read first.
 */
export function useLesson(initial: { quarterly: string | null; lesson: string | null }, firstDay: () => string | null) {
  const [state, setState] = useState<LessonState>({
    index: null, quarterId: null, quarterly: null, lessonId: null, lesson: null,
    days: {}, dayErrors: {}, status: { tone: 'info', text: 'A obter a lição desta semana…' }, loadingDays: true, offline: false,
  });
  const wanted = useRef(initial.lesson);
  const first = useRef(firstDay);
  useEffect(() => {
    first.current = firstDay;
  });
  const patch = useCallback((p: Partial<LessonState>) => setState((s) => ({ ...s, ...p })), []);

  // 1. the list of quarters
  useEffect(() => {
    let alive = true;
    fetchApi<Quarterly[]>(`${LANG}/quarterlies/index.json`).then(
      ({ data, offline }) => {
        if (!alive) return;
        const index = Array.isArray(data) ? data : [];
        const quarterId = index.some((q) => q.id === initial.quarterly) ? initial.quarterly : defaultQuarterly(index);
        if (!quarterId) return patch({ status: { tone: 'error', text: 'Sem trimestres.' } });
        patch({ index, quarterId, offline });
      },
      () => alive && patch({ status: { tone: 'error', text: 'Não foi possível obter a lista de lições da Escola Sabatina. É preciso ligação à Internet na primeira utilização.' } }),
    );
    return () => {
      alive = false;
    };
    // once per visit; the address only seeds the first choice
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, []);

  // 2. the chosen quarter → its lesson
  const quarterId = state.quarterId;
  useEffect(() => {
    if (!quarterId) return;
    let alive = true;
    patch({ status: { tone: 'info', text: 'A obter o trimestre…' } });
    fetchApi<QuarterlyData>(`${LANG}/quarterlies/${quarterId}/index.json`).then(
      ({ data, offline }) => {
        if (!alive) return;
        const lessons = data.lessons ?? [];
        const lesson = lessons.find((l) => l.id === wanted.current) ?? refs().findCurrent(lessons, new Date());
        wanted.current = null;
        if (!lesson) return patch({ status: { tone: 'error', text: 'Trimestre sem lições.' } });
        patch({ quarterly: data, lessonId: lesson.id, offline });
      },
      () => alive && patch({ status: { tone: 'error', text: 'Não foi possível obter o trimestre. Verifique a ligação à Internet e recarregue a página.' } }),
    );
    return () => {
      alive = false;
    };
  }, [quarterId, patch]);

  // 3. the chosen lesson → its days
  const lessonId = state.lessonId;
  const quarterRef = useRef(quarterId);
  useEffect(() => {
    quarterRef.current = quarterId;
  }, [quarterId]);
  const token = useRef(0);
  const loadDay = useCallback(async (path: string, id: string, mine: number): Promise<boolean> => {
    try {
      const { data, offline } = await fetchApi<DayRead>(`${path}/days/${id}/read/index.json`);
      if (mine !== token.current) return true;
      setState((s) => {
        const { [id]: _gone, ...errors } = s.dayErrors;
        return { ...s, days: { ...s.days, [id]: data }, dayErrors: errors, offline: s.offline || offline };
      });
      return true;
    } catch {
      if (mine === token.current) setState((s) => ({ ...s, dayErrors: { ...s.dayErrors, [id]: true } }));
      return false;
    }
  }, []);

  useEffect(() => {
    if (!lessonId || !quarterRef.current) return;
    const mine = ++token.current;
    setState((s) => ({ ...s, lesson: null, days: {}, dayErrors: {}, loadingDays: true, status: { tone: 'info', text: 'A obter a lição…' } }));
    (async () => {
      let lesson: LessonData;
      try {
        const got = await fetchApi<LessonData>(`${LANG}/quarterlies/${quarterRef.current}/lessons/${lessonId}/index.json`);
        lesson = got.data;
        if (mine === token.current && got.offline) patch({ offline: true });
      } catch {
        if (mine === token.current) patch({ status: { tone: 'error', text: 'Não foi possível obter a lição. Verifique a ligação à Internet e recarregue a página.' }, loadingDays: false });
        return;
      }
      if (mine !== token.current) return;
      patch({ lesson });
      const ids = (lesson.days ?? []).map((d) => d.id);
      // the teacher comments are not in every edition (Portugal's has none) nor yet in every week: use the Brazilian Portuguese
      // ones, else the English ones (marked as such), added once they arrive
      if (!lesson.days?.some((d) => d.id === 'teacher-comments')) {
        const index = lesson.lesson.index;
        const quarter = (quarterRef.current ?? "").slice(0, 7); // "2026-04-pt" → "2026-04": the other languages have no edition suffix
        void (async () => {
          for (const lang of [LANG, 'en']) {
            const path = `${lang}/quarterlies/${quarter}/lessons/${lessonId}/index.json`;
            if (path === `${LANG}/quarterlies/${quarterRef.current}/lessons/${lessonId}/index.json`) continue;
            const extra = await fetchApi<LessonData>(path).then((r) => r.data.days?.find((d) => d.id === 'teacher-comments'), () => undefined);
            if (mine !== token.current) return;
            if (!extra) continue;
            const day = lang === 'en' ? { ...extra, title: `${extra.title} (em inglês)` } : extra;
            setState((st) => (st.lesson?.lesson.index === index && !st.lesson.days.some((d) => d.id === day.id) ? { ...st, lesson: { ...st.lesson, days: [...st.lesson.days, day] } } : st));
            await loadDay(day.path?.replace(/\/days\/[^/]+$/, '') ?? lesson.lesson.path, day.id, mine);
            return;
          }
        })();
      }
      const base = (id: string) => lesson.days.find((d) => d.id === id)?.path?.replace(/\/days\/[^/]+$/, '') ?? lesson.lesson.path;
      const open = first.current();
      const order = open && ids.includes(open) ? [open, ...ids.filter((id) => id !== open)] : ids;
      const failed: string[] = [];
      let done = 0;
      for (const id of order) {
        if (!(await loadDay(base(id), id, mine))) failed.push(id);
        if (mine !== token.current) return;
        patch({ status: ++done < order.length ? { tone: 'info', text: `A obter os dias da lição… (${done}/${order.length})` } : null });
      }
      // the API resets connections now and then: a second round for the failed days after a short pause
      if (failed.length) {
        await delay(3000);
        for (const id of failed) await loadDay(base(id), id, mine);
        if (mine !== token.current) return;
      }
      setState((s) => {
        const n = Object.keys(s.dayErrors).length;
        const status = n
          ? { tone: 'warning' as const, text: `${n} dia(s) não foram obtidos. Abra o dia para tentar novamente.` }
          : s.offline
            ? { tone: 'warning' as const, text: 'Sem ligação ao servidor: a mostrar a cópia guardada neste navegador.' }
            : null;
        return { ...s, loadingDays: false, status };
      });
    })();
  }, [lessonId, loadDay, patch]);

  const retryDay = useCallback(
    (id: string) => {
      const path = state.lesson?.days.find((d) => d.id === id)?.path?.replace(/\/days\/[^/]+$/, '') ?? state.lesson?.lesson.path;
      if (!path) return;
      setState((s) => {
        const { [id]: _gone, ...errors } = s.dayErrors;
        return { ...s, dayErrors: errors };
      });
      void loadDay(path, id, token.current);
    },
    [state.lesson, loadDay],
  );

  const pickQuarter = useCallback((id: string) => setState((s) => ({ ...s, quarterId: id, quarterly: null, lessonId: null, lesson: null, days: {} })), []);
  const pickLesson = useCallback((id: string) => setState((s) => ({ ...s, lessonId: id })), []);
  return { state, pickQuarter, pickLesson, retryDay };
}
