import { Component, computed, input, OnDestroy, OnInit, output, signal } from '@angular/core';
import { CatalogueEntry, StudyBook, bookContext, normalize, validateBook } from './study-book';
import { rootUrl } from './shared-data';

type SearchScope = 'book' | 'collection';
interface Match { bookId: string; line: number }
interface SearchState {
  bookId: string;
  expanded: boolean;
  scope: SearchScope;
  query: string;
  activeQuery: string;
  activeScope: SearchScope;
  occurrence: number;
}

@Component({
  selector: 'app-study-text-search',
  templateUrl: './study-text-search.html',
  styleUrl: './study-references.css',
})
export class StudyTextSearch implements OnInit, OnDestroy {
  readonly book = input.required<StudyBook>();
  readonly catalogue = input<CatalogueEntry[] | null>(null);
  readonly openLine = output<Match>();
  protected readonly expanded = signal(false);
  protected readonly scope = signal<SearchScope>('book');
  protected readonly query = signal('');
  protected readonly activeQuery = signal('');
  private readonly activeScope = signal<SearchScope>('book');
  protected readonly matches = signal<Match[]>([]);
  protected readonly occurrence = signal(0);
  protected readonly loading = signal(false);
  protected readonly scanned = signal(0);
  protected readonly total = signal(0);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly contextLoading = signal(false);
  protected readonly contextError = signal('');
  protected readonly contextBook = signal<StudyBook | null>(null);
  protected readonly currentMatch = computed(() => this.matches()[this.occurrence()]);
  protected readonly context = computed(() => {
    const book = this.contextBook();
    const match = this.currentMatch();
    return book && match && book.id === match.bookId ? bookContext(book, match.line) : null;
  });
  private searchRequest = 0;
  private contextRequest = 0;
  private controller: AbortController | null = null;
  private destroyed = false;
  private cachedBook: StudyBook | null = null;
  private readonly saveHistory = (): void => {
    try {
      const state: SearchState = {
        bookId: this.book().id, expanded: this.expanded(), scope: this.scope(),
        query: this.query(), activeQuery: this.activeQuery(), activeScope: this.activeScope(), occurrence: this.occurrence(),
      };
      history.replaceState({ ...history.state, angularStudyTextSearch: state }, '');
    } catch (error) {
      console.warn('Não foi possível guardar a pesquisa de texto no histórico.', error);
    }
  };

