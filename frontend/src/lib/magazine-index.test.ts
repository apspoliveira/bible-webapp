import { describe, expect, it } from 'vitest';
import { matches, searchable, type MagazineIndex } from './magazine-index';

const index: MagazineIndex = {
  themes: ['Sábado'],
  magazines: [{ name: 'A', issues: 1, articles: 1, from: 2020, to: 2020 }],
  issues: [['magazine-a', 'A 1', 0, 2020]],
  articles: [[0, 0, 'O descanso do Sábado', 'João Silva', 2020, [0]]],
};
const text = searchable(index)[0];
const find = (query: string, magazine = -1, year = 0) => matches(index, index.articles[0], text, { query, magazine, year });

describe('magazine index search', () => {
  it('ignores accents and capitals and wants every word', () => {
    expect(find('SABADO joao')).toBe(true);
    expect(find('sábado criação')).toBe(false);
    expect(find('')).toBe(true);
  });
  it('filters by magazine and year', () => {
    expect(find('', 1)).toBe(false);
    expect(find('', 0, 2019)).toBe(false);
    expect(find('', 0, 2020)).toBe(true);
  });
});
