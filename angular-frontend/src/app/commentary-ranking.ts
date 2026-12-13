import { Component, computed, OnDestroy, signal } from '@angular/core';
import { BibleBook, csvField, downloadCsv, loadScript, rootUrl } from './shared-data';
import { ThemeToggle } from './theme-toggle';

interface RankingRecord {
  bookId: string;
  chapter: number;
  verse: number;
  reference: string;
  rank: number;
  words: number;
  comments: number;
  href: string;
}

interface RankingState {
  book: string;
  chapter: string;
  query: string;
  page: number;
  scroll: number;
}

declare global {
  interface Window {
    CommentaryRankingData?: {
      prepare(stats: unknown, bible: BibleBook[], ids: string[]): RankingRecord[];
      filter(records: RankingRecord[], book: string, chapter: string, query: string): RankingRecord[];
    };
  }
}

@Component({
  selector: 'app-commentary-ranking',
  imports: [ThemeToggle],
  templateUrl: './commentary-ranking.html',
  styleUrl: './commentary-ranking.css',
})
export class CommentaryRanking implements OnDestroy {
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly records = signal<RankingRecord[]>([]);
  protected readonly books = signal<{ id: string; name: string; chapters: number }[]>([]);
  protected readonly book = signal('all');
  protected readonly chapter = signal('all');
  protected readonly query = signal('');
  protected readonly page = signal(0);
  protected readonly chapters = computed(() => {
    const count = this.books().find((book) => book.id === this.book())?.chapters ?? 0;
    return Array.from({ length: count }, (_, index) => index + 1);
  });
  protected readonly filtered = computed(() =>
    window.CommentaryRankingData?.filter(this.records(), this.book(), this.chapter(), this.query()) ?? []);
  protected readonly pageCount = computed(() => Math.ceil(this.filtered().length / 100));
  protected readonly visible = computed(() => this.filtered().slice(this.page() * 100, (this.page() + 1) * 100));
  protected readonly totalWords = computed(() => this.records().reduce((total, record) => total + record.words, 0));
  protected readonly commentaryUrl = '?view=comentario';
  private destroyed = false;
  private readonly saveHistory = (): void => {
    try {
      const state: RankingState = {
        book: this.book(), chapter: this.chapter(), query: this.query(), page: this.page(), scroll: window.scrollY,
      };
      history.replaceState({ ...history.state, angularCommentaryRanking: state }, '');
    } catch (error) {
      console.warn('Não foi possível guardar os filtros no histórico.', error);
    }
  };

  constructor() {
    document.title = 'Versículos mais comentados · Pré-visualização Angular';
    window.addEventListener('pagehide', this.saveHistory);
    void this.load();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    window.removeEventListener('pagehide', this.saveHistory);
  }

  private async load(): Promise<void> {
    try {
      if (!window.BIBLE_PT) await loadScript('data/bible_pt.js');
      if (!window.COMMENTARY_BOOK_IDS) await loadScript('src/js/commentary-books.js');
      if (!window.CommentaryRankingData) await loadScript('src/js/commentary-ranking-data.js');
      const bible = window.BIBLE_PT;
      const ids = window.COMMENTARY_BOOK_IDS;
      const ranking = window.CommentaryRankingData;
      if (!bible || !ids || !ranking) throw new Error('Os dados necessários não foram carregados.');
      const response = await fetch(new URL('data/commentary/verse-stats.json', rootUrl), { cache: 'no-cache' });
      if (!response.ok) throw new Error('Índice de comentários indisponível (HTTP ' + response.status + ').');
      const records = ranking.prepare(await response.json(), bible, ids);
      const books = ids.map((id, index) => {
        const book = bible[index];
        if (!book || !Array.isArray(book.chapters)) throw new Error('Dados bíblicos incompletos para ' + id + '.');
        return { id, name: book.name, chapters: book.chapters.length };
      });
      if (this.destroyed) return;
      this.records.set(records);
      this.books.set(books);
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
      const previous = navigation?.type === 'back_forward' ? history.state?.angularCommentaryRanking as RankingState | undefined : undefined;
      if (previous) {
        if (books.some((book) => book.id === previous.book)) this.book.set(previous.book);
        if (this.chapters().some((chapter) => String(chapter) === previous.chapter)) this.chapter.set(previous.chapter);
        if (typeof previous.query === 'string') this.query.set(previous.query);
        if (Number.isInteger(previous.page)) this.page.set(Math.max(0, Math.min(previous.page, this.pageCount() - 1)));
        if (Number.isFinite(previous.scroll)) requestAnimationFrame(() => window.scrollTo(0, previous.scroll));
      }
    } catch (error) {
      if (!this.destroyed) this.error.set('Não foi possível preparar o ranking: ' +
        (error instanceof Error ? error.message : String(error)));
    } finally {
      if (!this.destroyed) this.loading.set(false);
    }
  }

  protected changeBook(event: Event): void {
    this.book.set((event.target as HTMLSelectElement).value);
    this.chapter.set('all');
    this.page.set(0);
  }

  protected changeChapter(event: Event): void {
    this.chapter.set((event.target as HTMLSelectElement).value);
    this.page.set(0);
  }

  protected changeQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
    this.page.set(0);
  }

  protected movePage(delta: number): void {
    const next = this.page() + delta;
    if (next >= 0 && next < this.pageCount()) this.page.set(next);
  }

  protected recordUrl(record: RankingRecord): string {
    const params = new URLSearchParams({ view: 'comentario', book: record.bookId,
      chapter: String(record.chapter), verse: String(record.verse) });
    return '?' + params;
  }

  protected download(): void {
    const lines = ['Posição;Versículo;Palavras;Entradas', ...this.records().map((record) =>
      [record.rank, csvField(record.reference), record.words, record.comments].join(';'))];
    downloadCsv('ranking-comentario-biblico-adventista.csv', lines);
  }
}
