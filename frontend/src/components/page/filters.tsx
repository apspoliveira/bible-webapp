import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, SearchInput, Select } from '@/components/ui/field';
import { formatNumber } from '@/lib/utils';

export function Pagination({
  page,
  pageCount,
  onChange,
}: {
  page: number;
  pageCount: number;
  onChange: (page: number) => void;
}) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Paginação" className="flex items-center justify-between gap-3">
      <Button variant="secondary" size="sm" onClick={() => onChange(page - 1)} disabled={page <= 0}>
        <ChevronLeft /> Anterior
      </Button>
      <span className="tabular text-sm text-muted">
        Página {formatNumber(page + 1)} de {formatNumber(pageCount)}
      </span>
      <Button variant="secondary" size="sm" onClick={() => onChange(page + 1)} disabled={page + 1 >= pageCount}>
        Seguinte <ChevronRight />
      </Button>
    </nav>
  );
}

export interface BookOption {
  value: string;
  label: string;
  chapters: number;
}

/** Book, chapter and free-text filters shared by the list pages. */
export function VerseFilters({
  books,
  book,
  chapter,
  query,
  onBook,
  onChapter,
  onQuery,
  queryLabel,
  queryPlaceholder,
}: {
  books: BookOption[];
  book: string;
  chapter: string;
  query: string;
  onBook: (value: string) => void;
  onChapter: (value: string) => void;
  onQuery: (value: string) => void;
  queryLabel: string;
  queryPlaceholder: string;
}) {
  const selected = books.find((b) => b.value === book);
  return (
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.7fr)_minmax(0,2fr)]">
      <Field label="Livro" htmlFor="filter-book">
        <Select
          id="filter-book"
          value={book}
          onChange={(e) => {
            onBook(e.target.value);
            onChapter('all');
          }}
        >
          <option value="all">Todos os livros</option>
          {books.map((b) => (
            <option key={b.value} value={b.value}>
              {b.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Capítulo" htmlFor="filter-chapter">
        <Select id="filter-chapter" value={chapter} onChange={(e) => onChapter(e.target.value)} disabled={!selected}>
          <option value="all">{selected ? 'Todos' : 'Escolha um livro'}</option>
          {selected &&
            Array.from({ length: selected.chapters }, (_, i) => (
              <option key={i + 1} value={String(i + 1)}>
                {i + 1}
              </option>
            ))}
        </Select>
      </Field>
      <Field label={queryLabel} htmlFor="filter-query">
        <SearchInput id="filter-query" value={query} onChange={(e) => onQuery(e.target.value)} placeholder={queryPlaceholder} />
      </Field>
    </div>
  );
}

/* Gestalt grouping helpers: proximity first (tight inside a group, wide between groups). */
