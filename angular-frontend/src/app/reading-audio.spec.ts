import { TestBed } from '@angular/core/testing';
import { ReadingAudio } from './reading-audio';

describe('Áudio da leitura', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('uses the book language and stops when the visible part changes', async () => {
    class Utterance {
      lang = '';
      rate = 1;
      onend: (() => void) | null = null;
      onerror: ((event: { error: string }) => void) | null = null;
      constructor(readonly text: string) {}
    }
    const speak = vi.fn();
    const cancel = vi.fn();
    vi.stubGlobal('SpeechSynthesisUtterance', Utterance);
    vi.stubGlobal('speechSynthesis', { speak, cancel });
    await TestBed.configureTestingModule({ imports: [ReadingAudio] }).compileComponents();
    const fixture = TestBed.createComponent(ReadingAudio);
    fixture.componentRef.setInput('lines', ['Uma linha', 'Outra linha']);
    fixture.componentRef.setInput('language', 'por');
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(speak).toHaveBeenCalledOnce();
    expect(speak.mock.calls[0][0]).toMatchObject({ text: 'Uma linha. Outra linha', lang: 'pt-PT' });
    expect(fixture.nativeElement.querySelector('button').getAttribute('aria-pressed')).toBe('true');
    fixture.componentRef.setInput('lines', ['Nova parte']);
    fixture.detectChanges();
    expect(cancel).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.querySelector('button').getAttribute('aria-pressed')).toBe('false');
    fixture.destroy();
  });

  it('explains when speech synthesis is unavailable', async () => {
    vi.stubGlobal('speechSynthesis', undefined);
    await TestBed.configureTestingModule({ imports: [ReadingAudio] }).compileComponents();
    const fixture = TestBed.createComponent(ReadingAudio);
    fixture.componentRef.setInput('lines', ['Texto']);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('não está disponível');
    fixture.destroy();
  });
});
