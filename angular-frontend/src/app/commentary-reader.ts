import { Component, computed, OnDestroy, signal } from '@angular/core';
import { BibleBook, loadScript, rootUrl } from './shared-data';
import { ThemeToggle } from './theme-toggle';
import { translateLocal } from './local-translation';

interface CommentaryEntry { page: number; paragraphs: string[]; source_note?: string }
interface CommentaryDocument {
  version: 1;
  index: { pages: number; chapters: Record<string, number> };
  entries: Record<string, Record<string, CommentaryEntry[]>>;
  pages: string[];
}
interface ReaderState { source?: CommentarySource; book: string; chapter: number; verse: number; page: number; sourceOpen: boolean; scroll: number }
interface Citation { book: number; chapter: number; verse: number }
type CommentarySource = 'sda' | 'andrews';

declare global {
  interface Window {
    CommentaryReferences?: { extract(text: string, book: number, chapter: number): number[][] };
  }
}

const introductions = [
  ['intro', 'Volume 1 — Introdução geral'],
  ['intro2', 'Volume 2 — O mundo antigo, calendário e cronologia'],
  ['intro3a', 'Volume 3 — Poesia e música na Bíblia'],
  ['intro3b', 'Volume 3 — O mundo antigo (586–400 a.C.)'],
  ['intro4', 'Volume 4 — Cronologia dos profetas do Antigo Testamento'],
  ['intro5a', 'Volume 5 — Entre os Testamentos, literatura e texto do Novo Testamento'],
  ['intro5b', 'Volume 5 — Os quatro Evangelhos e cronologia do Novo Testamento'],
  ['intro6a', 'Volume 6 — A Igreja Cristã primitiva'],
  ['intro6b', 'Volume 6 — História romana nos tempos do Novo Testamento'],
  ['intro6c', 'Volume 6 — Cronologia de Atos e das epístolas paulinas'],
  ['intro7a', 'Volume 7 — A Igreja medieval'],
  ['intro7b', 'Volume 7 — João e a ilha de Patmos'],
] as const;

function validateDocument(value: unknown): CommentaryDocument {
  if (!value || typeof value !== 'object' || !('version' in value) || value.version !== 1 ||
      !('index' in value) || !value.index || typeof value.index !== 'object' ||
      !('pages' in value.index) || !Number.isInteger(value.index.pages) ||
      !('chapters' in value.index) || !value.index.chapters || typeof value.index.chapters !== 'object' ||
      Array.isArray(value.index.chapters) || !('pages' in value) || !Array.isArray(value.pages) ||
      !value.pages.length || value.pages.length !== value.index.pages || !value.pages.every((page) => typeof page === 'string') ||
      !('entries' in value) || !value.entries || typeof value.entries !== 'object' || Array.isArray(value.entries)) {
    throw new Error('Dados do comentário inválidos.');
  }
  return value as CommentaryDocument;
}

