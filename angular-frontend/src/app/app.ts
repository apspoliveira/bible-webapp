import { Component, computed, OnDestroy, signal } from '@angular/core';
import { CommentaryRanking } from './commentary-ranking';
import { HighlightRanking } from './highlight-ranking';
import { TskMarathon } from './tsk-marathon';
import { Home } from './home';
import { CommentaryBridge } from './commentary-bridge';
import { ThemeToggle } from './theme-toggle';
import { StudyReferences } from './study-references';
import { StudyTextSearch } from './study-text-search';
import { DevotionalNotes } from './devotional-notes';
import { ReadingAudio } from './reading-audio';
import { BookTranslation } from './book-translation';
import { CommentaryReader } from './commentary-reader';
import { collectionNames, loadCatalogue, parseCollection } from './study-catalogue';
import { CatalogueEntry, StudyBook, normalize, validateBook } from './study-book';
export { normalize, validateBook } from './study-book';

interface ReaderState {
  book: string;
  section: number;
  page: number;
  bookQuery: string;
  sectionQuery: string;
  scroll: number;
  channel?: string;
}

interface ReadingProgress {
  section: number;
  page: number;
}

const progressKey = 'studyReadingProgress.v1';

function readProgress(): Record<string, unknown> {
  const raw = localStorage.getItem(progressKey);
  if (!raw) return {};
  const saved: unknown = JSON.parse(raw);
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) throw new Error('Formato de progresso inválido.');
  return saved as Record<string, unknown>;
}

function progressFor(saved: Record<string, unknown>, id: string): ReadingProgress | null {
  const value = saved[id];
  if (value === undefined) return null;
  if (!value || typeof value !== 'object' || !('section' in value) || !('page' in value) ||
      !Number.isInteger(value.section) || !Number.isInteger(value.page) ||
      typeof value.section !== 'number' || typeof value.page !== 'number' || value.section < 0 || value.page < 0) {
    throw new Error('Progresso inválido para o livro selecionado.');
  }
  return { section: value.section, page: value.page };
}

