import { Component, ElementRef, inject, OnDestroy, output, signal, viewChild } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { shellHref, toolUrl } from './navigation';

/**
 * Shows one of the existing pages, with all its features, inside the shell.
 * src/js/app-shell.js notices the frame, hides the page's own navigation and
 * posts `biblia:location` when its address changes, so this app's address follows.
 */
@Component({
  selector: 'app-tool-frame',
  template: `
    @if (url) {
      @if (loading()) { <div class="bar" role="progressbar" aria-label="A carregar a página"></div> }
      <iframe #frame [src]="url" title="Ferramenta de estudo" (load)="loading.set(false)"></iframe>
    } @else {
      <p role="alert">Esta página não existe. Escolha uma ferramenta no menu.</p>
    }
  `,
  styles: [`
    :host { position: relative; display: block; height: var(--view-height, 100dvh); }
    iframe { display: block; width: 100%; height: 100%; border: 0; }
    .bar { position: absolute; inset: 0 0 auto; height: 2px; background: var(--primary); animation: pulse 1s ease-in-out infinite alternate; }
    p { margin: 0; padding: 40px; }
    @keyframes pulse { from { opacity: .25; } to { opacity: 1; } }
  `],
})
export class ToolFrame implements OnDestroy {
  private readonly target = toolUrl(location.search, location.hash);
  protected readonly url = this.target ? inject(DomSanitizer).bypassSecurityTrustResourceUrl(this.target) : null;
  protected readonly loading = signal(true);
  private readonly frame = viewChild<ElementRef<HTMLIFrameElement>>('frame');
  readonly moved = output<void>();

  private readonly onMessage = (event: MessageEvent): void => {
    if (event.origin !== location.origin || event.source !== this.frame()?.nativeElement.contentWindow) return;
    const data = event.data as { type?: string; href?: string; title?: string } | null;
    if (data?.type !== 'biblia:location' || !data.href) return;
    this.loading.set(false);
    if (data.title) document.title = data.title + ' · Estudo bíblico';
    const route = shellHref(data.href);
    if (!route) return;
    history.replaceState(history.state, '', location.pathname + route);
    this.moved.emit();
  };

  constructor() {
    window.addEventListener('message', this.onMessage);
  }

  ngOnDestroy(): void {
    window.removeEventListener('message', this.onMessage);
  }
}
