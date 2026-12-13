import { Component, computed, ElementRef, inject, OnDestroy, signal, ViewChild } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { rootUrl } from './shared-data';
import { ThemeToggle } from './theme-toggle';

export function commentaryUrl(search: string): string {
  const input = new URLSearchParams(search);
  const target = new URL('commentary.html', rootUrl);
  for (const key of ['book', 'chapter', 'verse']) {
    const value = input.get(key);
    if (value !== null) target.searchParams.set(key, value);
  }
  return target.href;
}

interface CommentaryState {
  book: string;
  chapter: string;
  verse: string;
  introPage: string;
  sourcePage: string;
  sourceOpen: boolean;
  scroll: number;
}

@Component({
  selector: 'app-commentary-bridge',
  imports: [ThemeToggle],
  templateUrl: './commentary-bridge.html',
  styleUrls: ['./commentary-ranking.css', './commentary-bridge.css'],
})
export class CommentaryBridge implements OnDestroy {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly previous = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'back_forward'
    ? history.state?.angularCommentaryBridge as CommentaryState | undefined : undefined;
  private readonly previousSearch = this.previous
    ? new URLSearchParams({ book: this.previous.book, chapter: this.previous.chapter, verse: this.previous.verse }).toString()
    : location.search;
  @ViewChild('commentaryFrame') private frame?: ElementRef<HTMLIFrameElement>;
  protected readonly originalUrl = signal(commentaryUrl(this.previousSearch));
  protected readonly nativeUrl = computed(() => {
    const params = new URL(this.originalUrl()).searchParams;
    params.set('view', 'comentario-angular');
    return '?' + params;
  });
  protected readonly frameUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.originalUrl());
  private observer?: MutationObserver;
  private restoreTimer?: number;
  private readonly saveHistory = (): void => {
    try {
      const frameWindow = this.frame?.nativeElement.contentWindow;
      if (!frameWindow || frameWindow.location.pathname !== new URL(this.originalUrl()).pathname) return;
      const doc = frameWindow.document;
      const value = (id: string): string => (doc.getElementById(id) as HTMLSelectElement | null)?.value ?? '';
      const book = value('commentaryBook');
      if (!book) return;
      const intro = doc.getElementById('introSection');
      const source = doc.getElementById('sourceDetails') as HTMLDetailsElement | null;
      const state: CommentaryState = {
        book, chapter: value('commentaryChapter'), verse: value('commentaryVerse'),
        introPage: intro && !intro.classList.contains('d-none') ? value('introPage') : '',
        sourcePage: source && !source.classList.contains('d-none') ? value('sourcePage') : '',
        sourceOpen: source?.open ?? false,
        scroll: frameWindow.scrollY,
      };
      history.replaceState({ ...history.state, angularCommentaryBridge: state }, '');
    } catch (error) {
      console.warn('Não foi possível guardar a posição do comentário no histórico.', error);
    }
  };

  constructor() {
    document.title = 'Comentário bíblico · Pré-visualização Angular';
    window.addEventListener('pagehide', this.saveHistory);
  }

  ngOnDestroy(): void {
    window.removeEventListener('pagehide', this.saveHistory);
    this.observer?.disconnect();
    if (this.restoreTimer !== undefined) window.clearTimeout(this.restoreTimer);
  }

  protected onFrameLoad(): void {
    try {
      const frameWindow = this.frame?.nativeElement.contentWindow;
      if (!frameWindow || frameWindow.location.pathname !== new URL(this.originalUrl()).pathname) return;
      const doc = frameWindow.document;
      doc.addEventListener('click', (event) => {
        if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        const target = event.target as Element | null;
        const link = target?.closest('a[href]') as HTMLAnchorElement | null;
        if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return;
        const url = new URL(link.href, frameWindow.location.href);
        if (url.origin !== location.origin || !url.pathname.endsWith('.html')) return;
        if (url.pathname === frameWindow.location.pathname && url.search === frameWindow.location.search && url.hash) return;
        event.preventDefault();
        if (url.pathname === new URL(this.originalUrl()).pathname) {
          const next = new URL(location.href);
          next.search = '?view=comentario';
          for (const key of ['book', 'chapter', 'verse']) {
            const value = url.searchParams.get(key);
            if (value !== null) next.searchParams.set(key, value);
          }
          location.assign(next.href);
        } else {
          location.assign(url.href);
        }
      });
      doc.addEventListener('change', (event) => {
        const target = event.target as HTMLElement | null;
        if (!target || !['commentaryBook', 'commentaryChapter', 'commentaryVerse'].includes(target.id)) return;
        try {
          const url = new URL(location.href);
          for (const [parameter, id] of [['book', 'commentaryBook'], ['chapter', 'commentaryChapter'], ['verse', 'commentaryVerse']]) {
            const value = (doc.getElementById(id) as HTMLSelectElement | null)?.value;
            if (value) url.searchParams.set(parameter, value);
            else url.searchParams.delete(parameter);
          }
          history.replaceState(history.state, '', url.href);
          this.originalUrl.set(commentaryUrl(url.search));
        } catch (error) {
          console.warn('Não foi possível atualizar a ligação do comentário.', error);
        }
      });
      const previous = this.previous;
      if (!previous) return;
      const pageId = previous.introPage ? 'introPage' : 'sourcePage';
      const page = previous.introPage || previous.sourcePage;
      const restore = (): boolean => {
        const select = doc.getElementById(pageId) as HTMLSelectElement | null;
        if (page && (!select || !Array.from(select.options).some((option) => option.value === page))) return false;
        if (page && select) {
          select.value = page;
          select.dispatchEvent(new Event('change', { bubbles: true }));
        }
        const details = doc.getElementById('sourceDetails') as HTMLDetailsElement | null;
        if (details) details.open = previous.sourceOpen;
        frameWindow.requestAnimationFrame(() => frameWindow.scrollTo(0, previous.scroll));
        this.observer?.disconnect();
        if (this.restoreTimer !== undefined) window.clearTimeout(this.restoreTimer);
        return true;
      };
      if (restore()) return;
      this.observer?.disconnect();
      this.observer = new MutationObserver(() => restore());
      this.observer.observe(doc.body, { childList: true, subtree: true });
      this.restoreTimer = window.setTimeout(() => {
        this.observer?.disconnect();
        console.warn('Não foi possível restaurar a página original do comentário.');
      }, 15000);
    } catch (error) {
      console.warn('Não foi possível restaurar a posição do comentário.', error);
    }
  }
}
