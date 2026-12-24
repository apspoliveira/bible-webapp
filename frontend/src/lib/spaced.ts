import type { StatusInput } from '@/lib/memo-status';

/** Days to wait after the 1st, 2nd, 3rd… review before the verse is due again (Leitner boxes). The first review is due at once. */
export const INTERVAL_DAYS = [0, 1, 3, 7, 14, 30, 60, 120];
/** New verses (never reviewed) offered per day, so a long list does not bury the ones that are slipping. */
export const NEW_PER_DAY = 5;
const DAY = 86_400_000;

export interface SpacedItem extends StatusInput {
  key: string;
}

const dayStart = (time: number) => {
  const d = new Date(time);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

/** Start of the day the verse is next due (0 = now, a new verse); null when it is marked as learned by heart. */
export function dueDay(item: StatusInput): number | null {
  if (item.mastered) return null;
  if (!item.lastReviewedAt) return 0;
  const days = INTERVAL_DAYS[Math.min(item.reviewCount ?? 0, INTERVAL_DAYS.length - 1)];
  return dayStart(item.lastReviewedAt) + days * DAY;
}

/** The verses to review today: those due, the most overdue first, and at most `newPerDay` that were never reviewed. */
export function dueToday<T extends SpacedItem>(items: T[], now = Date.now(), newPerDay = NEW_PER_DAY): T[] {
  const today = dayStart(now);
  const due = items
    .map((item) => ({ item, day: dueDay(item) }))
    .filter((x): x is { item: T; day: number } => x.day !== null && x.day <= today)
    // verses already being learned come first (the most overdue at the top), the new ones after them
    .sort((a, b) => (a.item.lastReviewedAt ? a.day : Number.MAX_SAFE_INTEGER) - (b.item.lastReviewedAt ? b.day : Number.MAX_SAFE_INTEGER));
  let fresh = 0;
  return due.filter(({ item }) => item.lastReviewedAt || fresh++ < newPerDay).map(({ item }) => item);
}

/** «hoje», «amanhã» or «em N dias» for the next review of a verse; '' when it is learned by heart. */
export function nextReviewLabel(item: StatusInput, now = Date.now()): string {
  const day = dueDay(item);
  if (day === null) return '';
  const diff = Math.round((day - dayStart(now)) / DAY);
  if (diff <= 0) return diff < 0 ? `em atraso há ${-diff} dia(s)` : 'para rever hoje';
  return diff === 1 ? 'próxima revisão amanhã' : `próxima revisão em ${diff} dias`;
}
