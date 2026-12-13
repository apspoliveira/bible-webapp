import { TestBed } from '@angular/core/testing';
import { StudyReferences } from './study-references';

describe('Referências no livro', () => {
  const book = {
    id: 'test', title: 'Livro', lines: ['introdução', 'primeira ocorrência', 'texto', 'segunda ocorrência'],
    sections: [{ title: 'Início', start: 0 }, { title: 'Capítulo 2', start: 2 }],
    references: { '0.1.1': [1, 3], '0.1.2': [2] },
  };

  beforeEach(() => {
    window.BIBLE_PT = [{ name: 'João', chapters: [['primeiro', 'segundo']] }];
    window.StudyReferenceOptions = {
      build: () => ({ '0': { '1': [1, 2] } }),
    };
  });

  afterEach(() => {
    delete window.BIBLE_PT;
    delete window.StudyReferenceOptions;
    delete window.STUDY_BOOKS;
    delete window.StudyBookPaths;
    vi.restoreAllMocks();
  });

  it('shows occurrences one at a time and opens the selected line', async () => {
    await TestBed.configureTestingModule({ imports: [StudyReferences] }).compileComponents();
    const fixture = TestBed.createComponent(StudyReferences);
    fixture.componentRef.setInput('book', book);
    const openLine = vi.fn();
    fixture.componentInstance.openLine.subscribe(openLine);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.heading button') as HTMLButtonElement).click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.position')?.textContent).toContain('Ocorrência 1 de 2');
    });
    expect(fixture.nativeElement.querySelector('.matched').textContent).toContain('primeira ocorrência');
    const buttons = fixture.nativeElement.querySelectorAll('.controls button') as NodeListOf<HTMLButtonElement>;
    buttons[1].click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.position').textContent).toContain('Ocorrência 2 de 2');
    expect(fixture.nativeElement.querySelector('.matched').textContent).toContain('segunda ocorrência');
    buttons[2].click();
    expect(openLine).toHaveBeenCalledWith({ bookId: 'test', line: 3 });
    const verse = fixture.nativeElement.querySelector('#referenceVerse') as HTMLSelectElement;
    verse.value = '2';
    verse.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.position').textContent).toContain('Ocorrência 1 de 1');
    fixture.destroy();
  });

  it('reports an invalid reference index instead of displaying empty results', async () => {
    window.StudyReferenceOptions!.build = () => { throw new Error('linha inválida'); };
    await TestBed.configureTestingModule({ imports: [StudyReferences] }).compileComponents();
    const fixture = TestBed.createComponent(StudyReferences);
    fixture.componentRef.setInput('book', book);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.heading button') as HTMLButtonElement).click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('[role=alert]')?.textContent).toContain('linha inválida');
    });
    fixture.destroy();
  });

  it('searches across books and loads only the selected occurrence', async () => {
    window.STUDY_BOOKS = [
      { id: 'test', title: 'Livro', collection: 'prophecy' },
      { id: 'other', title: 'Outro', collection: 'prophecy' },
    ];
    window.StudyBookPaths = { path: (id) => id + '.json' };
    const fetchMock = vi.spyOn(window, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('prophecy-reference-index.json')) return new Response(JSON.stringify({
        version: 1, books: window.STUDY_BOOKS, references: { '0.1.1': [[0, 1], [1, 0]] },
      }));
      return new Response(JSON.stringify({
        version: 1, id: 'other', title: 'Outro', lines: ['Referência noutro livro'],
        sections: [{ title: 'Capítulo', start: 0 }], references: { '0.1.1': [0] },
      }));
    });
    await TestBed.configureTestingModule({ imports: [StudyReferences] }).compileComponents();
    const fixture = TestBed.createComponent(StudyReferences);
    fixture.componentRef.setInput('book', book);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.heading button') as HTMLButtonElement).click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.position')).toBeTruthy();
    });
    const scope = fixture.nativeElement.querySelector('#referenceScope') as HTMLSelectElement;
    scope.value = 'collection';
    scope.dispatchEvent(new Event('change'));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.position')?.textContent).toContain('Ocorrência 1 de 2');
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    (fixture.nativeElement.querySelectorAll('.controls button')[1] as HTMLButtonElement).click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.matched')?.textContent).toContain('Referência noutro livro');
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const openLine = vi.fn();
    fixture.componentInstance.openLine.subscribe(openLine);
    (fixture.nativeElement.querySelectorAll('.controls button')[2] as HTMLButtonElement).click();
    expect(openLine).toHaveBeenCalledWith({ bookId: 'other', line: 0 });
    window.dispatchEvent(new Event('pagehide'));
    expect(history.state.angularStudyReferences).toMatchObject({ scope: 'collection', occurrence: 1 });
    fixture.destroy();
  });

  it('reports a collection index load failure and allows retry', async () => {
    vi.spyOn(window, 'fetch').mockResolvedValue(new Response('', { status: 503 }));
    await TestBed.configureTestingModule({ imports: [StudyReferences] }).compileComponents();
    const fixture = TestBed.createComponent(StudyReferences);
    fixture.componentRef.setInput('book', book);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.heading button') as HTMLButtonElement).click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.position')).toBeTruthy();
    });
    const scope = fixture.nativeElement.querySelector('#referenceScope') as HTMLSelectElement;
    scope.value = 'collection';
    scope.dispatchEvent(new Event('change'));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('[role=alert]')?.textContent).toContain('HTTP 503');
    });
    expect(fixture.nativeElement.textContent).toContain('Tentar novamente');
    fixture.destroy();
  });

  it('reports an occurrence book load failure and retries it', async () => {
    window.STUDY_BOOKS = [
      { id: 'test', title: 'Livro', collection: 'prophecy' },
      { id: 'other', title: 'Outro', collection: 'prophecy' },
    ];
    window.StudyBookPaths = { path: (id) => id + '.json' };
    const fetchMock = vi.spyOn(window, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('prophecy-reference-index.json')) return new Response(JSON.stringify({
        version: 1, books: window.STUDY_BOOKS, references: { '0.1.1': [[1, 0]] },
      }));
      return new Response('', { status: 404 });
    });
    await TestBed.configureTestingModule({ imports: [StudyReferences] }).compileComponents();
    const fixture = TestBed.createComponent(StudyReferences);
    fixture.componentRef.setInput('book', book);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.heading button') as HTMLButtonElement).click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.position')).toBeTruthy();
    });
    const scope = fixture.nativeElement.querySelector('#referenceScope') as HTMLSelectElement;
    scope.value = 'collection';
    scope.dispatchEvent(new Event('change'));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('[role=alert]')?.textContent).toContain('HTTP 404');
    });
    fetchMock.mockResolvedValue(new Response(JSON.stringify({
      version: 1, id: 'other', title: 'Outro', lines: ['Texto'],
      sections: [{ title: 'Capítulo', start: 0 }], references: { '0.1.1': [0] },
    })));
    Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find((button) => button.textContent?.includes('Tentar novamente'))!.click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.position')?.textContent).toContain('Outro');
    });
    fixture.destroy();
  });
});
