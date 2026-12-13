import { Component, computed, OnDestroy, signal } from '@angular/core';
import { BibleBook, downloadText, loadScript, rootUrl } from './shared-data';
import { ThemeToggle } from './theme-toggle';

type TskTarget = [number, number, number, number];

interface TskRecord {
  key: string;
  bookIdx: number;
  chapter: number;
  verse: number;
  reference: string;
  text: string;
  targets: string[];
}

interface TskState {
  book: string;
  chapter: string;
  query: string;
  page: number;
  mode: 'catalog' | 'cards';
  card: string | null;
  revealed: boolean;
  scroll: number;
}

declare global {
  interface Window {
    TSK_REFS?: TskTarget[][][][];
    DailyCrossrefsData?: {
      buildRecords(books: BibleBook[], refs: TskTarget[][][][]): { records: TskRecord[]; totalLinks: number };
      filterRecords(records: TskRecord[], book: string, chapter: string, query: string): TskRecord[];
    };
  }
}

const storageKey = 'bibleCrossrefsMarathon.v1';

@Component({
  selector: 'app-tsk-marathon',
  imports: [ThemeToggle],
  templateUrl: './tsk-marathon.html',
  styleUrls: ['./commentary-ranking.css', './tsk-marathon.css'],
})
export class TskMarathon implements OnDestroy {
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly progressError = signal('');
  protected readonly progressReadable = signal(true);
  protected readonly books = signal<BibleBook[]>([]);
  protected readonly records = signal<TskRecord[]>([]);
  protected readonly totalLinks = signal(0);
  protected readonly mastered = signal<Set<string>>(new Set());
  protected readonly unrecognizedCount = signal(0);
  protected readonly book = signal('all');
  protected readonly chapter = signal('all');
  protected readonly query = signal('');
  protected readonly page = signal(0);
  protected readonly mode = signal<'catalog' | 'cards'>('catalog');
  protected readonly card = signal<TskRecord | null>(null);
  protected readonly revealed = signal(false);
  protected readonly chapters = computed(() => {
    const count = this.books()[Number(this.book())]?.chapters.length ?? 0;
    return this.book() === 'all' ? [] : Array.from({ length: count }, (_, index) => index + 1);
  });
  protected readonly filtered = computed(() =>
    window.DailyCrossrefsData?.filterRecords(this.records(), this.book(), this.chapter(), this.query()) ?? []);
  protected readonly unknown = computed(() => this.filtered().filter((record) => !this.mastered().has(record.key)));
  protected readonly filteredLinks = computed(() => this.filtered().reduce((sum, record) => sum + record.targets.length, 0));
  protected readonly pageCount = computed(() => Math.ceil(this.filtered().length / 50));
  protected readonly visible = computed(() => this.filtered().slice(this.page() * 50, (this.page() + 1) * 50));
  protected readonly progress = computed(() => this.records().length ? Math.round(this.mastered().size * 100 / this.records().length) : 0);
  protected readonly pace = computed(() => Math.ceil(this.records().length / 24));
  protected readonly explorerUrl = new URL('crossrefs.html', rootUrl).href;
  private destroyed = false;
  private unrecognizedProgress: string[] = [];
  private readonly saveHistory = (): void => {
    try {
      const state: TskState = {
        book: this.book(), chapter: this.chapter(), query: this.query(), page: this.page(),
        mode: this.mode(), card: this.card()?.key ?? null, revealed: this.revealed(), scroll: window.scrollY,
      };
      history.replaceState({ ...history.state, angularTskMarathon: state }, '');
    } catch (error) {
      console.warn('Não foi possível guardar os filtros no histórico.', error);
    }
  };
  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (this.mode() !== 'cards' || !this.card() || event.ctrlKey || event.metaKey || event.altKey ||
        (event.target instanceof HTMLElement && event.target.closest('input, select, textarea, button, a, [contenteditable="true"]'))) return;
    if (event.key === ' ' && !this.revealed()) {
      event.preventDefault();
      this.revealed.set(true);
    } else if (this.revealed() && event.key === '1') {
      this.markCard();
    } else if (this.revealed() && event.key === '2') {
      this.pickCard(this.card()?.key);
    }
  };

  constructor() {
    document.title = 'Maratona TSK · Pré-visualização Angular';
    window.addEventListener('pagehide', this.saveHistory);
    window.addEventListener('keydown', this.onKeyDown);
    void this.load();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    window.removeEventListener('pagehide', this.saveHistory);
    window.removeEventListener('keydown', this.onKeyDown);
  }

  private async load(): Promise<void> {
    try {
      if (!window.BIBLE_PT) await loadScript('data/bible_pt.js');
      if (!window.TSK_REFS) await loadScript('data/tsk_refs.js');
      if (!window.DailyCrossrefsData) await loadScript('src/js/daily-crossrefs-data.js');
      const bible = window.BIBLE_PT;
      const refs = window.TSK_REFS;
      const data = window.DailyCrossrefsData;
      if (!bible || !refs || !data) throw new Error('Os dados necessários não foram carregados.');
      await new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
      const result = data.buildRecords(bible, refs);
      if (this.destroyed) return;
      this.books.set(bible);
      this.records.set(result.records);
      this.totalLinks.set(result.totalLinks);
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const parsed: unknown = JSON.parse(raw);
          if (!parsed || typeof parsed !== 'object' || !('mastered' in parsed) || !Array.isArray(parsed.mastered)) {
            throw new Error('O conteúdo guardado não tem o formato esperado.');
          }
          const valid = new Set(result.records.map((record) => record.key));
          this.unrecognizedProgress = parsed.mastered.filter((key): key is string => typeof key === 'string' && !valid.has(key));
          this.unrecognizedCount.set(this.unrecognizedProgress.length);
          this.mastered.set(new Set(parsed.mastered.filter((key): key is string => typeof key === 'string' && valid.has(key))));
        }
      } catch (error) {
        this.progressReadable.set(false);
        this.progressError.set('Não foi possível ler o progresso guardado; alterações estão desativadas para proteger os dados: ' +
          (error instanceof Error ? error.message : String(error)));
      }
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
      const previous = navigation?.type === 'back_forward' ? history.state?.angularTskMarathon as TskState | undefined : undefined;
      if (previous) {
        const index = Number(previous.book);
        if (previous.book !== 'all' && Number.isInteger(index) && index >= 0 && index < bible.length) this.book.set(previous.book);
        if (this.chapters().some((chapter) => String(chapter) === previous.chapter)) this.chapter.set(previous.chapter);
        if (typeof previous.query === 'string') this.query.set(previous.query);
        if (Number.isInteger(previous.page)) this.page.set(Math.max(0, Math.min(previous.page, this.pageCount() - 1)));
        if (previous.mode === 'cards') this.mode.set('cards');
        if (Number.isFinite(previous.scroll)) requestAnimationFrame(() => window.scrollTo(0, previous.scroll));
      }
      const previousCard = previous && this.mode() === 'cards'
        ? this.unknown().find((record) => record.key === previous.card) : undefined;
      if (previousCard) {
        this.card.set(previousCard);
        this.revealed.set(previous?.revealed === true);
      } else {
        this.pickCard();
      }
    } catch (error) {
      if (!this.destroyed) this.error.set('Não foi possível preparar a maratona: ' +
        (error instanceof Error ? error.message : String(error)));
    } finally {
      if (!this.destroyed) this.loading.set(false);
    }
  }

  private persist(next: Set<string>, reset = false): boolean {
    if (!this.progressReadable()) return false;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ mastered: [...next, ...(reset ? [] : this.unrecognizedProgress)] }));
      this.mastered.set(next);
      if (reset) {
        this.unrecognizedProgress = [];
        this.unrecognizedCount.set(0);
      }
      this.progressError.set('');
      return true;
    } catch (error) {
      this.progressError.set('Não foi possível guardar o progresso neste navegador: ' +
        (error instanceof Error ? error.message : String(error)));
      return false;
    }
  }

  protected toggle(key: string): void {
    const next = new Set(this.mastered());
    if (next.has(key)) next.delete(key);
    else next.add(key);
    this.persist(next);
  }

  protected reset(): void {
    if (window.confirm('Apagar todo o progresso de memorização guardado neste navegador?')) {
      if (this.persist(new Set(), true)) this.pickCard();
    }
  }

  protected markCard(): void {
    const card = this.card();
    if (!card) return;
    const next = new Set(this.mastered());
    next.add(card.key);
    if (this.persist(next)) this.pickCard(card.key);
  }

  protected pickCard(exclude?: string): void {
    const all = this.unknown();
    const others = all.filter((record) => record.key !== exclude);
    const pool = others.length ? others : all;
    this.card.set(pool.length ? pool[Math.floor(Math.random() * pool.length)] : null);
    this.revealed.set(false);
  }

  protected changeBook(event: Event): void {
    this.book.set((event.target as HTMLSelectElement).value);
    this.chapter.set('all');
    this.filtersChanged();
  }

  protected changeChapter(event: Event): void {
    this.chapter.set((event.target as HTMLSelectElement).value);
    this.filtersChanged();
  }

  protected changeQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
    this.filtersChanged();
  }

  private filtersChanged(): void {
    this.page.set(0);
    this.pickCard();
  }

  protected setMode(mode: 'catalog' | 'cards'): void {
    this.mode.set(mode);
    if (mode === 'cards') this.pickCard();
  }

  protected movePage(delta: number): void {
    const next = this.page() + delta;
    if (next >= 0 && next < this.pageCount()) this.page.set(next);
  }

  protected download(): void {
    downloadText('referencias-cruzadas-TSK-completas.txt',
      this.records().map((record) => `${record.reference} -> ${record.targets.join('; ')}`).join('\r\n'));
  }
}
