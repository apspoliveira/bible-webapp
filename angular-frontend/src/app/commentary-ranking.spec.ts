import { TestBed } from '@angular/core/testing';
import { CommentaryRanking } from './commentary-ranking';

describe('Ranking de comentários', () => {
  const records = Array.from({ length: 120 }, (_, index) => ({
    bookId: 'john', chapter: index < 60 ? 1 : 2, verse: index + 1,
    reference: 'João ' + (index + 1), rank: index + 1, words: 120 - index,
    comments: 1, href: 'commentary.html?verse=' + (index + 1),
  }));

  beforeEach(() => {
    window.BIBLE_PT = [{ name: 'João', chapters: [[], []] }];
    window.COMMENTARY_BOOK_IDS = ['john'];
    window.CommentaryRankingData = {
      prepare: () => records,
      filter: (rows, book, chapter, query) => rows.filter((row) =>
        (book === 'all' || row.bookId === book) &&
        (chapter === 'all' || String(row.chapter) === chapter) &&
        row.reference.includes(query)),
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete window.BIBLE_PT;
    delete window.COMMENTARY_BOOK_IDS;
    delete window.CommentaryRankingData;
  });

  it('filters results, resets pagination, and links to the selected commentary', async () => {
    vi.spyOn(window, 'fetch').mockResolvedValue(new Response('{}'));
    await TestBed.configureTestingModule({ imports: [CommentaryRanking] }).compileComponents();
    const fixture = TestBed.createComponent(CommentaryRanking);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(100);
    });
    const buttons = fixture.nativeElement.querySelectorAll('.pagination button') as NodeListOf<HTMLButtonElement>;
    buttons[1].click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(20);

    const book = fixture.nativeElement.querySelector('#rankingBook') as HTMLSelectElement;
    book.value = 'john';
    book.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const chapter = fixture.nativeElement.querySelector('#rankingChapter') as HTMLSelectElement;
    chapter.value = '2';
    chapter.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(60);
    expect(fixture.nativeElement.querySelector('tbody a').getAttribute('href')).toBe('?view=comentario&book=john&chapter=2&verse=61');
    expect(fixture.nativeElement.querySelector('.pagination span').textContent).toContain('Página 1 de 1');
    fixture.destroy();
  });

  it('shows an explicit error when the index cannot be loaded', async () => {
    vi.spyOn(window, 'fetch').mockResolvedValue(new Response('', { status: 503 }));
    await TestBed.configureTestingModule({ imports: [CommentaryRanking] }).compileComponents();
    const fixture = TestBed.createComponent(CommentaryRanking);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('[role=alert]')?.textContent).toContain('HTTP 503');
    });
    fixture.destroy();
  });
});
