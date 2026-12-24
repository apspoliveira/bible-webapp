import { describe, expect, it } from 'vitest';
import { dueDay, dueToday, nextReviewLabel } from './spaced';

const DAY = 86_400_000;
const noon = new Date(2026, 11, 22, 12).getTime();
const item = (key: string, reviewCount: number, daysAgo: number | null, extra = {}) => ({ key, reviewCount, lastReviewedAt: daysAgo === null ? null : noon - daysAgo * DAY, ...extra });

describe('spaced repetition', () => {
  it('a new verse is due at once; a mastered one never', () => {
    expect(dueDay({ reviewCount: 0, lastReviewedAt: null })).toBe(0);
    expect(dueDay({ mastered: true, reviewCount: 9, lastReviewedAt: noon })).toBeNull();
  });
  it('waits 1, 3, 7… days after each review', () => {
    const items = [item('a', 1, 0), item('b', 1, 1), item('c', 2, 2), item('d', 2, 3), item('e', 3, 6), item('f', 3, 7)];
    expect(dueToday(items, noon).map((i) => i.key)).toEqual(['b', 'd', 'f']);
  });
  it('puts the most overdue first and caps the new ones', () => {
    const items = [item('x', 1, 2), item('y', 2, 20), ...Array.from({ length: 8 }, (_, i) => item(`n${i}`, 0, null))];
    const due = dueToday(items, noon, 3).map((i) => i.key);
    expect(due.slice(0, 2)).toEqual(['y', 'x']);
    expect(due.filter((k) => k.startsWith('n'))).toHaveLength(3);
  });
  it('says when the next review is', () => {
    expect(nextReviewLabel(item('a', 1, 0), noon)).toBe('próxima revisão amanhã');
    expect(nextReviewLabel(item('a', 2, 0), noon)).toBe('próxima revisão em 3 dias');
    expect(nextReviewLabel(item('a', 1, 4), noon)).toBe('em atraso há 3 dia(s)');
    expect(nextReviewLabel({ mastered: true }, noon)).toBe('');
  });
});