@Component({
  selector: 'app-commentary-reader',
  imports: [ThemeToggle],
  templateUrl: './commentary-reader.html',
  styleUrls: ['./commentary-ranking.css', './commentary-reader.css'],
})
export class CommentaryReader implements OnDestroy {
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly source = signal<CommentarySource>('sda');
  protected readonly andrewsBooks = signal<string[]>([]);
  protected readonly bible = signal<BibleBook[]>([]);
  protected readonly ids = signal<string[]>([]);
  protected readonly selected = signal('intro');
  protected readonly chapter = signal(1);
  protected readonly verse = signal(1);
  protected readonly page = signal(1);
  protected readonly sourceOpen = signal(false);
  protected readonly document = signal<CommentaryDocument | null>(null);
  protected readonly entries = signal<CommentaryEntry[]>([]);
  protected readonly citations = signal<Citation[]>([]);
  protected readonly translations = signal<string[][]>([]);
  protected readonly translating = signal(false);
  protected readonly translationError = signal('');
  protected readonly translatedCount = signal(0);
  protected readonly introductions = introductions;
  protected readonly bookIndex = computed(() => this.ids().indexOf(this.selected()));
  protected readonly chapters = computed(() => this.bible()[this.bookIndex()]?.chapters ?? []);
  protected readonly verses = computed(() => this.chapters()[this.chapter() - 1] ?? []);
  protected readonly pageNumbers = computed(() => Array.from({ length: this.document()?.pages.length ?? 0 }, (_, i) => i + 1));
  protected readonly pageText = computed(() => this.document()?.pages[this.page() - 1] ||
    (this.source() === 'andrews'
      ? 'O texto desta página ainda não foi revisto e não está disponível.'
      : 'Esta página não contém texto extraível; imagens não foram incluídas.'));
  protected readonly verseText = computed(() => this.verses()[this.verse() - 1] ?? '');
  protected readonly bridgeUrl = computed(() => {
    const params = new URLSearchParams({ view: 'comentario', book: this.selected() });
    if (this.source() === 'andrews') params.set('source', 'andrews');
    if (this.bookIndex() >= 0) {
      params.set('chapter', String(this.chapter()));
      params.set('verse', String(this.verse()));
    }
    return '?' + params;
  });
  private request = 0;
  private translationRequest = 0;
  private translationController: AbortController | null = null;
  private destroyed = false;
  private readonly saveHistory = (): void => {
    try {
      const state: ReaderState = {
        source: this.source(), book: this.selected(), chapter: this.chapter(), verse: this.verse(), page: this.page(),
        sourceOpen: this.sourceOpen(), scroll: window.scrollY,
      };
      history.replaceState({ ...history.state, angularCommentaryReader: state }, '');
    } catch (error) {
      console.warn('Não foi possível guardar a posição do comentário no histórico.', error);
    }
  };

  constructor() {
    document.title = 'Comentário bíblico · Leitura Angular';
    window.addEventListener('pagehide', this.saveHistory);
    void this.init();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    ++this.request;
    this.cancelTranslation();
    window.removeEventListener('pagehide', this.saveHistory);
  }

  private async init(): Promise<void> {
    try {
      if (!window.BIBLE_PT) await loadScript('data/bible_pt.js');
      if (!window.COMMENTARY_BOOK_IDS) await loadScript('src/js/commentary-books.js');
      if (!window.CommentaryReferences) {
        await loadScript('src/js/refs.js');
        await loadScript('src/js/commentary-references.js');
      }
      if (!window.BIBLE_PT || !window.COMMENTARY_BOOK_IDS || !window.CommentaryReferences) {
        throw new Error('Dados bíblicos ou catálogo de comentários indisponíveis.');
      }
      if (!window.COMMENTARY_BOOK_IDS.length || window.COMMENTARY_BOOK_IDS.some((id, index) =>
        typeof id !== 'string' || typeof window.BIBLE_PT?.[index]?.name !== 'string' ||
        !Array.isArray(window.BIBLE_PT?.[index]?.chapters))) {
        throw new Error('Dados bíblicos ou catálogo de comentários inválidos.');
      }
      if (this.destroyed) return;
      this.bible.set(window.BIBLE_PT);
      this.ids.set(window.COMMENTARY_BOOK_IDS);
      const params = new URLSearchParams(location.search);
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
      const previous = navigation?.type === 'back_forward' ? history.state?.angularCommentaryReader as ReaderState | undefined : undefined;
      const requestedSource = previous?.source ?? (params.get('source') === 'andrews' ? 'andrews' : 'sda');
      this.source.set(requestedSource);
      if (requestedSource === 'andrews') void this.loadAndrewsManifest();
      const book = previous?.book ?? params.get('book') ?? 'intro';
      if (!this.ids().includes(book) && !introductions.some(([id]) => id === book)) {
        throw new Error('Documento de comentário não encontrado.');
      }
      this.selected.set(book);
      this.chapter.set(this.bounded(previous?.chapter ?? Number(params.get('chapter') || 1), this.chapters().length));
      this.verse.set(this.bounded(previous?.verse ?? Number(params.get('verse') || 1), this.verses().length));
      await this.load(previous);
    } catch (error) {
      if (!this.destroyed) {
        this.error.set('Não foi possível preparar o comentário: ' + (error instanceof Error ? error.message : String(error)));
        this.loading.set(false);
      }
    }
  }

