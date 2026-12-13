import { TestBed } from '@angular/core/testing';
import { DevotionalNotes } from './devotional-notes';

describe('Diário e tesouros', () => {
  const book = {
    id: 'egw-test', title: 'Livro', lines: ['Primeiro', 'Segundo'],
    sections: [{ title: 'Capítulo 1', start: 0 }, { title: 'Capítulo 2', start: 1 }],
  };
  let stored: Record<string, string>;

  beforeEach(() => {
    stored = {};
    window.STUDY_BOOKS = [{ id: book.id, title: book.title, collection: 'prophecy' }];
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation((key) => stored[key] ?? null);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key, value) => { stored[key] = value; });
  });

  afterEach(() => {
    delete window.STUDY_BOOKS;
    vi.restoreAllMocks();
  });

  async function setup() {
    await TestBed.configureTestingModule({ imports: [DevotionalNotes] }).compileComponents();
    const fixture = TestBed.createComponent(DevotionalNotes);
    fixture.componentRef.setInput('book', book);
    fixture.componentRef.setInput('sectionIndex', 0);
    fixture.detectChanges();
    return fixture;
  }

  it('reads and saves chapter notes in the existing journal format without losing other entries', async () => {
    stored['studyDevotionalJournal.v1'] = JSON.stringify({
      'egw-test:0': { god: 'Amor', promise: 'Esperança', prayer: '', extra: 'preservado' },
      'egw-test:1': { god: 'Fidelidade', promise: '', prayer: 'Obrigado' },
    });
    const fixture = await setup();
    const field = fixture.nativeElement.querySelector('#journalPrayer') as HTMLTextAreaElement;
    field.value = 'Ámen';
    field.dispatchEvent(new Event('input'));
    const saved = JSON.parse(stored['studyDevotionalJournal.v1']);
    expect(saved['egw-test:0']).toMatchObject({ god: 'Amor', promise: 'Esperança', prayer: 'Ámen', extra: 'preservado' });
    expect(saved['egw-test:1'].god).toBe('Fidelidade');
    fixture.componentRef.setInput('sectionIndex', 1);
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('#journalGod') as HTMLTextAreaElement).value).toBe('Fidelidade');
    fixture.destroy();
  });

  it('shares chapter treasures with the existing library and opens saved chapters', async () => {
    stored['studyTreasures.v1'] = JSON.stringify([{
      key: 'egw-test:line:1', bookId: book.id, bookTitle: book.title,
      sectionTitle: 'Capítulo 2', line: 1, excerpt: 'Segundo',
    }]);
    const fixture = await setup();
    (fixture.nativeElement.querySelector('.notes > button') as HTMLButtonElement).click();
    fixture.detectChanges();
    const saved = JSON.parse(stored['studyTreasures.v1']);
    expect(saved).toHaveLength(2);
    expect(saved[0]).toMatchObject({ key: 'egw-test:sec:0', line: 0, excerpt: 'Primeiro' });
    const open = vi.fn();
    fixture.componentInstance.openLine.subscribe(open);
    (fixture.nativeElement.querySelector('article button') as HTMLButtonElement).click();
    expect(open).toHaveBeenCalledWith({ bookId: book.id, line: 0 });
    fixture.destroy();
  });

  it('preserves changes to other fields made by another tab', async () => {
    stored['studyDevotionalJournal.v1'] = JSON.stringify({
      'egw-test:0': { god: 'Amor', promise: '', prayer: '' },
    });
    const fixture = await setup();
    stored['studyDevotionalJournal.v1'] = JSON.stringify({
      'egw-test:0': { god: 'Amor', promise: 'Esperança', prayer: '' },
    });
    const field = fixture.nativeElement.querySelector('#journalPrayer') as HTMLTextAreaElement;
    field.value = 'Ámen';
    field.dispatchEvent(new Event('input'));
    expect(JSON.parse(stored['studyDevotionalJournal.v1'])['egw-test:0'])
      .toMatchObject({ god: 'Amor', promise: 'Esperança', prayer: 'Ámen' });
    fixture.destroy();
  });

  it('preserves invalid storage and prevents overwriting unread journal data', async () => {
    stored['studyDevotionalJournal.v1'] = '{bad';
    stored['studyTreasures.v1'] = '{bad';
    const fixture = await setup();
    expect((fixture.nativeElement.querySelector('#journalGod') as HTMLTextAreaElement).disabled).toBe(true);
    (fixture.nativeElement.querySelector('.notes > button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(stored['studyDevotionalJournal.v1']).toBe('{bad');
    expect(stored['studyTreasures.v1']).toBe('{bad');
    expect(fixture.nativeElement.querySelectorAll('[role=alert]').length).toBe(2);
    fixture.destroy();
  });
});
