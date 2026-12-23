import { describe, expect, it } from 'vitest';
import { bySubstance, substance, type LibraryBook } from './study-library';

describe('bySubstance', () => {
  const verse = 'Tem misericórdia de mim, ó Deus';
  const book = (id: string, ...texts: string[]): LibraryBook => ({ id, title: id, lineCount: texts.length, hits: texts.map((text, line) => ({ line, text })) });
  it('puts explanations before bare quotations', () => {
    const out = bySubstance([book('quote', 'misericórdia. Salmos 51:1.'), book('explains', 'de mim', 'Davi confessa a culpa e pede perdão sem desculpas')], (hit) => substance(hit.text, verse));
    expect(out.map((b) => b.id)).toEqual(['explains', 'quote']);
    expect(out[0].hits[0].line).toBe(1);
  });
});