@Component({
  selector: 'app-root',
  imports: [CommentaryRanking, HighlightRanking, TskMarathon, Home, CommentaryBridge, CommentaryReader, ThemeToggle, StudyReferences, StudyTextSearch, DevotionalNotes, ReadingAudio, BookTranslation],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnDestroy {
  protected readonly showingRanking = new URLSearchParams(location.search).get('view') === 'comentarios';
  protected readonly showingHighlights = new URLSearchParams(location.search).get('view') === 'palavras';
  protected readonly showingTsk = new URLSearchParams(location.search).get('view') === 'maratona';
  protected readonly showingHome = new URLSearchParams(location.search).get('view') === 'inicio';
  protected readonly showingCommentary = new URLSearchParams(location.search).get('view') === 'comentario';
  protected readonly showingCommentaryReader = new URLSearchParams(location.search).get('view') === 'comentario-angular';
  protected readonly collection = parseCollection(new URLSearchParams(location.search).get('collection'));
  protected readonly collectionName = collectionNames[this.collection];
  protected readonly allBooks = signal<CatalogueEntry[]>([]);
  protected readonly channel = signal('');
  protected readonly channels = computed(() => Array.from(new Set(this.allBooks()
    .map((item) => item.channel).filter((channel): channel is string => !!channel)))
    .sort((a, b) => a.localeCompare(b, 'pt')));
  protected readonly catalogue = computed(() => this.allBooks()
    .filter((item) => this.collection !== 'youtube' || item.channel === this.channel()));
  protected readonly bookQuery = signal('');
  protected readonly sectionQuery = signal('');
  protected readonly book = signal<StudyBook | null>(null);
  protected readonly selectedId = signal('');
  protected readonly sectionIndex = signal(0);
  protected readonly pageIndex = signal(0);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly progressError = signal('');
  protected readonly filteredBooks = computed(() => {
    const query = normalize(this.bookQuery().trim());
    return this.catalogue().filter((item) =>
      item.id === this.selectedId() || normalize(item.title).includes(query));
  });
  protected readonly visibleSections = computed(() => {
    const book = this.book();
    const query = normalize(this.sectionQuery().trim());
    return book?.sections.map((section, index) => ({ ...section, index }))
      .filter((section) => section.index === this.sectionIndex() ||
        normalize(section.title).includes(query)) ?? [];
  });
  protected readonly currentSection = computed(() => this.book()?.sections[this.sectionIndex()]);
  protected readonly pageCount = computed(() => {
    const book = this.book();
    if (!book) return 0;
    const index = this.sectionIndex();
    const end = book.sections[index + 1]?.start ?? book.lines.length;
    return Math.max(1, Math.ceil((end - book.sections[index].start) / 40));
  });
  protected readonly pageLines = computed(() => {
    const book = this.book();
    if (!book) return [];
    const index = this.sectionIndex();
    const start = book.sections[index].start + this.pageIndex() * 40;
    const end = Math.min(start + 40, book.sections[index + 1]?.start ?? book.lines.length);
    return book.lines.slice(start, end).filter((line) => line.trim());
  });
  protected readonly legacyUrl = computed(() => {
    const params = new URLSearchParams({ studyBook: this.selectedId() });
    if (this.collection !== 'study') params.set('collection', this.collection);
    const section = this.currentSection();
    if (section) params.set('sourceLine', String(section.start + this.pageIndex() * 40));
    return new URL('study-library.html?' + params, this.rootUrl).href;
  });

  private readonly rootUrl = new URL('../../../../', document.baseURI);
  private request = 0;
  private destroyed = false;
  private readonly saveHistory = (): void => {
    try {
      const state: ReaderState = {
        book: this.selectedId(), section: this.sectionIndex(), page: this.pageIndex(),
        bookQuery: this.bookQuery(), sectionQuery: this.sectionQuery(), scroll: window.scrollY, channel: this.channel(),
      };
      history.replaceState({ ...history.state, angularReader: state }, '');
    } catch (error) {
      console.warn('Não foi possível guardar a posição no histórico.', error);
    }
  };

  constructor() {
    if (this.showingRanking || this.showingHighlights || this.showingTsk || this.showingHome || this.showingCommentary || this.showingCommentaryReader) return;
    document.title = this.collectionName + ' · Pré-visualização Angular';
    window.addEventListener('pagehide', this.saveHistory);
    if (!window.STUDY_BOOKS || !window.StudyBookPaths) {
      this.error.set('Não foi possível carregar o catálogo dos livros. Abra esta página pelo servidor da aplicação.');
      return;
    }
    void this.initCatalogue();
  }

  private async initCatalogue(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const entries = await loadCatalogue(this.collection, window.STUDY_BOOKS ?? []);
      if (this.destroyed) return;
      entries.sort((a, b) => a.title.localeCompare(b.title, 'pt'));
      this.allBooks.set(entries);
    } catch (error) {
      if (this.destroyed) return;
      this.error.set('Não foi possível carregar o catálogo: ' + (error instanceof Error ? error.message : String(error)));
      this.loading.set(false);
      return;
    }
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const previous = navigation?.type === 'back_forward' ? history.state?.angularReader as ReaderState | undefined : undefined;
    let lastBook: string | undefined;
    try {
      const saved = readProgress();
      if (typeof saved['_lastBookId'] === 'string') lastBook = saved['_lastBookId'];
    } catch (error) {
      this.showProgressError(error);
    }
    const params = new URLSearchParams(location.search);
    const requested = previous?.book ?? params.get('studyBook') ?? lastBook;
    if (this.collection === 'youtube') {
      const requestedChannel = this.allBooks().find((entry) => entry.id === requested)?.channel;
      this.channel.set(requestedChannel ?? previous?.channel ?? params.get('channel') ?? this.channels()[0] ?? '');
      if (!this.channels().includes(this.channel())) this.channel.set(this.channels()[0] ?? '');
    }
    const first = this.catalogue().find((entry) => entry.id === requested) ?? this.catalogue()[0];
    const line = params.get('sourceLine');
    if (first) void this.loadBook(first.id, previous?.book === first.id ? previous : undefined,
      line !== null ? Number(line) : undefined);
    else {
      this.loading.set(false);
      this.error.set('Não foram encontrados livros nesta coleção.');
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    ++this.request;
    window.removeEventListener('pagehide', this.saveHistory);
  }

  protected async loadBook(id: string, previous?: ReaderState, sourceLine?: number): Promise<void> {
    const item = this.catalogue().find((entry) => entry.id === id);
    if (!item || !window.StudyBookPaths) {
      this.error.set('O livro selecionado não está no catálogo.');
      return;
    }
    const request = ++this.request;
    this.selectedId.set(id);
    this.book.set(null);
    this.loading.set(true);
    this.error.set('');
    this.sectionIndex.set(0);
    this.pageIndex.set(0);
    this.sectionQuery.set('');
    try {
      const url = new URL(window.StudyBookPaths.path(id, item), this.rootUrl);
      const response = await fetch(url);
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const loaded = validateBook(await response.json(), id);
      if (request === this.request) {
        this.book.set(loaded);
        if (previous) {
          this.bookQuery.set(previous.bookQuery);
          this.sectionQuery.set(previous.sectionQuery);
          this.sectionIndex.set(Math.max(0, Math.min(loaded.sections.length - 1, previous.section)));
          this.pageIndex.set(Math.max(0, Math.min(this.pageCount() - 1, previous.page)));
          requestAnimationFrame(() => window.scrollTo(0, previous.scroll));
        } else if (sourceLine !== undefined) {
          this.openReferenceLine({ bookId: id, line: sourceLine });
        } else {
          try {
            const progress = progressFor(readProgress(), id);
            if (progress) {
              this.sectionIndex.set(Math.min(loaded.sections.length - 1, progress.section));
              this.pageIndex.set(Math.min(this.pageCount() - 1, progress.page));
            }
          } catch (error) {
            this.showProgressError(error);
          }
        }
        this.saveReadingProgress();
      }
    } catch (error) {
      if (request === this.request) {
        this.error.set('Não foi possível carregar «' + item.title + '»: ' +
          (error instanceof Error ? error.message : String(error)));
      }
    } finally {
      if (request === this.request) this.loading.set(false);
    }
  }

  protected updateBookQuery(event: Event): void {
    this.bookQuery.set((event.target as HTMLInputElement).value);
  }

  protected updateSectionQuery(event: Event): void {
    this.sectionQuery.set((event.target as HTMLInputElement).value);
  }

  protected changeBook(event: Event): void {
    void this.loadBook((event.target as HTMLSelectElement).value);
  }

  protected changeChannel(event: Event): void {
    this.channel.set((event.target as HTMLSelectElement).value);
    const first = this.catalogue()[0];
    if (first) void this.loadBook(first.id);
  }

  protected selectSection(index: number): void {
    this.sectionIndex.set(index);
    this.pageIndex.set(0);
    this.saveReadingProgress();
  }

  protected movePage(delta: number): void {
    const next = this.pageIndex() + delta;
    if (next >= 0 && next < this.pageCount()) {
      this.pageIndex.set(next);
      this.saveReadingProgress();
    }
  }

  protected openReferenceLine(match: { bookId: string; line: number }): void {
    const { bookId, line } = match;
    const book = this.book();
    if (book && bookId !== book.id) {
      const url = new URL(location.href);
      const params = new URLSearchParams({ studyBook: bookId, sourceLine: String(line) });
      if (this.collection !== 'prophecy') params.set('collection', this.collection);
      url.search = params.toString();
      location.assign(url.href);
      return;
    }
    if (!book || !Number.isInteger(line) || line < 0 || line >= book.lines.length) {
      this.error.set('Não foi possível abrir o contexto: a linha da referência é inválida.');
      return;
    }
    let index = 0;
    for (let i = 1; i < book.sections.length && book.sections[i].start <= line; i++) index = i;
    this.sectionIndex.set(index);
    this.pageIndex.set(Math.floor((line - book.sections[index].start) / 40));
    this.saveReadingProgress();
    document.getElementById('readingTitle')?.scrollIntoView({ block: 'start' });
  }

  private showProgressError(error: unknown): void {
    this.progressError.set('Não foi possível ler ou guardar o progresso; os dados existentes foram preservados: ' +
      (error instanceof Error ? error.message : String(error)));
  }

  private saveReadingProgress(): void {
    const book = this.book();
    const section = this.currentSection();
    if (!book || !section) return;
    try {
      const saved = readProgress();
      progressFor(saved, book.id);
      saved[book.id] = {
        section: this.sectionIndex(), page: this.pageIndex(), sectionTitle: section.title,
        totalSections: book.sections.length, bookTitle: book.title, updatedAt: Date.now(),
      };
      saved['_lastBookId'] = book.id;
      localStorage.setItem(progressKey, JSON.stringify(saved));
      this.progressError.set('');
    } catch (error) {
      this.showProgressError(error);
    }
  }
}
