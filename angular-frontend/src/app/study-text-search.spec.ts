import { TestBed } from '@angular/core/testing';
import { StudyTextSearch } from './study-text-search';

describe('Pesquisa de texto', () => {
  const book = {
    version: 1, id: 'test', title: 'Livro', lines: ['Introdução', 'ORAÇÃO e fé', 'oração novamente'],
    sections: [{ title: 'Início', start: 0 }],
  };
  const other = {
    version: 1, id: 'other', title: 'Outro', lines: ['Um texto de oração'],
    sections: [{ title: 'Outro capítulo', start: 0 }],
  };

  beforeEach(() => {
    window.STUDY_BOOKS = [
      { id: 'test', title: 'Livro', collection: 'prophecy' },
      { id: 'other', title: 'Outro', collection: 'prophecy' },
    ];
    window.StudyBookPaths = { path: (id) => id + '.json' };
  });

  afterEach(() => {
    delete window.STUDY_BOOKS;
    delete window.StudyBookPaths;
    vi.restoreAllMocks();
  });

  async function setup() {
    await TestBed.configureTestingModule({ imports: [StudyTextSearch] }).compileComponents();
    const fixture = TestBed.createComponent(StudyTextSearch);
    fixture.componentRef.setInput('book', book);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.heading button') as HTMLButtonElement).click();
    fixture.detectChanges();
    return fixture;
  }

  it('finds text without regard to case or accents and opens an occurrence', async () => {
    const fixture = await setup();
    const input = fixture.nativeElement.querySelector('#textSearchQuery') as HTMLInputElement;
    input.value = 'oracao';
    input.dispatchEvent(new Event('input'));
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.position')?.textContent).toContain('Ocorrência 1 de 2');
    });
    const emit = vi.fn();
    fixture.componentInstance.openLine.subscribe(emit);
    (fixture.nativeElement.querySelectorAll('.controls button')[1] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.matched').textContent).toContain('novamente');
    (fixture.nativeElement.querySelectorAll('.controls button')[2] as HTMLButtonElement).click();
    expect(emit).toHaveBeenCalledWith({ bookId: 'test', line: 2 });
    fixture.destroy();
  });

  it('searches each book in the collection and loads the selected context', async () => {
    const fetchMock = vi.spyOn(window, 'fetch').mockImplementation(async () => new Response(JSON.stringify(other)));
    const fixture = await setup();
    const scope = fixture.nativeElement.querySelector('#textSearchScope') as HTMLSelectElement;
    scope.value = 'collection';
    scope.dispatchEvent(new Event('change'));
    const input = fixture.nativeElement.querySelector('#textSearchQuery') as HTMLInputElement;
    input.value = 'oração';
    input.dispatchEvent(new Event('input'));
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.position')?.textContent).toContain('Ocorrência 1 de 3');
    });
    const next = fixture.nativeElement.querySelectorAll('.controls button')[1] as HTMLButtonElement;
    next.click();
    fixture.detectChanges();
    next.click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.position')?.textContent).toContain('Outro capítulo');
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    window.dispatchEvent(new Event('pagehide'));
    expect(history.state.angularStudyTextSearch).toMatchObject({ activeScope: 'collection', occurrence: 2 });
    fixture.destroy();
  });

  it('reports an incomplete collection search if a book cannot be loaded', async () => {
    vi.spyOn(window, 'fetch').mockResolvedValue(new Response('', { status: 503 }));
    const fixture = await setup();
    const scope = fixture.nativeElement.querySelector('#textSearchScope') as HTMLSelectElement;
    scope.value = 'collection';
    scope.dispatchEvent(new Event('change'));
    const input = fixture.nativeElement.querySelector('#textSearchQuery') as HTMLInputElement;
    input.value = 'oração';
    input.dispatchEvent(new Event('input'));
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('[role=alert]')?.textContent).toContain('HTTP 503');
    });
    expect(fixture.nativeElement.querySelector('.position')).toBeNull();
    fixture.destroy();
  });

  it('rejects short queries without loading other books', async () => {
    const fetchMock = vi.spyOn(window, 'fetch');
    const fixture = await setup();
    const input = fixture.nativeElement.querySelector('#textSearchQuery') as HTMLInputElement;
    input.value = 'a';
    input.dispatchEvent(new Event('input'));
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('2 caracteres');
    expect(fetchMock).not.toHaveBeenCalled();
    fixture.destroy();
  });

  it('cancels a running collection search without showing partial results', async () => {
    let rejectFetch: ((error: Error) => void) | undefined;
    vi.spyOn(window, 'fetch').mockImplementation((_url, options) => new Promise((_resolve, reject) => {
      rejectFetch = reject;
      options?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
    }));
    const fixture = await setup();
    const scope = fixture.nativeElement.querySelector('#textSearchScope') as HTMLSelectElement;
    scope.value = 'collection';
    scope.dispatchEvent(new Event('change'));
    const input = fixture.nativeElement.querySelector('#textSearchQuery') as HTMLInputElement;
    input.value = 'oração';
    input.dispatchEvent(new Event('input'));
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
    fixture.detectChanges();
    expect(rejectFetch).toBeDefined();
    Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find((button) => button.textContent?.includes('Cancelar pesquisa'))!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Pesquisa cancelada');
    expect(fixture.nativeElement.querySelector('.position')).toBeNull();
    expect(fixture.nativeElement.querySelector('[role=alert]')).toBeNull();
    fixture.destroy();
  });
});