  ngOnInit(): void {
    window.addEventListener('pagehide', this.saveHistory);
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const previous = navigation?.type === 'back_forward' ? history.state?.angularStudyTextSearch as SearchState | undefined : undefined;
    if (previous?.bookId === this.book().id && previous.expanded) {
      this.expanded.set(true);
      this.scope.set(previous.scope === 'collection' ? 'collection' : 'book');
      this.query.set(typeof previous.query === 'string' ? previous.query : '');
      if (typeof previous.activeQuery === 'string' && previous.activeQuery.trim()) {
        void this.search(previous.activeQuery, previous.occurrence,
          previous.activeScope === 'collection' ? 'collection' : 'book');
      }
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.controller?.abort();
    window.removeEventListener('pagehide', this.saveHistory);
  }

  protected changeQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected changeScope(event: Event): void {
    this.scope.set((event.target as HTMLSelectElement).value === 'collection' ? 'collection' : 'book');
  }

  protected cancel(): void {
    ++this.searchRequest;
    this.controller?.abort();
    this.controller = null;
    this.loading.set(false);
    this.activeQuery.set('');
    this.matches.set([]);
    this.notice.set('Pesquisa cancelada.');
  }

  protected async search(query = this.query(), occurrence = 0, searchScope = this.scope()): Promise<void> {
    const text = query.trim();
    const needle = normalize(text);
    if (needle.length < 2) {
      this.error.set('Escreva pelo menos 2 caracteres para pesquisar.');
      return;
    }
    const request = ++this.searchRequest;
    ++this.contextRequest;
    this.controller?.abort();
    const controller = new AbortController();
    this.controller = controller;
    this.loading.set(true);
    this.error.set('');
    this.notice.set('');
    this.activeQuery.set(text);
    this.activeScope.set(searchScope);
    this.matches.set([]);
    this.occurrence.set(Number.isInteger(occurrence) ? Math.max(0, occurrence) : 0);
    this.contextBook.set(null);
    this.contextError.set('');
    this.contextLoading.set(false);
    this.scanned.set(0);
    try {
      const catalogue = this.catalogue() ?? window.STUDY_BOOKS?.filter((item) => item.collection === 'prophecy');
      if (!catalogue || !window.StudyBookPaths) throw new Error('Catálogo dos livros indisponível.');
      const items = searchScope === 'collection'
        ? [...catalogue].sort((a, b) => a.title.localeCompare(b.title, 'pt'))
        : catalogue.filter((item) => item.id === this.book().id);
      if (!items.length) throw new Error('Não foram encontrados livros para pesquisar.');
      this.total.set(items.length);
      const matches: Match[] = [];
      for (const item of items) {
        let book: StudyBook;
        try {
          if (item.id === this.book().id) {
            book = this.book();
          } else {
            const response = await fetch(new URL(window.StudyBookPaths.path(item.id, item), rootUrl), { signal: controller.signal });
            if (!response.ok) throw new Error('HTTP ' + response.status);
            book = validateBook(await response.json(), item.id);
          }
        } catch (error) {
          if (request !== this.searchRequest || this.destroyed) return;
          throw new Error('Não foi possível pesquisar em «' + item.title + '»: ' +
            (error instanceof Error ? error.message : String(error)));
        }
        if (request !== this.searchRequest || this.destroyed) return;
        book.lines.forEach((line, index) => {
          if (normalize(line).includes(needle)) matches.push({ bookId: book.id, line: index });
        });
        this.scanned.update((count) => count + 1);
      }
      if (request !== this.searchRequest || this.destroyed) return;
      this.matches.set(matches);
      this.occurrence.set(Number.isInteger(occurrence) ? Math.max(0, Math.min(matches.length - 1, occurrence)) : 0);
      void this.refreshContext();
    } catch (error) {
      if (request === this.searchRequest && !this.destroyed) {
        this.activeQuery.set('');
        this.error.set('Pesquisa incompleta: ' + (error instanceof Error ? error.message : String(error)));
      }
    } finally {
      if (request === this.searchRequest && !this.destroyed) {
        this.controller = null;
        this.loading.set(false);
      }
    }
  }

  protected move(delta: number): void {
    const next = this.occurrence() + delta;
    if (next >= 0 && next < this.matches().length) {
      this.occurrence.set(next);
      void this.refreshContext();
    }
  }

  protected async refreshContext(): Promise<void> {
    const request = ++this.contextRequest;
    const match = this.currentMatch();
    this.contextBook.set(null);
    this.contextError.set('');
    if (!match) {
      this.contextLoading.set(false);
      return;
    }
    this.contextLoading.set(true);
    try {
      let book = match.bookId === this.book().id ? this.book() :
        this.cachedBook?.id === match.bookId ? this.cachedBook : null;
      if (!book) {
        const catalogue = this.catalogue() ?? window.STUDY_BOOKS?.filter((entry) => entry.collection === 'prophecy');
        const item = catalogue?.find((entry) => entry.id === match.bookId);
        if (!item || !window.StudyBookPaths) throw new Error('Livro não encontrado no catálogo.');
        const response = await fetch(new URL(window.StudyBookPaths.path(item.id, item), rootUrl));
        if (!response.ok) throw new Error('HTTP ' + response.status);
        book = validateBook(await response.json(), item.id);
        this.cachedBook = book;
      }
      if (!book.lines[match.line] || !normalize(book.lines[match.line]).includes(normalize(this.activeQuery()))) {
        throw new Error('O livro mudou desde a pesquisa; pesquise novamente.');
      }
      if (request === this.contextRequest && !this.destroyed) this.contextBook.set(book);
    } catch (error) {
      if (request === this.contextRequest && !this.destroyed) {
        this.contextError.set('Não foi possível carregar a ocorrência: ' +
          (error instanceof Error ? error.message : String(error)));
      }
    } finally {
      if (request === this.contextRequest && !this.destroyed) this.contextLoading.set(false);
    }
  }
}
