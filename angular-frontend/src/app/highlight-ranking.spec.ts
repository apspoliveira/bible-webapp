import { TestBed } from '@angular/core/testing';
import { HighlightRanking } from './highlight-ranking';

describe('Ranking de palavras destacadas', () => {
  const records = Array.from({ length: 101 }, (_, index) => ({
    bookIdx: 0, chapter: index < 51 ? 1 : 2, verse: index + 1,
    reference: 'João ' + (index + 1), rank: index + 1, text: 'Jesus vive',
    coloredWords: 1, divineTerms: ['Jesus'], score: 2, href: 'index.html?verse=' + (index + 1),
  }));

  beforeEach(() => {
    window.BIBLE_PT = [{ name: 'João', chapters: [[], []] }];
    window.HIGHLIGHT_WORDS = [];
    window.BibleHighlight = { computeSpans: () => [{ color: 'red', backgroundColor: 'white' }, null] };
    window.HighlightRankingData = {
      buildRecords: () => ({ records, totalColoredWords: 101, totalDivineOccurrences: 101, totalScore: 202 }),
      filterRecords: (rows, book, chapter, query) => rows.filter((row) =>
        (book === 'all' || String(row.bookIdx) === book) &&
        (chapter === 'all' || String(row.chapter) === chapter) && row.reference.includes(query)),
    };
  });

  afterEach(() => {
    delete window.BIBLE_PT;
    delete window.HIGHLIGHT_WORDS;
    delete window.BibleHighlight;
    delete window.HighlightRankingData;
  });

  it('renders highlighted words, filters by book and chapter, and links to practice', async () => {
    await TestBed.configureTestingModule({ imports: [HighlightRanking] }).compileComponents();
    const fixture = TestBed.createComponent(HighlightRanking);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(100);
    });
    expect(fixture.nativeElement.querySelector('.tokens span').textContent).toBe('Jesus');
    expect(fixture.nativeElement.querySelector('.tokens span').style.color).toBe('red');
    const book = fixture.nativeElement.querySelector('#highlightBook') as HTMLSelectElement;
    book.value = '0';
    book.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const chapter = fixture.nativeElement.querySelector('#highlightChapter') as HTMLSelectElement;
    chapter.value = '2';
    chapter.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(50);
    expect(fixture.nativeElement.querySelector('tbody a').getAttribute('href')).toContain('index.html?verse=52');
    fixture.destroy();
  });

  it('reports calculation failures instead of displaying an empty ranking', async () => {
    window.HighlightRankingData!.buildRecords = () => { throw new Error('Dados inválidos'); };
    await TestBed.configureTestingModule({ imports: [HighlightRanking] }).compileComponents();
    const fixture = TestBed.createComponent(HighlightRanking);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('[role=alert]')?.textContent).toContain('Dados inválidos');
    });
    fixture.destroy();
  });
});