  private bounded(value: number, limit: number): number {
    return Number.isInteger(value) && value >= 1 && value <= limit ? value : 1;
  }

  private async load(previous?: ReaderState): Promise<void> {
    this.resetTranslation();
    const request = ++this.request;
    this.loading.set(true);
    this.error.set('');
    this.document.set(null);
    this.entries.set([]);
    this.citations.set([]);
    this.sourceOpen.set(false);
    try {
      const folder = this.source() === 'andrews' ? 'data/commentary-andrews/' : 'data/commentary/';
      const response = await fetch(new URL(folder + encodeURIComponent(this.selected()) + '.json', rootUrl),
        { cache: 'no-cache' });
      if (!response.ok) {
        if (this.source() === 'andrews' && response.status === 404) {
          throw new Error('Este livro ainda não foi importado para o Comentário Andrews.');
        }
        throw new Error('HTTP ' + response.status);
      }
      const data = validateDocument(await response.json());
      if (this.destroyed || request !== this.request) return;
      this.document.set(data);
      this.updateVerse(previous?.page);
      if (previous) {
        this.sourceOpen.set(Boolean(previous.sourceOpen));
        if (Number.isFinite(previous.scroll)) requestAnimationFrame(() => window.scrollTo(0, previous.scroll));
      }
    } catch (error) {
      if (!this.destroyed && request === this.request) {
        this.error.set('Não foi possível carregar o comentário: ' + (error instanceof Error ? error.message : String(error)));
      }
    } finally {
      if (!this.destroyed && request === this.request) this.loading.set(false);
    }
  }

  private updateVerse(preferredPage?: number): void {
    const data = this.document();
    if (!data) return;
    const index = this.bookIndex();
    if (index < 0) {
      this.page.set(this.bounded(preferredPage ?? 1, data.pages.length));
      return;
    }
    const chapter = data.entries[String(this.chapter())];
    const defaultPage = data.index.chapters[String(this.chapter())];
    const unreviewedChapter = this.source() === 'andrews' && chapter === undefined && defaultPage === undefined;
    if ((!chapter || !Number.isInteger(defaultPage) || defaultPage < 1 || defaultPage > data.pages.length) &&
        !unreviewedChapter) {
      throw new Error('Capítulo não encontrado nos dados do comentário.');
    }
    const entries = chapter?.[String(this.verse())] ?? [];
    if (!Array.isArray(entries) || entries.some((entry) => !entry || !Number.isInteger(entry.page) ||
        entry.page < 1 || entry.page > data.pages.length || !Array.isArray(entry.paragraphs) ||
        !entry.paragraphs.every((paragraph) => typeof paragraph === 'string') ||
        (entry.source_note !== undefined && typeof entry.source_note !== 'string'))) {
      throw new Error('Entradas do comentário inválidas.');
    }
    this.entries.set(entries);
    this.page.set(this.bounded(preferredPage ?? entries[0]?.page ?? defaultPage ?? 1, data.pages.length));
    const found: Citation[] = [];
    const seen = new Set<string>();
    for (const entry of entries) for (const paragraph of entry.paragraphs) {
      for (const [book, chapterNumber, start, end] of window.CommentaryReferences!.extract(paragraph, index, this.chapter())) {
        const cited = this.bible()[book]?.chapters[chapterNumber - 1];
        if (!cited || start < 1 || end < start || start > cited.length) continue;
        for (let verse = start; verse <= Math.min(end, cited.length); verse++) {
          const key = [book, chapterNumber, verse].join('.');
          if (!seen.has(key)) {
            seen.add(key);
            found.push({ book, chapter: chapterNumber, verse });
          }
        }
      }
    }
    this.citations.set(found);
  }

  private async loadAndrewsManifest(): Promise<void> {
    if (this.andrewsBooks().length) return;
    try {
      const manifest = await fetch(new URL('data/commentary-andrews/manifest.json', rootUrl), { cache: 'no-cache' });
      if (manifest.ok) {
        const parsed = await manifest.json();
        if (Array.isArray(parsed?.books)) {
          this.andrewsBooks.set(parsed.books.filter((b: unknown): b is string => typeof b === 'string'));
        }
      }
    } catch { /* optional manifest */ }
  }

