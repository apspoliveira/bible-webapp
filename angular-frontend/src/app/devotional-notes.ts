import { Component, computed, input, OnChanges, output, signal } from '@angular/core';
import { StudyBook } from './study-book';
import { rootUrl } from './shared-data';
import { legacyCollectionForId } from './study-catalogue';

interface JournalEntry {
  god: string;
  promise: string;
  prayer: string;
  updatedAt?: number;
}

interface Treasure {
  key: string;
  bookId: string;
  bookTitle: string;
  sectionTitle: string;
  line: number;
  excerpt: string;
}

const journalKey = 'studyDevotionalJournal.v1';
const treasuresKey = 'studyTreasures.v1';

function readJournal(): Record<string, unknown> {
  const parsed: unknown = JSON.parse(localStorage.getItem(journalKey) ?? '{}');
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Diário com formato inválido.');
  return parsed as Record<string, unknown>;
}

function readEntry(value: unknown): JournalEntry {
  if (value === undefined) return { god: '', promise: '', prayer: '' };
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Nota com formato inválido.');
  const record = value as Record<string, unknown>;
  for (const key of ['god', 'promise', 'prayer'] as const) {
    if (key in record && typeof record[key] !== 'string') throw new Error('Nota com formato inválido.');
  }
  const entry = value as Partial<JournalEntry>;
  return { god: entry.god ?? '', promise: entry.promise ?? '', prayer: entry.prayer ?? '', updatedAt: entry.updatedAt };
}

function readTreasures(): Treasure[] {
  const parsed: unknown = JSON.parse(localStorage.getItem(treasuresKey) ?? '[]');
  if (!Array.isArray(parsed) || parsed.some((item) =>
    !item || typeof item !== 'object' || typeof item.key !== 'string' ||
    typeof item.bookId !== 'string' || typeof item.bookTitle !== 'string' ||
    typeof item.sectionTitle !== 'string' || typeof item.excerpt !== 'string' ||
    !Number.isInteger(item.line) || item.line < 0)) {
    throw new Error('Tesouros com formato inválido.');
  }
  return parsed;
}

@Component({
  selector: 'app-devotional-notes',
  templateUrl: './devotional-notes.html',
  styleUrl: './devotional-notes.css',
})
export class DevotionalNotes implements OnChanges {
  readonly book = input.required<StudyBook>();
  readonly sectionIndex = input.required<number>();
  readonly openLine = output<{ bookId: string; line: number }>();
  protected readonly entry = signal<JournalEntry>({ god: '', promise: '', prayer: '' });
  protected readonly journalError = signal('');
  protected readonly journalReady = signal(false);
  protected readonly journalStatus = signal('');
  protected readonly treasuresError = signal('');
  protected readonly treasures = signal<Treasure[]>([]);
  protected readonly chapterSaved = computed(() => this.treasures().some((item) => item.key === this.chapterKey()));
  private readonly dirtyFields = new Set<'god' | 'promise' | 'prayer'>();

  ngOnChanges(): void {
    this.loadJournal();
    this.loadTreasures();
  }

  private chapterKey(): string {
    return this.book().id + ':sec:' + this.sectionIndex();
  }

  protected loadJournal(): void {
    this.dirtyFields.clear();
    try {
      const all = readJournal();
      const value = readEntry(all[this.book().id + ':' + this.sectionIndex()]);
      this.entry.set(value);
      this.journalReady.set(true);
      this.journalError.set('');
      this.journalStatus.set(value.updatedAt ? 'Última nota guardada neste capítulo.' : 'Escreva aqui as suas reflexões e orações.');
    } catch (error) {
      this.entry.set({ god: '', promise: '', prayer: '' });
      this.journalReady.set(false);
      this.journalError.set('Não foi possível ler o diário; os dados existentes foram preservados: ' +
        (error instanceof Error ? error.message : String(error)));
      this.journalStatus.set('');
    }
  }

  protected saveField(field: 'god' | 'promise' | 'prayer', event: Event): void {
    if (!this.journalReady()) return;
    const text = (event.target as HTMLTextAreaElement).value;
    this.entry.update((entry) => ({ ...entry, [field]: text }));
    this.dirtyFields.add(field);
    try {
      const all = readJournal();
      const key = this.book().id + ':' + this.sectionIndex();
      const old = all[key];
      const merged = { ...(old && typeof old === 'object' ? old : {}), ...readEntry(old) };
      for (const dirty of this.dirtyFields) merged[dirty] = this.entry()[dirty];
      all[key] = { ...merged, updatedAt: Date.now() };
      localStorage.setItem(journalKey, JSON.stringify(all));
      this.entry.set(readEntry(all[key]));
      this.dirtyFields.clear();
      this.journalError.set('');
      this.journalStatus.set('Guardado no diário espiritual.');
    } catch (error) {
      this.journalError.set('Não foi possível guardar a nota; os dados existentes foram preservados: ' +
        (error instanceof Error ? error.message : String(error)));
      this.journalStatus.set('');
    }
  }

  private loadTreasures(): void {
    try {
      this.treasures.set(readTreasures());
      this.treasuresError.set('');
    } catch (error) {
      this.treasuresError.set('Não foi possível ler os tesouros; os dados existentes foram preservados: ' +
        (error instanceof Error ? error.message : String(error)));
    }
  }

  protected toggleChapter(): void {
    const book = this.book();
    const section = book.sections[this.sectionIndex()];
    const item: Treasure = {
      key: this.chapterKey(), bookId: book.id, bookTitle: book.title, sectionTitle: section.title,
      line: section.start, excerpt: (book.lines[section.start] || book.lines[section.start + 1] || '').slice(0, 220),
    };
    try {
      const items = readTreasures();
      const existing = items.findIndex((entry) => entry.key === item.key);
      if (existing < 0) items.unshift(item);
      else items.splice(existing, 1);
      localStorage.setItem(treasuresKey, JSON.stringify(items));
      this.treasures.set(items);
      this.treasuresError.set('');
    } catch (error) {
      this.treasuresError.set('Não foi possível atualizar os tesouros; os dados existentes foram preservados: ' +
        (error instanceof Error ? error.message : String(error)));
    }
  }

  protected remove(item: Treasure): void {
    try {
      const items = readTreasures();
      const index = items.findIndex((entry) => entry.key === item.key);
      if (index < 0) throw new Error('O tesouro já não existe.');
      items.splice(index, 1);
      localStorage.setItem(treasuresKey, JSON.stringify(items));
      this.treasures.set(items);
      this.treasuresError.set('');
    } catch (error) {
      this.treasuresError.set('Não foi possível atualizar os tesouros; os dados existentes foram preservados: ' +
        (error instanceof Error ? error.message : String(error)));
    }
  }

  protected isProphecy(item: Treasure): boolean {
    return window.STUDY_BOOKS?.some((entry) => entry.id === item.bookId && entry.collection === 'prophecy') ?? false;
  }

  protected legacyUrl(item: Treasure): string {
    const collection = legacyCollectionForId(item.bookId);
    const params = new URLSearchParams({ studyBook: item.bookId, sourceLine: String(item.line) });
    if (collection) params.set('collection', collection);
    return new URL('study-library.html?' + params, rootUrl).href;
  }
}
