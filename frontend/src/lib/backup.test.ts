import { beforeEach, describe, expect, it } from 'vitest';
import { createBackup, parseBackup, readStorage, restoreBackup } from './backup';

describe('backup', () => {
  beforeEach(() => localStorage.clear());

  it('keeps the data, leaves the caches out and restores over it', async () => {
    localStorage.setItem('studyTreasures.v1', '[1]');
    localStorage.setItem('sabbathSchool.cache.v1:x', 'cache');
    localStorage.setItem('bibleTranslationCache.v1', 'cache');
    expect(readStorage()).toEqual({ 'studyTreasures.v1': '[1]' });
    const file = JSON.stringify(await createBackup());
    localStorage.setItem('studyTreasures.v1', '[]');
    localStorage.setItem('other', 'stays');
    await restoreBackup(parseBackup(file));
    expect(localStorage.getItem('studyTreasures.v1')).toBe('[1]');
    expect(localStorage.getItem('other')).toBe('stays');
  });

  it('refuses other files', () => {
    expect(() => parseBackup('nada')).toThrow();
    expect(() => parseBackup('{"a":1}')).toThrow('não é uma cópia');
  });
});
