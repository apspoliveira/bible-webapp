import { Component, computed, OnDestroy, signal } from '@angular/core';
import { BibleBook, csvField, downloadCsv, loadScript, rootUrl } from './shared-data';
import { ThemeToggle } from './theme-toggle';

interface HighlightStyle {
  color: string;
  backgroundColor: string;
}

interface HighlightRecord {
  bookIdx: number;
  chapter: number;
  verse: number;
  reference: string;
  text: string;
  coloredWords: number;
  divineTerms: string[];
  score: number;
  rank: number;
  href: string;
}

interface HighlightResult {
  records: HighlightRecord[];
  totalColoredWords: number;
  totalDivineOccurrences: number;
  totalScore: number;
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
    HIGHLIGHT_WORDS?: unknown[];
    BibleHighlight?: { computeSpans(words: string[]): (HighlightStyle | null)[] };
    HighlightRankingData?: {
      buildRecords(books: BibleBook[], highlighter: NonNullable<Window['BibleHighlight']>): HighlightResult;
      filterRecords(records: HighlightRecord[], book: string, chapter: string, query: string): HighlightRecord[];
    };
  }
}

@Component({
  selector: 'app-highlight-ranking',
  imports: [ThemeToggle],
  templateUrl: './highlight-ranking.html',
  styleUrls: ['./commentary-ranking.css', './highlight-ranking.css'],
})
export class HighlightRanking implements OnDestroy {
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly result = signal<HighlightResult | null>(null);
  protected readonly books = signal<BibleBook[]>([]);
  protected readonly book = signal('all');
  protected readonly chapter = signal('all');
  protected readonly query = signal('');
  protected readonly page = signal(0);
  protected readonly chapters = computed(() => {
    const count = this.books()[Number(this.book())]?.chapters.length ?? 0;
    return this.book() === 'all' ? [] : Array.from({ length: count }, (_, index) => index + 1);
  });
  protected readonly filtered = computed(() =>
    window.HighlightRankingData?.filterRecords(this.result()?.records ?? [], this.book(), this.chapter(), this.query()) ?? []);
  protected readonly pageCount = computed(() => Math.ceil(this.filtered().length / 100));
  protected readonly visible = computed(() => this.filtered().slice(this.page() * 100, (this.page() + 1) * 100)
    .map((record) => {
      const words = record.text.split(/\s+/).filter(Boolean);
      const spans = window.BibleHighlight?.computeSpans(words) ?? [];
      return { ...record, tokens: spans.flatMap((style, index) => style ? [{ word: words[index], style, index }] : []) };
    }));
  protected readonly coloredVerses = computed(() => this.result()?.records.filter((record) => record.coloredWords > 0).length ?? 0);
  private destroyed = false;
  private readonly saveHistory = (): void => {
    try {
      const state: RankingState = {
        book: this.book(), chapter: this.chapter(), query: this.query(), page: this.page(), scroll: window.scrollY,
      };
      history.replaceState({ ...history.state, angularHighlightRanking: state }, '');
    } catch (error) {
      console.warn('Não foi possível guardar os filtros no histórico.', error);
    }
  };

  constructor() {
    document.title = 'Ranking de palavras destacadas · Pré-visualização Angular';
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
      if (!window.HIGHLIGHT_WORDS) await loadScript('data/highlight_words.js');
      if (!window.BibleHighlight) await loadScript('src/js/highlight.js');
      if (!window.HighlightRankingData) await loadScript('src/js/highlight-ranking-data.js');
      const bible = window.BIBLE_PT;
      const highlighter = window.BibleHighlight;
      const ranking = window.HighlightRankingData;
      if (!bible || !window.HIGHLIGHT_WORDS || !highlighter || !ranking) {
        throw new Error('Os dados necessários não foram carregados.');
      }
      await new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
      const result = ranking.buildRecords(bible, highlighter);
      if (this.destroyed) return;
      this.books.set(bible);
      this.result.set(result);
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
      const previous = navigation?.type === 'back_forward' ? history.state?.angularHighlightRanking as RankingState | undefined : undefined;
      if (previous) {
        const index = Number(previous.book);
        if (previous.book !== 'all' && Number.isInteger(index) && index >= 0 && index < bible.length) this.book.set(previous.book);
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

  protected recordUrl(record: HighlightRecord): string {
    return new URL(record.href, rootUrl).href;
  }

  protected download(): void {
    const lines = ['Posição;Versículo;Palavras coloridas;Termos relacionados com Deus;Pontuação ponderada',
      ...(this.result()?.records ?? []).map((record) =>
        [record.rank, csvField(record.reference), record.coloredWords,
          csvField(record.divineTerms.join(', ')), record.score].join(';'))];
    downloadCsv('ranking-versiculos-palavras-coloridas.csv', lines);
  }
}
