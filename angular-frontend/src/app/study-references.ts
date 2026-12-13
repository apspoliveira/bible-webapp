import { Component, computed, input, OnDestroy, OnInit, output, signal } from '@angular/core';
import { StudyBook, bookContext, validateBook } from './study-book';
import { BibleBook, loadScript, rootUrl } from './shared-data';

type ReferenceTree = Record<string, Record<string, number[]>>;
type Scope = 'book' | 'collection';
interface ReferenceIndex {
  version: 1;
  books: { id: string; title: string }[];
  references: Record<string, [number, number][]>;
}
interface Match { bookId: string; line: number }

interface ReferenceState {
  bookId: string;
  expanded: boolean;
  bibleBook: string;
  chapter: string;
  verse: string;
  occurrence: number;
  scope?: Scope;
}

declare global {
  interface Window {
    StudyReferenceOptions?: {
      build(references: Record<string, number[]>, bible: BibleBook[], lineCount: number): ReferenceTree;
    };
  }
}

@Component({
  selector: 'app-study-references',
  templateUrl: './study-references.html',
  styleUrl: './study-references.css',
})
export class StudyReferences implements OnInit, OnDestroy {
  readonly book = input.required<StudyBook>();
  readonly collectionEnabled = input(true);
  readonly openLine = output<Match>();
  protected readonly expanded = signal(false);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly bible = signal<BibleBook[]>([]);
  protected readonly tree = signal<ReferenceTree | null>(null);
  protected readonly bibleBook = signal('');
  protected readonly chapter = signal('');
  protected readonly verse = signal('');
  protected readonly occurrence = signal(0);
  protected readonly scope = signal<Scope>('book');
  protected readonly contextLoading = signal(false);
  protected readonly contextError = signal('');
  protected readonly contextBook = signal<StudyBook | null>(null);
  private readonly collectionIndex = signal<ReferenceIndex | null>(null);
  private currentTree: ReferenceTree | null = null;
  private collectionTree: ReferenceTree | null = null;
  private contextRequest = 0;
  private scopeRequest = 0;
  private readonly loadedBooks = new Map<string, StudyBook>();
  protected readonly bibleBooks = computed(() => Object.keys(this.tree() ?? {}).sort((a, b) => Number(a) - Number(b)));
  protected readonly chapters = computed(() => Object.keys(this.tree()?.[this.bibleBook()] ?? {}).sort((a, b) => Number(a) - Number(b)));
  protected readonly verses = computed(() => this.tree()?.[this.bibleBook()]?.[this.chapter()] ?? []);
  protected readonly matches = computed(() => {
    const key = [this.bibleBook(), this.chapter(), this.verse()].join('.');
    if (this.scope() === 'book') {
      return (this.book().references?.[key] ?? []).map((line) => ({ bookId: this.book().id, line }));
    }
    const index = this.collectionIndex();
    return (index?.references[key] ?? []).map(([book, line]) => ({ bookId: index!.books[book].id, line }));
  });
  protected readonly currentMatch = computed(() => this.matches()[this.occurrence()]);
  protected readonly currentLine = computed(() => this.currentMatch()?.line);
  protected readonly context = computed(() => {
    const line = this.currentLine();
    if (line === undefined) return null;
    const book = this.contextBook();
    if (!book || book.id !== this.currentMatch()?.bookId) return null;
    return bookContext(book, line);
  });
  private destroyed = false;
  private readonly saveHistory = (): void => {
    try {
      const state: ReferenceState = {
        bookId: this.book().id, expanded: this.expanded(), bibleBook: this.bibleBook(),
        chapter: this.chapter(), verse: this.verse(), occurrence: this.occurrence(), scope: this.scope(),
      };
      history.replaceState({ ...history.state, angularStudyReferences: state }, '');
    } catch (error) {
      console.warn('Não foi possível guardar a pesquisa de referências no histórico.', error);
    }
  };

  ngOnInit(): void {
    window.addEventListener('pagehide', this.saveHistory);
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const previous = navigation?.type === 'back_forward' ? history.state?.angularStudyReferences as ReferenceState | undefined : undefined;
    if (previous?.bookId === this.book().id && previous.expanded) void this.open(previous);
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    window.removeEventListener('pagehide', this.saveHistory);
  }

  protected async open(previous?: ReferenceState): Promise<void> {
    this.expanded.set(true);
    if (this.tree()) return;
    this.loading.set(true);
    this.error.set('');
    try {
      if (!window.BIBLE_PT) await loadScript('data/bible_pt.js');
      if (!window.StudyReferenceOptions) await loadScript('src/js/study-reference-options.js');
      if (!window.BIBLE_PT || !window.StudyReferenceOptions) throw new Error('Os dados bíblicos não foram carregados.');
      const references = this.book().references;
      if (!references || typeof references !== 'object' || Array.isArray(references)) {
        throw new Error('O índice de referências deste livro não está disponível.');
      }
      const tree = window.StudyReferenceOptions.build(references, window.BIBLE_PT, this.book().lines.length);
      if (this.destroyed) return;
      this.bible.set(window.BIBLE_PT);
      this.currentTree = tree;
      await this.setScope(this.collectionEnabled() && previous?.scope === 'collection' ? 'collection' : 'book', previous);
    } catch (error) {
      if (!this.destroyed) this.error.set('Não foi possível preparar as referências: ' +
        (error instanceof Error ? error.message : String(error)));
    } finally {
      if (!this.destroyed) this.loading.set(false);
    }
  }

  protected close(): void {
    this.expanded.set(false);
  }

