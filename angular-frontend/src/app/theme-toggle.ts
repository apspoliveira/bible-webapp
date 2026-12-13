import { Component, OnDestroy, signal } from '@angular/core';
import { Icon } from './icon';

type Theme = 'light' | 'dark';
const themeKey = 'biblePracticeTheme';

@Component({
  selector: 'app-theme-toggle',
  imports: [Icon],
  template: `
    <button type="button" (click)="toggle()" [attr.aria-label]="theme() === 'dark' ? 'Mudar para modo claro' : 'Mudar para modo escuro'">
      <app-icon [name]="theme() === 'dark' ? 'sun' : 'moon'" /><span>{{ theme() === 'dark' ? 'Modo claro' : 'Modo escuro' }}</span>
    </button>
    @if (error()) { <span class="error" role="alert">{{ error() }}</span> }
  `,
  styles: [`
    :host { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
    button { display: flex; align-items: center; gap: 8px; min-height: 32px; padding: 6px 10px; border: 0; border-radius: 8px; background: transparent; color: inherit; font: inherit; font-size: 13px; font-weight: 500; cursor: pointer; }
    button:hover { background: var(--surface-2); }
    app-icon { width: 16px; height: 16px; }
    :host-context(.collapsed) { justify-content: center; }
    :host-context(.collapsed) button span { display: none; }
    .error { color: #a32a30; font-size: .8rem; }
    :host-context(html[data-theme="dark"]) .error { color: #ffd5d5; }
  `],
})
export class ThemeToggle implements OnDestroy {
  protected readonly theme = signal<Theme>('light');
  protected readonly error = signal('');
  private readonly media = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  private saved: Theme | null = null;
  private readonly onSystemChange = (): void => {
    if (!this.saved) this.apply(this.media?.matches ? 'dark' : 'light');
  };
  private readonly onStorage = (event: StorageEvent): void => {
    if (event.key !== themeKey) return;
    this.saved = event.newValue === 'dark' || event.newValue === 'light' ? event.newValue : null;
    this.apply(this.saved ?? (this.media?.matches ? 'dark' : 'light'));
  };

  constructor() {
    try {
      const saved = localStorage.getItem(themeKey);
      this.saved = saved === 'dark' || saved === 'light' ? saved : null;
    } catch (error) {
      this.error.set('Não foi possível ler o tema guardado.');
      console.warn('Não foi possível ler o tema guardado.', error);
    }
    this.apply(this.saved ?? (this.media?.matches ? 'dark' : 'light'));
    this.media?.addEventListener('change', this.onSystemChange);
    window.addEventListener('storage', this.onStorage);
  }

  ngOnDestroy(): void {
    this.media?.removeEventListener('change', this.onSystemChange);
    window.removeEventListener('storage', this.onStorage);
  }

  protected toggle(): void {
    const next = this.theme() === 'dark' ? 'light' : 'dark';
    this.apply(next);
    this.saved = next;
    try {
      localStorage.setItem(themeKey, next);
      this.error.set('');
    } catch (error) {
      this.error.set('O tema não ficou guardado neste navegador.');
      console.warn('Não foi possível guardar o tema.', error);
    }
  }

  private apply(theme: Theme): void {
    this.theme.set(theme);
    document.documentElement.dataset['theme'] = theme;
    document.documentElement.style.colorScheme = theme;
  }
}
