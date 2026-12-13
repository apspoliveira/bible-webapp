import { TestBed } from '@angular/core/testing';
import { BookTranslation } from './book-translation';

describe('Tradução local do livro', () => {
  const book = { id: 'test', title: 'Book', language: 'eng', lines: ['First', 'Second'],
    sections: [{ title: 'First', start: 0 }] };

  afterEach(() => vi.restoreAllMocks());

  async function setup() {
    await TestBed.configureTestingModule({ imports: [BookTranslation] }).compileComponents();
    const fixture = TestBed.createComponent(BookTranslation);
    fixture.componentRef.setInput('book', book);
    fixture.detectChanges();
    return fixture;
  }

  it('sends the entire book to the local endpoint and displays the translation', async () => {
    const fetchMock = vi.spyOn(window, 'fetch').mockResolvedValue(new Response(
      JSON.stringify({ text: 'Primeiro\nSegundo' }), { headers: { 'Content-Type': 'application/json' } },
    ));
    const fixture = await setup();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('pre')?.textContent).toBe('Primeiro\nSegundo');
    });
    expect(String(fetchMock.mock.calls[0][0])).toContain('translate-book');
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body)).text).toBe('First\nSecond');
    fixture.destroy();
  });

  it('reports an unavailable local translator without using an external service', async () => {
    const fetchMock = vi.spyOn(window, 'fetch').mockResolvedValue(new Response('Not found', { status: 404 }));
    const fixture = await setup();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('[role=alert]')?.textContent).toContain('servidor de tradução local');
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fixture.destroy();
  });

  it('enforces the server size limit before making a request', async () => {
    const fetchMock = vi.spyOn(window, 'fetch');
    const fixture = await setup();
    fixture.componentRef.setInput('book', { ...book, lines: ['x'.repeat(1_000_001)] });
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('1 milhão');
    expect(fetchMock).not.toHaveBeenCalled();
    fixture.destroy();
  });
});
