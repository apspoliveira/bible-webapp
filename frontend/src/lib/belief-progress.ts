/** What has been done with each of the 28 beliefs: marked as studied by the reader, key texts typed to the end. */
const KEY = 'beliefs.progress.v1';

export interface BeliefMarks {
  studied?: number;
  practised?: number;
}
export type BeliefProgress = Record<number, BeliefMarks>;

export function readProgress(): BeliefProgress {
  try {
    return (JSON.parse(localStorage.getItem(KEY) || '{}') as BeliefProgress) || {};
  } catch {
    return {};
  }
}

/** Sets or removes one mark; returns the whole progress. A mark already there keeps its first date. */
export function setMark(n: number, mark: keyof BeliefMarks, on: boolean, now = Date.now()): BeliefProgress {
  const all = readProgress();
  const marks = { ...all[n] };
  if (on) marks[mark] ??= now;
  else delete marks[mark];
  all[n] = marks;
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* the page still works; the mark is just not kept */
  }
  return all;
}

/** The first belief not yet studied, or undefined when all are. */
export function nextToStudy(progress: BeliefProgress, numbers: number[]): number | undefined {
  return numbers.find((n) => !progress[n]?.studied);
}
