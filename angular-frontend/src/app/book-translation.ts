import { Component, input, OnChanges, OnDestroy, signal } from '@angular/core';
import { StudyBook } from './study-book';
import { translateLocal } from './local-translation';

@Component({
  selector: 'app-book-translation',
  template: `
    @if (book().language === 'eng') {
      <section>
        <button type="button" (click)="translate()" [disabled]="loading()">
          {{ translation() ? 'Mostrar tradução integral' : 'Traduzir o livro completo para português (localmente)' }}
        </button>
        @if (loading()) {
          <p role="status">A traduzir localmente. O original continua disponível. Cancelar interrompe a espera; o servidor pode continuar a processar.</p>
          <button type="button" (click)="cancel()">Cancelar tradução</button>
        }
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        @if (visible() && translation()) {
          <h3>Tradução automática integral</h3>
          <p>Confirme o sentido no texto original.</p>
          <button type="button" (click)="visible.set(false)">Ocultar tradução</button>
          <pre>{{ translation() }}</pre>
        }
      </section>
    }
  `,
  styles: `
    section { margin-top: 20px; }
    button { font: inherit; border: 1px solid #b9c1d0; border-radius: 8px; padding: 9px 10px; background: transparent; color: inherit; cursor: pointer; }
    button:disabled { opacity: .48; cursor: not-allowed; }
    pre { max-height: 70vh; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; font: inherit; line-height: 1.65; }
    .error { color: #982c30; }
    :host-context(html[data-theme="dark"]) .error { color: #ffd5d5; }
  `,
})
export class BookTranslation implements OnChanges, OnDestroy {
  readonly book = input.required<StudyBook>();
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly translation = signal('');
  protected readonly visible = signal(false);
  private controller: AbortController | null = null;
  private generation = 0;

  ngOnChanges(): void {
    this.cancel();
    this.translation.set('');
    this.visible.set(false);
    this.error.set('');
  }

  ngOnDestroy(): void {
    this.cancel();
  }

  protected cancel(): void {
    ++this.generation;
    this.controller?.abort();
    this.controller = null;
    this.loading.set(false);
  }

  protected async translate(): Promise<void> {
    if (this.translation()) {
      this.visible.set(true);
      return;
    }
    const text = this.book().lines.join('\n');
    if (!text.trim()) {
      this.error.set('Este livro não contém texto para traduzir.');
      return;
    }
    if (text.length > 1_000_000) {
      this.error.set('O livro excede o limite local de tradução integral (1 milhão de caracteres).');
      return;
    }
    const generation = ++this.generation;
    const controller = new AbortController();
    this.controller = controller;
    this.loading.set(true);
    this.error.set('');
    try {
      const translated = await translateLocal(text, true, controller.signal);
      if (generation !== this.generation) return;
      this.translation.set(translated);
      this.visible.set(true);
    } catch (error) {
      if (generation === this.generation) {
        this.error.set('Não foi possível traduzir localmente: ' +
          (error instanceof Error ? error.message : String(error)) + ' O texto original continua disponível.');
      }
    } finally {
      if (generation === this.generation) {
        this.controller = null;
        this.loading.set(false);
      }
    }
  }
}
