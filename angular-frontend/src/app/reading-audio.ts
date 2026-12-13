import { Component, input, OnChanges, OnDestroy, signal } from '@angular/core';

@Component({
  selector: 'app-reading-audio',
  template: `
    <button type="button" (click)="toggle()" [attr.aria-pressed]="speaking()">
      {{ speaking() ? 'Parar áudio' : 'Ouvir esta parte' }}
    </button>
    @if (error()) { <span role="alert">{{ error() }}</span> }
  `,
  styles: `
    button { font: inherit; border: 1px solid #b9c1d0; border-radius: 8px; padding: 9px 10px; background: transparent; color: inherit; cursor: pointer; }
    span { display: block; color: #982c30; margin-top: 8px; }
    :host-context(html[data-theme="dark"]) span { color: #ffd5d5; }
  `,
})
export class ReadingAudio implements OnChanges, OnDestroy {
  readonly lines = input.required<string[]>();
  readonly language = input<string | undefined>();
  protected readonly speaking = signal(false);
  protected readonly error = signal('');
  private generation = 0;
  private readonly onPageHide = (): void => this.stop();

  constructor() {
    window.addEventListener('pagehide', this.onPageHide);
  }

  ngOnChanges(): void {
    this.stop();
  }

  ngOnDestroy(): void {
    window.removeEventListener('pagehide', this.onPageHide);
    this.stop();
  }

  private stop(): void {
    ++this.generation;
    if (this.speaking()) window.speechSynthesis.cancel();
    this.speaking.set(false);
  }

  protected toggle(): void {
    if (this.speaking()) {
      this.stop();
      return;
    }
    this.error.set('');
    if (!window.speechSynthesis || typeof SpeechSynthesisUtterance !== 'function') {
      this.error.set('A síntese de voz não está disponível neste navegador.');
      return;
    }
    const text = this.lines().map((line) => line.trim()).filter(Boolean).join('. ');
    if (!text) {
      this.error.set('Não há texto para ler nesta parte.');
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = this.language() === 'por' ? 'pt-PT' : this.language() === 'spa' ? 'es-ES' : 'en-US';
    utterance.rate = 0.95;
    const generation = ++this.generation;
    utterance.onend = () => {
      if (generation === this.generation) this.speaking.set(false);
    };
    utterance.onerror = (event) => {
      if (generation === this.generation) {
        this.speaking.set(false);
        this.error.set('Não foi possível reproduzir a leitura: ' + event.error);
      }
    };
    try {
      this.speaking.set(true);
      window.speechSynthesis.speak(utterance);
    } catch (error) {
      this.speaking.set(false);
      this.error.set('Não foi possível iniciar a leitura: ' + (error instanceof Error ? error.message : String(error)));
    }
  }
}
