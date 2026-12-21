import { describe, expect, it } from 'vitest';
import { countByStatus, statusOf } from './memo-status';

describe('memo status', () => {
  it('is new until reviewed, learning after, mastered when marked', () => {
    expect(statusOf({})).toBe('new');
    expect(statusOf({ reviewCount: 0, lastReviewedAt: null })).toBe('new');
    expect(statusOf({ reviewCount: 2 })).toBe('learning');
    expect(statusOf({ lastReviewedAt: 5 })).toBe('learning');
    expect(statusOf({ reviewCount: 9, mastered: true })).toBe('mastered');
  });

  it('counts each state', () => {
    expect(countByStatus([{}, { reviewCount: 1 }, { mastered: true }, {}])).toEqual({ new: 2, learning: 1, mastered: 1 });
  });
});