  protected changeScope(event: Event): void {
    void this.setScope((event.target as HTMLSelectElement).value === 'collection' ? 'collection' : 'book');
  }

  private async setScope(scope: Scope, previous?: ReferenceState): Promise<void> {
    const request = ++this.scopeRequest;
    ++this.contextRequest;
    this.scope.set(scope);
    this.loading.set(true);
    this.error.set('');
    this.contextError.set('');
    try {
      if (scope === 'collection' && !this.collectionIndex()) {
        const response = await fetch(new URL('prophecy-reference-index.json', document.baseURI));
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const value: unknown = await response.json();
        const index = this.validateIndex(value);
        const references: Record<string, number[]> = Object.create(null);
        for (const key of Object.keys(index.references)) references[key] = [0];
        const tree = window.StudyReferenceOptions!.build(references, this.bible(), 1);
        if (request !== this.scopeRequest || this.destroyed) return;
        this.collectionIndex.set(index);
        this.collectionTree = tree;
      }
      if (request !== this.scopeRequest || this.destroyed) return;
      this.tree.set(scope === 'book' ? this.currentTree : this.collectionTree);
      this.selectBook(previous?.bibleBook ?? this.bibleBook());
      if (previous && this.chapters().includes(previous.chapter)) this.selectChapter(previous.chapter);
      if (previous && this.verses().includes(Number(previous.verse))) this.verse.set(previous.verse);
      if (previous && Number.isInteger(previous.occurrence)) {
        this.occurrence.set(Math.max(0, Math.min(this.matches().length - 1, previous.occurrence)));
      }
      void this.refreshContext();
    } catch (error) {
      if (request === this.scopeRequest && !this.destroyed) {
        this.error.set('Não foi possível preparar as referências: ' +
          (error instanceof Error ? error.message : String(error)));
      }
    } finally {
      if (request === this.scopeRequest && !this.destroyed) this.loading.set(false);
    }
  }

  private validateIndex(value: unknown): ReferenceIndex {
    if (!value || typeof value !== 'object' || !('version' in value) || value.version !== 1 ||
        !('books' in value) || !Array.isArray(value.books) ||
        !('references' in value) || !value.references || typeof value.references !== 'object' || Array.isArray(value.references)) {
      throw new Error('Índice da coleção inválido.');
    }
    const books = value.books;
    const ids = new Set<string>();
    for (const book of books) {
      if (!book || typeof book.id !== 'string' || typeof book.title !== 'string' || ids.has(book.id) ||
          !window.STUDY_BOOKS?.some((item) => item.collection === 'prophecy' && item.id === book.id)) {
        throw new Error('Catálogo do índice da coleção inválido.');
      }
      ids.add(book.id);
    }
    if (ids.size !== window.STUDY_BOOKS?.filter((item) => item.collection === 'prophecy').length) {
      throw new Error('O índice da coleção não corresponde ao catálogo; gere novamente a aplicação.');
    }
    for (const entries of Object.values(value.references)) {
      if (!Array.isArray(entries) || !entries.length || entries.some((entry) =>
        !Array.isArray(entry) || entry.length !== 2 ||
        !Number.isInteger(entry[0]) || entry[0] < 0 || entry[0] >= books.length ||
        !Number.isInteger(entry[1]) || entry[1] < 0)) {
        throw new Error('Ocorrência inválida no índice da coleção.');
      }
    }
    return value as ReferenceIndex;
  }

  protected retry(): void {
    if (this.currentTree) void this.setScope(this.scope());
    else void this.open();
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
      let book = match.bookId === this.book().id ? this.book() : this.loadedBooks.get(match.bookId);
      if (!book) {
        const item = window.STUDY_BOOKS?.find((entry) => entry.id === match.bookId && entry.collection === 'prophecy');
        if (!item || !window.StudyBookPaths) throw new Error('Livro não encontrado no catálogo.');
        const response = await fetch(new URL(window.StudyBookPaths.path(item.id, item), rootUrl));
        if (!response.ok) throw new Error('HTTP ' + response.status);
        book = validateBook(await response.json(), match.bookId);
        this.loadedBooks.set(match.bookId, book);
      }
      const key = [this.bibleBook(), this.chapter(), this.verse()].join('.');
      if (match.line >= book.lines.length || !book.references?.[key]?.includes(match.line)) {
        throw new Error('O índice da coleção está desatualizado ou inválido; gere novamente a aplicação.');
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

  protected selectBook(value: string): void {
    this.bibleBook.set(this.bibleBooks().includes(value) ? value : this.bibleBooks()[0] ?? '');
    this.selectChapter('');
  }

  protected selectChapter(value: string): void {
    this.chapter.set(this.chapters().includes(value) ? value : this.chapters()[0] ?? '');
    this.verse.set(this.verses()[0]?.toString() ?? '');
    this.occurrence.set(0);
  }

  protected changeBook(event: Event): void {
    this.selectBook((event.target as HTMLSelectElement).value);
    void this.refreshContext();
  }

  protected changeChapter(event: Event): void {
    this.selectChapter((event.target as HTMLSelectElement).value);
    void this.refreshContext();
  }

  protected changeVerse(event: Event): void {
    this.verse.set((event.target as HTMLSelectElement).value);
    this.occurrence.set(0);
    void this.refreshContext();
  }

  protected move(delta: number): void {
    const next = this.occurrence() + delta;
    if (next >= 0 && next < this.matches().length) {
      this.occurrence.set(next);
      void this.refreshContext();
    }
  }
}
