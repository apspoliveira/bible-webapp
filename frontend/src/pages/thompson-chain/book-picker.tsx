import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox, SearchInput } from '@/components/ui/field';
import type { BibleBook } from '@/lib/legacy';
import { normalize } from '@/lib/utils';

export function BookPicker({ books, bookSet, setBookSet }: { books: BibleBook[]; bookSet: Set<number>; setBookSet: (s: Set<number>) => void }) {
  const [bookQuery, setBookQuery] = useState('');
  return (
  <details className="rounded-xl border border-border bg-surface p-3">
    <summary className="cursor-pointer text-sm font-medium">
      Escolher livros das referências{' '}
      <span className="font-normal text-muted">
        ({bookSet.size === books.length ? `todos os ${books.length}` : `${bookSet.size} de ${books.length}`})
      </span>
    </summary>
    <div className="mt-3 grid gap-3">
      <div className="flex flex-wrap gap-2">
        <div className="min-w-48 flex-1">
          <SearchInput value={bookQuery} onChange={(e) => setBookQuery(e.target.value)} placeholder="Filtrar livros…" aria-label="Filtrar livros" />
        </div>
        <Button type="button" size="sm" onClick={() => setBookSet(new Set([...bookSet, ...books.map((_, i) => i).filter((i) => normalize(books[i].name).includes(normalize(bookQuery)))]))}>
          Selecionar visíveis
        </Button>
        <Button type="button" size="sm" onClick={() => setBookSet(new Set(books.map((_, i) => i)))}>
          Todos
        </Button>
        <Button type="button" size="sm" onClick={() => setBookSet(new Set())}>
          Limpar
        </Button>
      </div>
      <div className="grid gap-x-4 gap-y-1 sm:grid-cols-3 lg:grid-cols-4">
        {books.map((b, i) =>
          normalize(b.name).includes(normalize(bookQuery)) ? (
            <label key={b.name} className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={bookSet.has(i)}
                className="size-4 accent-[var(--primary)]"
                onChange={(e) => {
                  const next = new Set(bookSet);
                  if (e.target.checked) next.add(i);
                  else next.delete(i);
                  setBookSet(next);
                }}
              />
              {b.name}
            </label>
          ) : null,
        )}
      </div>
    </div>
  </details>
  );
}
