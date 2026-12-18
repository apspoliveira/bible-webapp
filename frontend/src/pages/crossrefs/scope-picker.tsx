import { Button } from '@/components/ui/button';
import { Checkbox, SearchInput } from '@/components/ui/field';
import { SCOPE_GROUPS } from '@/lib/crossref-groups';
import type { Scope } from '@/lib/crossrefs';
import type { BibleBook } from '@/lib/legacy';
import { normalize } from '@/lib/utils';

interface Props {
  books: BibleBook[];
  scopeBooks: Set<number>;
  setScopeBooks: (s: Set<number>) => void;
  scopeQuery: string;
  setScopeQuery: (q: string) => void;
  setScope: (s: Scope) => void;
}

/** «Escolher grupos e livros»: restricts the exploration to the ticked books. */
export function ScopePicker({ books, scopeBooks, setScopeBooks, scopeQuery, setScopeQuery, setScope }: Props) {
  const groups = SCOPE_GROUPS.filter((g) => normalize(`${g.section} ${g.name}`).includes(normalize(scopeQuery)));
  const toggleBooks = (list: number[], on: boolean) => {
    const next = new Set(scopeBooks);
    list.forEach((b) => (on ? next.add(b) : next.delete(b)));
    setScopeBooks(next);
    setScope('selected');
  };
  return (
  <details className="rounded-xl border border-border bg-surface p-3">
    <summary className="cursor-pointer text-sm font-medium">
      Escolher grupos e livros <span className="font-normal text-muted">({scopeBooks.size} livros marcados)</span>
    </summary>
    <div className="mt-3 grid gap-3">
      <div className="flex flex-wrap gap-2">
        <div className="min-w-48 flex-1">
          <SearchInput value={scopeQuery} onChange={(e) => setScopeQuery(e.target.value)} placeholder="Filtrar grupos e livros…" aria-label="Filtrar grupos e livros" />
        </div>
        <Button type="button" size="sm" onClick={() => setScopeBooks(new Set())}>
          Limpar seleção
        </Button>
      </div>
      <div className="grid gap-1 sm:grid-cols-2">
        {groups.map((g) => {
          const all = g.books.every((b) => scopeBooks.has(b));
          return (
            <label key={g.name} className="flex items-start gap-2 text-sm">
              <Checkbox checked={all} onChange={(e) => toggleBooks(g.books, e.target.checked)} />
              <span>
                {g.name} <span className="text-muted">· {g.section}</span>
              </span>
            </label>
          );
        })}
      </div>
      <div className="grid gap-x-4 gap-y-1 sm:grid-cols-3 lg:grid-cols-4">
        {books.map((b, i) =>
          normalize(b.name).includes(normalize(scopeQuery)) ? (
            <label key={b.name} className="flex items-center gap-2 text-sm">
              <Checkbox checked={scopeBooks.has(i)} onChange={(e) => toggleBooks([i], e.target.checked)} />
              {b.name}
            </label>
          ) : null,
        )}
      </div>
    </div>
  </details>
  );
}
