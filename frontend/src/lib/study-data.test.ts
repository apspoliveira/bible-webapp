import { summariseTsk, type TskEntry } from './study-data';

const e = (ref: TskEntry['ref']): TskEntry => ({ ref, name: ref.join(':'), text: '' });

describe('summariseTsk', () => {
  it('counts targets shared by several verses, most cited first', () => {
    const a = e([1, 1, 1, 1]);
    const b = e([2, 2, 2, 2]);
    const c = e([3, 3, 3, 3]);
    const s = summariseTsk([[a, b], [b, c], [b, a]]);
    expect(s.all).toHaveLength(3);
    expect(s.strong.map((x) => [x.entry.name, x.count])).toEqual([['2:2:2:2', 3], ['1:1:1:1', 2]]);
  });
  it('gives nothing for no verses', () => expect(summariseTsk([])).toEqual({ all: [], strong: [] }));
});

import { bookHref, refRanges, verseKeys } from './study-library';

describe('study library', () => {
  it('joins consecutive verses into ranges', () => {
    expect(refRanges(['1.2.5', '1.2.3', '1.2.4', '1.2.9', '0.1.1', 'x.y.z'])).toEqual([
      { bookIdx: 0, chapter: 1, verseStart: 1, chapterEnd: 1, verseEnd: 1 },
      { bookIdx: 1, chapter: 2, verseStart: 3, chapterEnd: 2, verseEnd: 5 },
      { bookIdx: 1, chapter: 2, verseStart: 9, chapterEnd: 2, verseEnd: 9 },
    ]);
  });
  it('makes verse keys without repeats', () => {
    expect(verseKeys([{ bookIdx: 1, chapter: 2, verse: 3 }, { bookIdx: 1, chapter: 2, verse: 3 }])).toEqual(['1.2.3']);
  });
  it('builds reader links', () => {
    expect(bookHref('study', 'a b', 7)).toBe('/biblioteca/ler?studyBook=a%20b&sourceLine=7');
    expect(bookHref('prophecy', 'x', 1)).toBe('/biblioteca/ler?collection=prophecy&studyBook=x&sourceLine=1');
  });
});

import { passagesInHtml } from './free-practice';

describe('passagesInHtml', () => {
  it('reads the references of the links', () => {
    expect(passagesInHtml('<a class="ref" data-ref="42.3.16.16">x</a> e <a data-ref="0.1.1.3">y</a> <a data-ref="a.b">z</a>')).toEqual([
      { bookIdx: 42, chapter: 3, verseStart: 16, chapterEnd: 3, verseEnd: 16 },
      { bookIdx: 0, chapter: 1, verseStart: 1, chapterEnd: 1, verseEnd: 3 },
    ]);
  });
});
