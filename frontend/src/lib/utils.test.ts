import { describe, expect, it } from 'vitest';
import { cn, csvField, formatNumber, normalize, safeFileName } from './utils';

describe('utils', () => {
  it('cn merges Tailwind classes, the last one wins', () => {
    expect(cn('p-2', 'p-4', { hidden: false }, 'text-sm')).toBe('p-4 text-sm');
  });

  it('formatNumber uses Portuguese grouping', () => {
    expect(formatNumber(1234567).replace(/\s| /g, ' ')).toBe('1 234 567');
  });

  it('normalize drops accents and case', () => {
    expect(normalize('Fé Em Jesús')).toBe('fe em jesus');
  });

  it('csvField quotes and escapes quotes', () => {
    expect(csvField('a "b"')).toBe('"a ""b"""');
    expect(csvField(3)).toBe('"3"');
  });

  it('safeFileName replaces reserved characters and trailing dots', () => {
    expect(safeFileName('João 3:16-21')).toBe('joão 3-16-21');
    expect(safeFileName('a/b\\c?d*')).toBe('a-b-c-d-');
    expect(safeFileName('nome. ')).toBe('nome');
    expect(safeFileName('x\u0001y')).toBe('x-y');
  });
});
