import { TestBed } from '@angular/core/testing';
import { TskMarathon } from './tsk-marathon';

describe('Maratona TSK', () => {
  const records = [
    { key: '0.1.1', bookIdx: 0, chapter: 1, verse: 1, reference: 'João 1:1', text: 'No princípio', targets: ['Gênesis 1:1'] },
    { key: '0.2.1', bookIdx: 0, chapter: 2, verse: 1, reference: 'João 2:1', text: 'Ao terceiro dia', targets: ['João 1:1'] },
  ];

  beforeEach(() => {
    window.BIBLE_PT = [{ name: 'João', chapters: [[], []] }];
    window.TSK_REFS = [];
    window.DailyCrossrefsData = {
      buildRecords: () => ({ records, totalLinks: 2 }),
      filterRecords: (rows, book, chapter, query) => rows.filter((row) =>
        (book === 'all' || String(row.bookIdx) === book) &&
        (chapter === 'all' || String(row.chapter) === chapter) &&
        (row.reference + row.targets.join(' ')).includes(query)),
    };
    vi.spyOn(Storage.prototype, 'getItem').mockReturnValue(JSON.stringify({ mastered: ['0.1.1'] }));
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete window.BIBLE_PT;
    delete window.TSK_REFS;
    delete window.DailyCrossrefsData;
  });

  it('reads shared progress and persists memorized cards in the existing format', async () => {
    await TestBed.configureTestingModule({ imports: [TskMarathon] }).compileComponents();
    const fixture = TestBed.createComponent(TskMarathon);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelectorAll('.catalog-list li')).toHaveLength(2);
    });
    expect(fixture.nativeElement.querySelector('progress').value).toBe(50);
    const cards = Array.from(fixture.nativeElement.querySelectorAll('.mode-switch button') as NodeListOf<HTMLButtonElement>)[1];
    cards.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.card h3').textContent).toBe('João 2:1');
    let action = fixture.nativeElement.querySelector('.card-actions button') as HTMLButtonElement;
    action.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.card .targets').textContent).toContain('João 1:1');
    action = fixture.nativeElement.querySelector('.card-actions button') as HTMLButtonElement;
    action.click();
    fixture.detectChanges();
    expect(Storage.prototype.setItem).toHaveBeenCalledWith(
      'bibleCrossrefsMarathon.v1', JSON.stringify({ mastered: ['0.1.1', '0.2.1'] }),
    );
    expect(fixture.nativeElement.querySelector('.card').textContent).toContain('Todas as passagens');
    fixture.destroy();
  });

  it('does not overwrite progress when it could not be read', async () => {
    vi.mocked(Storage.prototype.getItem).mockReturnValue('invalid json');
    await TestBed.configureTestingModule({ imports: [TskMarathon] }).compileComponents();
    const fixture = TestBed.createComponent(TskMarathon);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('[role=alert]')?.textContent).toContain('proteger os dados');
    });
    const button = fixture.nativeElement.querySelector('.catalog-list button') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(Storage.prototype.setItem).not.toHaveBeenCalled();
    fixture.destroy();
  });

  it('reports a storage write failure without marking the passage memorized', async () => {
    vi.mocked(Storage.prototype.setItem).mockImplementation(() => { throw new Error('sem espaço'); });
    await TestBed.configureTestingModule({ imports: [TskMarathon] }).compileComponents();
    const fixture = TestBed.createComponent(TskMarathon);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelectorAll('.catalog-list li')).toHaveLength(2);
    });
    (fixture.nativeElement.querySelectorAll('.catalog-list button')[1] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('sem espaço');
    expect(fixture.nativeElement.querySelector('progress').value).toBe(50);
    fixture.destroy();
  });

  it('preserves saved passage keys not present in the current index', async () => {
    vi.mocked(Storage.prototype.getItem).mockReturnValue(JSON.stringify({ mastered: ['future.key'] }));
    await TestBed.configureTestingModule({ imports: [TskMarathon] }).compileComponents();
    const fixture = TestBed.createComponent(TskMarathon);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelectorAll('.catalog-list li')).toHaveLength(2);
    });
    expect(fixture.nativeElement.querySelector('.summary').textContent).toContain('1 marcação guardada');
    expect((fixture.nativeElement.querySelector('.progress-area button') as HTMLButtonElement).disabled).toBe(false);
    (fixture.nativeElement.querySelector('.catalog-list button') as HTMLButtonElement).click();
    expect(Storage.prototype.setItem).toHaveBeenCalledWith(
      'bibleCrossrefsMarathon.v1', JSON.stringify({ mastered: ['0.1.1', 'future.key'] }),
    );
    fixture.destroy();
  });
});
