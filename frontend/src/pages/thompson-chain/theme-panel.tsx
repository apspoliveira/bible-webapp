import { ChevronDown } from 'lucide-react';
import { useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox, SearchInput } from '@/components/ui/field';
import { themeTree, type ChainNode } from '@/lib/thompson-chain';
import { cn } from '@/lib/utils';

export function ThemePanel({
  verses,
  off,
  setOff,
  query,
  setQuery,
}: {
  verses: ChainNode[];
  off: Set<string>;
  setOff: (next: Set<string>) => void;
  query: string;
  setQuery: (value: string) => void;
}) {
  const tree = useMemo(() => themeTree(verses), [verses]);
  const total = tree.reduce((sum, t) => sum + t.themes.length, 0);
  if (!total) return null;
  const q = query.trim().toLocaleLowerCase('pt-PT');
  const visible = tree
    .map((t) => ({ ...t, themes: t.themes.filter((th) => !q || `${t.name} ${th.label}`.toLocaleLowerCase('pt-PT').includes(q)) }))
    .filter((t) => t.themes.length);
  const set = (fulls: string[], on: boolean) => {
    const next = new Set(off);
    for (const f of fulls) {
      if (on) next.delete(f);
      else next.add(f);
    }
    setOff(next);
  };
  return (
    <details className="group rounded-xl border border-border bg-surface p-3" open>
      <summary className="flex cursor-pointer items-center gap-2 text-sm font-medium">
        <ChevronDown className="size-4 transition-transform group-not-open:-rotate-90" aria-hidden />
        {off.size ? `Temas da cadeia: ${total - off.size} de ${total} escolhidos` : 'Escolher temas da cadeia'}
      </summary>
      <div className="mt-3 grid gap-3">
        <div className="flex flex-wrap gap-2">
          <div className="min-w-48 flex-1">
            <SearchInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filtrar temas…" aria-label="Filtrar temas" />
          </div>
          <Button type="button" size="sm" onClick={() => set(visible.flatMap((t) => t.themes.map((th) => th.full)), true)}>
            Todos
          </Button>
          <Button type="button" size="sm" onClick={() => set(visible.flatMap((t) => t.themes.map((th) => th.full)), false)}>
            Nenhum
          </Button>
        </div>
        <p className="text-sm text-muted">
          Cada caixa é um tema no nível mais fino do índice Thompson (tópico › secção › subsecção). Marque a caixa do tópico para marcar todos os seus temas.
        </p>
        <div className="pr-1">
          {visible.map((topic) => {
            const all = tree.find((t) => t.name === topic.name)!.themes;
            const on = all.filter((th) => !off.has(th.full)).length;
            return (
              <div key={topic.name} className="mb-3">
                <label className="flex items-center gap-2 text-sm font-semibold">
                  <Checkbox
                    checked={on === all.length}
                    ref={(el) => {
                      if (el) el.indeterminate = on > 0 && on < all.length;
                    }}
                    onChange={(e) => set(all.map((th) => th.full), e.target.checked)}
                  />
                  {topic.name} <span className="font-normal text-muted">({topic.count})</span>
                </label>
                <div className="ml-6 mt-1 grid gap-1">
                  {topic.themes.map((th) => (
                    <label key={th.full} className={cn('flex items-start gap-2 text-sm')}>
                      <Checkbox checked={!off.has(th.full)} onChange={(e) => set([th.full], e.target.checked)} />
                      <span>
                        {th.label} <span className="text-muted">· {th.count} {th.count === 1 ? 'versículo' : 'versículos'} · nível {th.depth}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </details>
  );
}
