import { isActive, navGroups, shellHref, toolUrl } from './navigation';
import { parsePassage } from './palette';
import { rootUrl } from './shared-data';

const page = (path: string): string => new URL(path, rootUrl).href;
const items = navGroups(false).flatMap((group) => group.items);

describe('Navegação', () => {
  // Every destination in the menu of index.html (GROUPS in src/js/app-shell.js).
  const indexPages = [
    'index.html', 'escola-sabatina.html', 'biblia.html', 'crossrefs.html', 'daily-crossrefs.html', 'tcr-chain.html', 'commentary.html',
    'commentary-ranking.html', 'study-library.html', 'transcricoes.html', 'mark-bible.html', 'highlight-ranking.html',
    ...['sabbath', 'prophecy', 'magazine', 'dissertation', 'literature', 'youtube', 'poetry', 'music']
      .map((name) => 'study-library.html?collection=' + name),
  ];

  it('offers everything index.html does', () => {
    for (const path of indexPages) {
      const href = shellHref(page(path));
      expect(items.filter((item) => item.href === href), path).toHaveLength(1);
    }
  });

  it('marks only the open page as active', () => {
    for (const item of items) expect(items.filter((other) => isActive(other, item.href))).toEqual([item]);
    expect(items.filter((item) => isActive(item, ''))).toEqual([]);
  });

  it('keeps the parameters of a page both ways', () => {
    const href = shellHref(page('study-library.html?collection=prophecy&studyBook=gc&sourceLine=40'))!;
    expect(href).toBe('?abrir=study-library&collection=prophecy&studyBook=gc&sourceLine=40');
    expect(toolUrl(href)).toBe(page('study-library.html?collection=prophecy&studyBook=gc&sourceLine=40'));
    expect(shellHref(page('commentary.html?book=john&verse=3'))).toBe('?view=comentario&book=john&verse=3');
    expect(shellHref(page('daily-crossrefs.html?book=1'))).toBe('?abrir=daily-crossrefs&book=1');
  });

  it('opens only known pages of this application', () => {
    expect(toolUrl('?abrir=https://example.com/x')).toBeNull();
    expect(toolUrl('?abrir=../index')).toBeNull();
    expect(shellHref('https://example.com/index.html')).toBeNull();
    expect(shellHref(page('app/index.html'))).toBeNull();
  });

  it('leaves out of Android what needs the local server', () => {
    const titles = navGroups(true).flatMap((group) => group.items.map((item) => item.title));
    expect(titles).not.toContain('Importar transcrições');
    expect(titles).toHaveLength(items.length - 1);
  });

  it('reads passages', () => {
    const verses = Array.from({ length: 3 }, () => Array.from({ length: 20 }, () => 'texto'));
    const books = [{ name: 'Jó', abbrev: 'jó', chapters: verses }, { name: 'João', abbrev: 'jo', chapters: verses }];
    expect(parsePassage('João 3:16', books)).toEqual({ book: 1, chapter: 3, verse: 16, label: 'João 3:16' });
    expect(parsePassage('jó 2', books)).toEqual({ book: 0, chapter: 2, verse: null, label: 'Jó 2' });
    expect(parsePassage('João 3:99', books)).toBeNull();
    expect(parsePassage('revistas', books)).toBeNull();
  });
});
