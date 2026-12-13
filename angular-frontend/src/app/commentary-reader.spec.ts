import { TestBed } from '@angular/core/testing';
import { CommentaryReader } from './commentary-reader';

describe('Leitura Angular do comentário', () => {
  const intro = { version: 1, index: { pages: 2, chapters: {} }, entries: {}, pages: ['Introdução', 'Página 2'] };
  const book = {
    version: 1, index: { pages: 2, chapters: { '1': 1 } }, pages: ['Original 1', 'Original 2'],
    entries: { '1': { '1': [{ page: 2, paragraphs: ['Comentário vs. 2.'] }] } },
  };

  beforeEach(() => {
    history.replaceState({}, '', location.pathname);
    window.BIBLE_PT = [{ name: 'João', chapters: [['Verso um', 'Verso dois']] }];
    window.COMMENTARY_BOOK_IDS = ['john'];
    window.CommentaryReferences = { extract: () => [[0, 1, 2, 2]] };
    vi.spyOn(window, 'fetch').mockImplementation(async (url) =>
      new Response(JSON.stringify(String(url).includes('john.json') ? book : intro)));
  });

  afterEach(() => {
    delete window.BIBLE_PT;
    delete window.COMMENTARY_BOOK_IDS;
    delete window.CommentaryReferences;
    vi.restoreAllMocks();
    history.replaceState({}, '', location.pathname);
  });

  it('reads introductions, original pages, comments and cited verses', async () => {
    await TestBed.configureTestingModule({ imports: [CommentaryReader] }).compileComponents();
    const fixture = TestBed.createComponent(CommentaryReader);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.source-text')?.textContent).toContain('Introdução');
    });
    const select = fixture.nativeElement.querySelector('#commentaryDocument') as HTMLSelectElement;
    select.value = 'john';
    select.dispatchEvent(new Event('change'));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('Comentário vs. 2.');
    });
    expect(fixture.nativeElement.textContent).toContain('Verso um');
    expect(fixture.nativeElement.textContent).toContain('Verso dois');
    expect((fixture.nativeElement.querySelector('#commentaryPageNative') as HTMLSelectElement).value).toBe('2');
    expect(fixture.nativeElement.querySelector('article a').getAttribute('href')).toContain('verse=2');
    window.dispatchEvent(new Event('pagehide'));
    expect(history.state.angularCommentaryReader).toMatchObject({ book: 'john', chapter: 1, verse: 1, page: 2 });
    fixture.destroy();
  });

  it('reports invalid document data', async () => {
    vi.mocked(window.fetch).mockResolvedValue(new Response(JSON.stringify({ version: 1, index: {}, entries: {}, pages: [] })));
    await TestBed.configureTestingModule({ imports: [CommentaryReader] }).compileComponents();
    const fixture = TestBed.createComponent(CommentaryReader);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('[role=alert]')?.textContent).toContain('inválidos');
    });
    fixture.destroy();
  });

  it('shows that Andrews text is unavailable when a chapter has not been reviewed', async () => {
    history.replaceState({}, '', '?source=andrews&book=john&chapter=1&verse=1');
    vi.mocked(window.fetch).mockImplementation(async (url) => {
      if (String(url).includes('manifest.json')) {
        return new Response(JSON.stringify({ books: ['john'] }));
      }
      return new Response(JSON.stringify({
        version: 1, index: { pages: 1, chapters: {} }, entries: {}, pages: [''],
      }));
    });
    await TestBed.configureTestingModule({ imports: [CommentaryReader] }).compileComponents();
    const fixture = TestBed.createComponent(CommentaryReader);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('Ainda não há comentário revisto disponível');
    });
    expect(fixture.nativeElement.querySelector('[role=alert]')).toBeNull();
    expect(fixture.nativeElement.querySelector('.source-text')?.textContent).toContain('ainda não foi revisto');
    fixture.destroy();
  });

  it('translates the selected comments through the local service', async () => {
    vi.mocked(window.fetch).mockImplementation(async (url) => {
      if (String(url).endsWith('/translate')) {
        return new Response(JSON.stringify({ text: 'Comentário traduzido.' }), {
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify(String(url).includes('john.json') ? book : intro));
    });
    await TestBed.configureTestingModule({ imports: [CommentaryReader] }).compileComponents();
    const fixture = TestBed.createComponent(CommentaryReader);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('#commentaryDocument')).toBeTruthy();
    });
    const select = fixture.nativeElement.querySelector('#commentaryDocument') as HTMLSelectElement;
    select.value = 'john';
    select.dispatchEvent(new Event('change'));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('Comentário vs. 2.');
    });
    Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find((button) => button.textContent?.includes('Traduzir comentários'))!.click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.translated')?.textContent).toContain('Comentário traduzido.');
    });
    expect(vi.mocked(window.fetch).mock.calls.filter(([url]) => String(url).endsWith('/translate'))).toHaveLength(1);
    fixture.destroy();
  });
});
