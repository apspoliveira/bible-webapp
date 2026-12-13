import { Component, computed, effect, ElementRef, inject, Injectable, signal, viewChild } from '@angular/core';
import { Icon } from './icon';
import type { IconName } from './icons';
import { HOME, navGroups, plain } from './navigation';
import { BibleBook, loadScript } from './shared-data';

@Injectable({ providedIn: 'root' })
export class PaletteState {
  readonly isOpen = signal(false);
  readonly query = signal('');

  open(query = ''): void {
    this.query.set(query);
    this.isOpen.set(true);
  }
}

export interface Passage {
  book: number;
  chapter: number;
  verse: number | null;
  label: string;
}

/** Reads "João 3:16", "1 Co 13" or "sl 23.1" against the book names. */
export function parsePassage(query: string, books: (BibleBook & { abbrev?: string })[]): Passage | null {
  const match = /^(\d?\s*[^\d:.,]+?)\s*(\d{1,3})(?:\s*[:.,]\s*(\d{1,3}))?$/u.exec(query.trim());
  if (!match) return null;
  const compact = (value: string): string => plain(value).replace(/\s+/g, '');
  const wanted = compact(match[1]);
  // The accent tells "jó" (Job) from "jo" (João), so try the exact abbreviation first.
  let book = books.findIndex((item) => item.abbrev === match[1].trim().toLocaleLowerCase('pt'));
  if (book < 0) book = books.findIndex((item) => compact(item.name) === wanted || compact(item.abbrev ?? '') === wanted);
  if (book < 0) book = books.findIndex((item) => compact(item.name).startsWith(wanted));
  if (book < 0) return null;
  const chapter = Number(match[2]);
  const verse = match[3] ? Number(match[3]) : null;
  const verses = books[book].chapters[chapter - 1];
  if (!verses || (verse !== null && (verse < 1 || verse > verses.length))) return null;
  return { book, chapter, verse, label: `${books[book].name} ${chapter}${verse ? ':' + verse : ''}` };
}

interface Result {
  title: string;
  description: string;
  href: string;
  icon: IconName;
}

@Component({
  selector: 'app-palette',
  imports: [Icon],
  template: `
    <dialog #dialog aria-label="Pesquisar" (close)="state.isOpen.set(false)" (click)="closeOutside($event)">
      <div class="field">
        <app-icon name="search" />
        <input #box type="text" role="combobox" aria-expanded="true" aria-controls="palette-results" aria-label="Ferramenta ou passagem"
          [attr.aria-activedescendant]="results().length ? 'palette-' + selected() : null"
          placeholder="Ferramenta ou passagem, por exemplo João 3:16" [value]="state.query()" (input)="type($event)" (keydown)="key($event)">
        <kbd>Esc</kbd>
      </div>
      <div class="results" id="palette-results" role="listbox" aria-label="Resultados">
        @for (item of results(); track item.href) {
          <a role="option" tabindex="-1" [id]="'palette-' + $index" [href]="item.href" [class.selected]="$index === selected()"
            [attr.aria-selected]="$index === selected()" (mouseenter)="selected.set($index)">
            <app-icon [name]="item.icon" /><span>{{ item.title }}</span><small>{{ item.description }}</small>
          </a>
        } @empty {
          <p>Nada encontrado. Experimente o nome de um livro seguido do capítulo, como «Salmos 23».</p>
        }
      </div>
      @if (error()) { <p role="alert">{{ error() }}</p> }
    </dialog>
  `,
  styles: [`
    dialog { width: min(calc(100vw - 24px), 576px); margin: 10vh auto auto; padding: 0; overflow: hidden; border: 1px solid var(--border); border-radius: 16px; background: var(--surface); color: var(--foreground); box-shadow: 0 25px 50px -12px rgb(0 0 0 / .35); }
    dialog::backdrop { background: rgb(11 16 32 / .4); backdrop-filter: blur(2px); }
    .field { display: flex; align-items: center; gap: 12px; padding: 0 16px; border-bottom: 1px solid var(--border); color: var(--muted); }
    input { flex: 1; min-width: 0; height: 56px; border: 0; outline: 0; background: transparent; color: var(--foreground); font-size: 15px; }
    .results { max-height: min(60vh, 440px); overflow-y: auto; padding: 8px; }
    a { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 8px; color: inherit; font-size: 14px; text-decoration: none; }
    a app-icon { width: 16px; height: 16px; color: var(--muted); }
    a span { flex: 1; }
    a small { overflow: hidden; color: var(--muted); font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
    .selected { background: var(--primary-soft); color: var(--primary); }
    .selected app-icon { color: var(--primary); }
    p { margin: 0; padding: 28px 16px; color: var(--muted); font-size: 14px; text-align: center; }
    @media (max-width: 560px) { a small { display: none; } }
  `],
})
export class Palette {
  protected readonly state = inject(PaletteState);
  protected readonly selected = signal(0);
  protected readonly error = signal('');
  private readonly books = signal<BibleBook[]>([]);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly box = viewChild.required<ElementRef<HTMLInputElement>>('box');
  private readonly items = [HOME, ...navGroups().flatMap((group) => group.items)];

  protected readonly results = computed<Result[]>(() => {
    const query = this.state.query();
    const words = plain(query).split(/\s+/).filter(Boolean);
    const tools = this.items.filter((item) => {
      const text = plain(`${item.title} ${item.description} ${item.keywords ?? ''}`);
      return words.every((word) => text.includes(word));
    });
    const passage = parsePassage(query, this.books());
    if (!passage) return tools;
    const found: Result[] = [{
      title: 'Praticar ' + passage.label, description: 'Memorização', icon: 'notebook-pen',
      href: `?abrir=index&book=${passage.book}&chapter=${passage.chapter}&verse=${passage.verse ?? 1}`,
    }];
    const id = window.COMMENTARY_BOOK_IDS?.[passage.book];
    if (id) {
      found.push({
        title: 'Ler o comentário de ' + passage.label, description: 'Comentário adventista', icon: 'message-square-quote',
        href: `?view=comentario&book=${encodeURIComponent(id)}&chapter=${passage.chapter}` + (passage.verse ? `&verse=${passage.verse}` : ''),
      });
    }
    return [...found, ...tools];
  });

  constructor() {
    effect(() => {
      const dialog = this.dialog().nativeElement;
      if (!this.state.isOpen()) {
        if (dialog.open) dialog.close();
        return;
      }
      if (!dialog.open) dialog.showModal();
      this.selected.set(0);
      this.box().nativeElement.focus();
      void this.loadBooks();
    });
  }

  private async loadBooks(): Promise<void> {
    try {
      await Promise.all([loadScript('data/bible_pt.js'), loadScript('src/js/commentary-books.js')]);
      this.books.set(window.BIBLE_PT ?? []);
    } catch (error) {
      this.error.set('Não foi possível pesquisar passagens: ' + (error instanceof Error ? error.message : String(error)));
    }
  }

  protected type(event: Event): void {
    this.state.query.set((event.target as HTMLInputElement).value);
    this.selected.set(0);
  }

  protected key(event: KeyboardEvent): void {
    const count = this.results().length;
    if (!count) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.selected.update((index) => (index + (event.key === 'ArrowDown' ? 1 : count - 1)) % count);
      document.getElementById('palette-' + this.selected())?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter') {
      event.preventDefault();
      document.getElementById('palette-' + this.selected())?.click();
    }
  }

  protected closeOutside(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.state.isOpen.set(false);
  }
}
