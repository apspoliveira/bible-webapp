/** One state per verse of the memorization list, the same in the list, the day plan and the free practice:
 *  new (never reviewed), learning (reviewed at least once) and mastered («gravado na mente», marked by the person). */
export type MemoStatus = 'new' | 'learning' | 'mastered';

export interface StatusInput {
  mastered?: boolean;
  reviewCount?: number;
  lastReviewedAt?: number | null;
}

export const STATUS_LABEL: Record<MemoStatus, string> = { new: 'Novo', learning: 'A aprender', mastered: 'Gravado' };

/** Badge colours by role: neutral for new, gold (practice) while learning, green once mastered. */
export const STATUS_STYLE: Record<MemoStatus, string> = {
  new: 'bg-surface-2 text-muted',
  learning: 'bg-accent-soft text-accent-text',
  mastered: 'bg-success-soft text-success',
};

export function statusOf(item: StatusInput): MemoStatus {
  if (item.mastered) return 'mastered';
  return (item.reviewCount ?? 0) > 0 || item.lastReviewedAt ? 'learning' : 'new';
}

export function countByStatus(items: StatusInput[]): Record<MemoStatus, number> {
  const out: Record<MemoStatus, number> = { new: 0, learning: 0, mastered: 0 };
  for (const item of items) out[statusOf(item)]++;
  return out;
}
