import { TestBed } from '@angular/core/testing';
import { App, normalize, validateBook } from './app';

describe('Leitura dos livros', () => {
  const book = {
    version: 1,
    id: 'egw-test',
    title: 'Livro',
    lines: ['introdução', 'capítulo', 'texto'],
    sections: [{ title: 'Introdução', start: 0 }, { title: 'Capítulo 1', start: 1 }],
    pdf: { emptyPages: [2] },
  };

  it('finds chapter and book titles without requiring accents or matching case', () => {
    expect(normalize('Capítulo').includes(normalize('capitulo'))).toBe(true);
  });

  it('accepts a valid book and preserves section boundaries', () => {
    expect(validateBook(book, 'egw-test').sections[1].start).toBe(1);
  });

  it('rejects incorrect identities, invalid section order and invalid PDF metadata', () => {
    expect(() => validateBook(book, 'other')).toThrow();
    expect(() => validateBook({ ...book, sections: [{ title: 'Bad', start: 2 }] }, book.id)).toThrow();
    expect(() => validateBook({ ...book, pdf: { emptyPages: [0] } }, book.id)).toThrow();
  });

  it('keeps the selected catalogue entry in sync with the loaded book', async () => {
    window.STUDY_BOOKS = [
      { id: 'egw-test', title: 'Livro', collection: 'prophecy' },
      { id: 'egw-other', title: 'Outro', collection: 'prophecy' },
    ];
    window.StudyBookPaths = { path: (id) => id + '.json' };
    const fetchMock = vi.spyOn(window, 'fetch').mockResolvedValue(new Response(JSON.stringify(book)));
    try {
      await TestBed.configureTestingModule({ imports: [App] }).compileComponents();
      const fixture = TestBed.createComponent(App);
      fixture.detectChanges();
      await vi.waitFor(() => {
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelectorAll('.section-button').length).toBe(2);
      });
      const select = fixture.nativeElement.querySelector('#book') as HTMLSelectElement;
      expect(select.value).toBe('egw-test');
      fixture.destroy();
    } finally {
      fetchMock.mockRestore();
      delete window.STUDY_BOOKS;
      delete window.StudyBookPaths;
    }
  });

  it('keeps local GRI articles readable in magazines without the external index panel', async () => {
    history.replaceState({}, '', '?collection=magazine&studyBook=magazine-grisda-artigos');
    window.STUDY_BOOKS = [];
    window.StudyBookPaths = { path: (id) => id + '.json' };
    const gri = { ...book, id: 'magazine-grisda-artigos', title: 'GRI — Artigos' };
    vi.spyOn(window, 'fetch').mockImplementation(async (url) =>
      new Response(JSON.stringify(String(url).endsWith('/magazines')
        ? [{ id: gri.id, title: gri.title, magazine: 'GRI', language: 'eng' }]
        : gri)));
    try {
      await TestBed.configureTestingModule({ imports: [App] }).compileComponents();
      const fixture = TestBed.createComponent(App);
      await vi.waitFor(() => {
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.book-title')?.textContent).toContain('GRI — Artigos');
      });
      expect(fixture.nativeElement.querySelector('grisda-articles')).toBeNull();
      expect(fixture.nativeElement.querySelector('.intro').textContent).not.toContain('Abrir o catálogo original');
      fixture.destroy();
    } finally {
      vi.restoreAllMocks();
      delete window.STUDY_BOOKS;
      delete window.StudyBookPaths;
      history.replaceState({}, '', location.pathname);
    }
  });

  it('restores and updates shared reading progress without losing other books', async () => {
    window.STUDY_BOOKS = [{ id: book.id, title: book.title, collection: 'prophecy' }];
    window.StudyBookPaths = { path: (id) => id + '.json' };
    vi.spyOn(window, 'fetch').mockResolvedValue(new Response(JSON.stringify(book)));
    let stored = JSON.stringify({ _lastBookId: book.id, [book.id]: { section: 1, page: 0 }, other: { section: 4, page: 2 } });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation((key) => key === 'studyReadingProgress.v1' ? stored : null);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key, value) => {
      if (key === 'studyReadingProgress.v1') stored = value;
    });
    try {
      await TestBed.configureTestingModule({ imports: [App] }).compileComponents();
      const fixture = TestBed.createComponent(App);
      await vi.waitFor(() => {
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('#readingTitle')?.textContent).toContain('Capítulo 1');
      });
      (fixture.nativeElement.querySelector('.section-button') as HTMLButtonElement).click();
      fixture.detectChanges();
      const saved = JSON.parse(stored);
      expect(saved[book.id].section).toBe(0);
      expect(saved[book.id].sectionTitle).toBe('Introdução');
      expect(saved._lastBookId).toBe(book.id);
      expect(saved.other).toEqual({ section: 4, page: 2 });
      fixture.destroy();
    } finally {
      vi.restoreAllMocks();
      delete window.STUDY_BOOKS;
      delete window.StudyBookPaths;
    }
  });

  it('does not overwrite invalid saved progress', async () => {
    window.STUDY_BOOKS = [{ id: book.id, title: book.title, collection: 'prophecy' }];
    window.StudyBookPaths = { path: (id) => id + '.json' };
    vi.spyOn(window, 'fetch').mockResolvedValue(new Response(JSON.stringify(book)));
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation((key) => key === 'studyReadingProgress.v1' ? '{broken' : null);
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {});
    try {
      await TestBed.configureTestingModule({ imports: [App] }).compileComponents();
      const fixture = TestBed.createComponent(App);
      await vi.waitFor(() => {
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.section-button')).toBeTruthy();
      });
      expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('dados existentes foram preservados');
      expect(write).not.toHaveBeenCalledWith('studyReadingProgress.v1', expect.anything());
      fixture.destroy();
    } finally {
      vi.restoreAllMocks();
      delete window.STUDY_BOOKS;
      delete window.StudyBookPaths;
    }
  });

  it('restores the saved part within a section', async () => {
    const longBook = { ...book, lines: Array.from({ length: 85 }, (_, i) => 'linha ' + i),
      sections: [{ title: 'Capítulo longo', start: 0 }] };
    window.STUDY_BOOKS = [{ id: book.id, title: book.title, collection: 'prophecy' }];
    window.StudyBookPaths = { path: (id) => id + '.json' };
    vi.spyOn(window, 'fetch').mockImplementation(async () => new Response(JSON.stringify(longBook)));
    let stored = '{}';
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation((key) => key === 'studyReadingProgress.v1' ? stored : null);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key, value) => {
      if (key === 'studyReadingProgress.v1') stored = value;
    });
    try {
      await TestBed.configureTestingModule({ imports: [App] }).compileComponents();
      const fixture = TestBed.createComponent(App);
      await vi.waitFor(() => {
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.page-controls')).toBeTruthy();
      });
      const next = Array.from(fixture.nativeElement.querySelectorAll('.page-controls button') as NodeListOf<HTMLButtonElement>)
        .find((button) => button.textContent?.includes('Parte seguinte'))!;
      next.click();
      fixture.detectChanges();
      expect(JSON.parse(stored)[book.id].page).toBe(1);
      fixture.destroy();
      const restored = TestBed.createComponent(App);
      await vi.waitFor(() => {
        restored.detectChanges();
        expect(restored.nativeElement.querySelector('.reading-position')?.textContent).toContain('Parte 2 de 3');
      });
      restored.destroy();
    } finally {
      vi.restoreAllMocks();
      delete window.STUDY_BOOKS;
      delete window.StudyBookPaths;
    }
  });

  it('loads YouTube channels and changes videos when the channel changes', async () => {
    history.replaceState({}, '', '?collection=youtube');
    window.STUDY_BOOKS = [];
    window.StudyBookPaths = { path: (id) => id + '.json' };
    vi.spyOn(window, 'fetch').mockImplementation(async (url) => {
      if (String(url).endsWith('/youtube')) return new Response(JSON.stringify([
        { id: 'youtube-first', title: 'Primeiro vídeo', channel: 'Canal A', language: 'por' },
        { id: 'youtube-second', title: 'Segundo vídeo', channel: 'Canal B', language: 'por' },
      ]));
      const id = String(url).includes('youtube-second') ? 'youtube-second' : 'youtube-first';
      return new Response(JSON.stringify({ ...book, id, title: id }));
    });
    try {
      await TestBed.configureTestingModule({ imports: [App] }).compileComponents();
      const fixture = TestBed.createComponent(App);
      await vi.waitFor(() => {
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.book-title')?.textContent).toContain('youtube-first');
      });
      const channel = fixture.nativeElement.querySelector('#channel') as HTMLSelectElement;
      channel.value = 'Canal B';
      channel.dispatchEvent(new Event('change'));
      await vi.waitFor(() => {
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.book-title')?.textContent).toContain('youtube-second');
      });
      expect(fixture.nativeElement.querySelector('.full-reader').getAttribute('href')).toContain('collection=youtube');
      fixture.destroy();
    } finally {
      vi.restoreAllMocks();
      delete window.STUDY_BOOKS;
      delete window.StudyBookPaths;
      history.replaceState({}, '', location.pathname);
    }
  });
});