  protected async changeSource(event: Event): Promise<void> {
    const next: CommentarySource = (event.target as HTMLSelectElement).value === 'andrews' ? 'andrews' : 'sda';
    this.source.set(next);
    if (next === 'andrews') {
      await this.loadAndrewsManifest();
      const available = this.andrewsBooks();
      if (available.length && !available.includes(this.selected())) {
        this.selected.set(available[0]);
        this.chapter.set(1);
        this.verse.set(1);
      }
    }
    this.updateUrl();
    void this.load();
  }

  protected changeBook(event: Event): void {
    this.selected.set((event.target as HTMLSelectElement).value);
    this.chapter.set(1);
    this.verse.set(1);
    this.updateUrl();
    void this.load();
  }

  protected changeChapter(event: Event): void {
    this.chapter.set(Number((event.target as HTMLSelectElement).value));
    this.verse.set(1);
    this.refreshVerse();
  }

  protected changeVerse(event: Event): void {
    this.verse.set(Number((event.target as HTMLSelectElement).value));
    this.refreshVerse();
  }

  private refreshVerse(): void {
    try {
      this.resetTranslation();
      this.error.set('');
      this.sourceOpen.set(false);
      this.updateVerse();
      this.updateUrl();
    } catch (error) {
      this.entries.set([]);
      this.citations.set([]);
      this.error.set('Não foi possível carregar o versículo: ' + (error instanceof Error ? error.message : String(error)));
    }
  }

  private updateUrl(): void {
    try {
      const url = new URL(location.href);
      url.search = this.bridgeUrl().replace('view=comentario', 'view=comentario-angular');
      history.replaceState(history.state, '', url.href);
    } catch (error) {
      console.warn('Não foi possível atualizar a ligação do comentário.', error);
    }
  }

  protected setPage(page: number): void {
    if (Number.isInteger(page) && page >= 1 && page <= this.pageNumbers().length) this.page.set(page);
  }

  protected changePage(event: Event): void {
    this.setPage(Number((event.target as HTMLSelectElement).value));
  }

  protected toggleSource(event: Event): void {
    this.sourceOpen.set((event.target as HTMLDetailsElement).open);
  }

  protected retry(): void {
    if (this.bible().length) void this.load();
    else void this.init();
  }

  private resetTranslation(): void {
    this.cancelTranslation();
    this.translations.set([]);
    this.translationError.set('');
  }

  protected cancelTranslation(): void {
    ++this.translationRequest;
    this.translationController?.abort();
    this.translationController = null;
    this.translating.set(false);
  }

  protected async translateComments(): Promise<void> {
    const request = ++this.translationRequest;
    const controller = new AbortController();
    this.translationController = controller;
    this.translating.set(true);
    this.translationError.set('');
    this.translations.set([]);
    this.translatedCount.set(0);
    try {
      const translations: string[][] = [];
      for (const entry of this.entries()) {
        const paragraphs: string[] = [];
        for (const paragraph of entry.paragraphs) {
          if (paragraph.length > 16_000) throw new Error('Um parágrafo excede o limite local de tradução.');
          paragraphs.push(await translateLocal(paragraph, false, controller.signal));
          if (request !== this.translationRequest || this.destroyed) return;
          this.translatedCount.update((count) => count + 1);
        }
        translations.push(paragraphs);
      }
      if (request === this.translationRequest && !this.destroyed) this.translations.set(translations);
    } catch (error) {
      if (request === this.translationRequest && !this.destroyed) {
        this.translationError.set('Não foi possível traduzir localmente: ' +
          (error instanceof Error ? error.message : String(error)));
      }
    } finally {
      if (request === this.translationRequest && !this.destroyed) {
        this.translationController = null;
        this.translating.set(false);
      }
    }
  }

  protected citationUrl(citation: Citation): string {
    const params = new URLSearchParams({ view: 'comentario-angular', book: this.ids()[citation.book],
      chapter: String(citation.chapter), verse: String(citation.verse) });
    if (this.source() === 'andrews') params.set('source', 'andrews');
    return '?' + params;
  }
}
