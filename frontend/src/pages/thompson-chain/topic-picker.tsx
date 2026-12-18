import { ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Loading, Notice } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Checkbox, Label, SearchInput } from '@/components/ui/field';
import { loadGroups } from '@/lib/legacy';
import { topicInfo, topicNames, loadThompsonPt } from '@/lib/thompson-chain';
import { useAsync } from '@/lib/use-async';
import { cn, formatNumber, normalize } from '@/lib/utils';

const PAGE = 150;

/** The book's topics (~4000) with their sub-topics: pick whole topics or single sub-topics. */
function TopicPicker({ picked, setPicked }: { picked: Set<string>; setPicked: (next: Set<string>) => void }) {
  const all = useMemo(() => topicNames(), []);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Set<number>>(() => new Set());
  const [limit, setLimit] = useState(PAGE);
  const q = normalize(query.trim());
  const matches = useMemo(() => (q ? all.filter((t) => normalize(`${t.name} ${t.en}`).includes(q)) : all), [all, q]);
  useEffect(() => setLimit(PAGE), [q]);

  const toggle = (key: string, on: boolean, clear: string[] = []) => {
    const next = new Set(picked);
    clear.forEach((k) => next.delete(k));
    if (on) next.add(key);
    else next.delete(key);
    setPicked(next);
  };
  const sectionKeys = (id: number) => topicInfo(id).sections.map((_, i) => `s:${id}:${i}`);

  return (
    <div className="grid gap-3 rounded-xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-56 flex-1">
          <Label htmlFor="tp-search">Procurar entre os {formatNumber(all.length)} temas</Label>
          <SearchInput id="tp-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ex.: Faith, Love, Salvation, Sabbath…" />
        </div>
        <Button type="button" size="sm" disabled={!picked.size} onClick={() => setPicked(new Set())}>
          Limpar ({picked.size})
        </Button>
      </div>
      <p className="text-sm text-muted">
        {formatNumber(matches.length)} {matches.length === 1 ? 'tema' : 'temas'}. Marque um tema para incluir todos os seus versículos, ou abra-o (▸) e marque só os subtemas que quiser. Os nomes seguem o índice Thompson original (em inglês).
      </p>
      <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
        {matches.slice(0, limit).map((t) => {
          const isOpen = open.has(t.id);
          const whole = picked.has(`t:${t.id}`);
          const info = isOpen || whole ? topicInfo(t.id) : null;
          const partial = !whole && sectionKeys(t.id).some((k) => picked.has(k));
          return (
            <li key={t.id} className="px-3 py-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-label={`${isOpen ? 'Fechar' : 'Abrir'} subtemas de ${t.name}`}
                  className="grid size-7 place-items-center rounded-md hover:bg-surface-2"
                  onClick={() => {
                    const next = new Set(open);
                    if (isOpen) next.delete(t.id);
                    else next.add(t.id);
                    setOpen(next);
                  }}
                >
                  <ChevronRight className={cn('size-4 transition-transform', isOpen && 'rotate-90')} aria-hidden />
                </button>
                <label className="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium">
                  <Checkbox
                    checked={whole}
                    ref={(el) => {
                      if (el) el.indeterminate = partial;
                    }}
                    onChange={(e) => toggle(`t:${t.id}`, e.target.checked, sectionKeys(t.id))}
                  />
                  <span className="truncate">{t.name}</span>
                  {info && <span className="shrink-0 font-normal text-muted">· {formatNumber(info.verses)} versículos</span>}
                </label>
              </div>
              {isOpen && info && (
                <div className="ml-9 mt-1 grid gap-1">
                  {info.sections.length === 0 && <span className="text-sm text-muted">Sem subtemas: só referências gerais.</span>}
                  {info.sections.map((s, i) => (
                    <label key={i} className="flex items-start gap-2 text-sm" style={{ paddingLeft: `${Math.max(0, s.depth - 1) * 14}px` }}>
                      <Checkbox
                        checked={whole || picked.has(`s:${t.id}:${i}`)}
                        disabled={whole}
                        onChange={(e) => toggle(`s:${t.id}:${i}`, e.target.checked)}
                      />
                      <span>
                        {s.name.split(' › ').at(-1)} <span className="text-muted">· {formatNumber(s.verses)}</span>
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </li>
          );
        })}
        {matches.length > limit && (
          <li className="p-3 text-center">
            <Button type="button" size="sm" onClick={() => setLimit(limit + PAGE * 2)}>
              Mostrar mais ({formatNumber(matches.length - limit)})
            </Button>
          </li>
        )}
        {!matches.length && <li className="p-4 text-sm text-muted">Nenhum tema encontrado.</li>}
      </ul>
    </div>
  );
}

/** Loads the Thompson index the first time the topic list is opened. */
export function TopicPickerLoader(props: { picked: Set<string>; setPicked: (next: Set<string>) => void }) {
  const state = useAsync(() => Promise.all([loadGroups(['thompson']), loadThompsonPt()]));
  if (state.status === 'loading') return <Loading>A carregar o índice Thompson…</Loading>;
  if (state.status === 'error') return <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>;
  return <TopicPicker {...props} />;
}
