import { ChevronRight, Link2, ListChecks } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Loading, Notice, Page, PageHeader, Section } from '@/components/page';
import { ThemeResults, type Pick } from '@/components/theme-results';
import { Button } from '@/components/ui/button';
import { Checkbox, Label, SearchInput } from '@/components/ui/field';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { CATEGORIES, ISBE, loadEntries, matchRank, searchTerms, SOURCE_BY_ID, type Category, type Entry } from '@/lib/theme-search';
import { countVerses, type ThemeSource } from '@/lib/theme-sources';
import { useAsync } from '@/lib/use-async';
import { cn, formatNumber } from '@/lib/utils';

const FIRST = 8;
const MORE = 100;
const EXAMPLES = ['fé', 'amor', 'oração', 'esperança', 'sábado', 'perdão'];

export function ThemesPage() {
  const base = useAsync(() => loadGroups(['bible', 'refs', 'memoList']).then(() => window.BIBLE_PT as BibleBook[]));
  return (
    <Page>
      <PageHeader title="Procurar um tema" description="Escreva um tema e veja o que há sobre ele nos índices temáticos, nos dicionários e na biblioteca. Marque os que quiser para praticar ou memorizar os versículos." />
      {base.status === 'loading' && <Loading>A carregar a Bíblia…</Loading>}
      {base.status === 'error' && <Notice tone="error">{base.error}</Notice>}
      {base.status === 'ready' && <Themes books={base.data} />}
    </Page>
  );
}

/** The rows of every source asked for, filled in as each one arrives. */
function useEntries(sources: ThemeSource[]) {
  const [data, setData] = useState<Record<string, Entry[]>>({});
  const [failed, setFailed] = useState<string[]>([]);
  const wanted = sources.map((s) => s.id).join();
  useEffect(() => {
    let alive = true;
    void (async () => {
      // one at a time: several of these files are large
      for (const source of sources) {
        try {
          const entries = await loadEntries(source);
          if (alive) setData((d) => (d[source.id] ? d : { ...d, [source.id]: entries }));
        } catch {
          if (alive) setFailed((f) => (f.includes(source.label) ? f : [...f, source.label]));
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [wanted]);
  return { data, failed };
}

function Themes({ books }: { books: BibleBook[] }) {
  const [params, setParams] = useSearchParams();
  const only = CATEGORIES.find((c) => c.id === params.get('fonte'));
  const [query, setQuery] = useState(params.get('q') ?? '');
  const [isbe, setIsbe] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(() => new Set());
  const [results, setResults] = useState<Pick[] | null>(null);
  const resultsRef = useRef<HTMLElement>(null);

  const categories = useMemo(() => CATEGORIES.map((c) => (c.id === 'dicionarios' && isbe ? { ...c, sources: [...c.sources, ISBE] } : c)), [isbe]);
  const searching = query.trim().length > 1;
  const shown = categories.filter((c) => !only || c.id === only.id);
  const needed = searching || only ? shown.flatMap((c) => c.sources) : [];
  const { data, failed } = useEntries(needed);

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  const change = (value: string) => {
    setQuery(value);
    setParam('q', value);
  };
  const toggle = (key: string, on: boolean, clear: string[] = []) => {
    const next = new Set(picked);
    clear.forEach((k) => next.delete(k));
    if (on) next.add(key);
    else next.delete(key);
    setPicked(next);
    setResults(null);
  };
  const show = () => {
    const picks: Pick[] = [];
    for (const key of picked) {
      const [sourceId, kind, row, index] = key.split('|');
      const source = SOURCE_BY_ID.get(sourceId)!;
      const name = data[sourceId]?.find((e) => e.id === row)?.name ?? row;
      if (kind === 't') picks.push({ label: name, refs: source.refs(row) });
      else {
        const section = source.sections(row)[Number(index)];
        if (section) picks.push({ label: `${name} › ${section.name}`, refs: section.refs });
      }
    }
    setResults(picks);
    setTimeout(() => resultsRef.current?.scrollIntoView({ block: 'start' }), 50);
  };

  const terms = searching ? searchTerms(query) : [];
  return (
    <div className="grid gap-6">
      <Section className="grid gap-4 p-5">
        <div>
          <Label htmlFor="tm-search">Que tema procura?</Label>
          {/* oxlint-disable-next-line jsx-a11y/no-autofocus -- this page is a search: typing is the first thing to do */}
          <SearchInput id="tm-search" autoFocus value={query} onChange={(e) => change(e.target.value)} placeholder="Ex.: fé, oração, sábado…" />
        </div>
        <div role="group" aria-label="Onde procurar" className="flex flex-wrap items-center gap-2">
          {[{ id: '', label: 'Todas as fontes' }, ...CATEGORIES].map((c) => {
            const active = (only?.id ?? '') === c.id;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={active}
                onClick={() => setParam('fonte', c.id)}
                className={cn('min-h-9 rounded-full border px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-primary', active ? 'border-primary bg-primary-soft text-primary' : 'border-border bg-surface hover:bg-surface-2')}
              >
                {c.label}
              </button>
            );
          })}
        </div>
        {(!only || only.id === 'dicionarios') && (
          <label className="flex items-center gap-2 text-sm text-muted">
            <Checkbox checked={isbe} onChange={(e) => setIsbe(e.target.checked)} />
            Incluir a enciclopédia ISBE (ficheiro grande, cerca de 25 MB)
          </label>
        )}
        {!searching && (
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
            <span>{only ? only.description : 'Por exemplo:'}</span>
            {!only &&
              EXAMPLES.map((ex) => (
                <button key={ex} type="button" onClick={() => change(ex)} className="min-h-9 rounded-full border border-border bg-surface px-4 font-medium text-foreground hover:border-primary/50">
                  {ex}
                </button>
              ))}
          </div>
        )}
        {only?.id === 'thompson' && (
          <Link to="/temas/cadeia-thompson" className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">
            <Link2 className="size-4" aria-hidden /> Seguir uma cadeia a partir de um versículo
          </Link>
        )}
      </Section>

      {failed.length > 0 && <Notice tone="error">Não foi possível carregar: {failed.join(', ')}.</Notice>}
      {(searching || only) &&
        shown.map((c) => <Group key={`${c.id}|${query}`} category={c} data={data} terms={terms} alone={!!only} picked={picked} toggle={toggle} />)}

      {picked.size > 0 && (
        <div className="sticky bottom-20 z-10 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-primary bg-surface p-3 shadow-lg lg:bottom-4">
          <span className="text-sm font-medium" role="status">
            {formatNumber(picked.size)} {picked.size === 1 ? 'escolha' : 'escolhas'}
          </span>
          <span className="flex gap-2">
            <Button size="sm" onClick={() => { setPicked(new Set()); setResults(null); }}>
              Limpar
            </Button>
            <Button variant="primary" onClick={show}>
              <ListChecks aria-hidden /> Mostrar versículos
            </Button>
          </span>
        </div>
      )}
      {results && <ThemeResults books={books} picks={results} sectionRef={resultsRef} />}
    </div>
  );
}

function Group({ category, data, terms, alone, picked, toggle }: {
  category: Category;
  data: Record<string, Entry[]>;
  terms: string[];
  alone: boolean;
  picked: Set<string>;
  toggle: (key: string, on: boolean, clear?: string[]) => void;
}) {
  const [limit, setLimit] = useState(alone ? MORE : FIRST);
  useEffect(() => setLimit(alone ? MORE : FIRST), [alone]);
  const loading = category.sources.some((s) => !data[s.id]);
  const all = category.sources.flatMap((s) => data[s.id] ?? []);
  const matches = terms.length
    ? all
        .map((e) => ({ e, rank: matchRank(e, terms) }))
        .filter((x): x is { e: Entry; rank: number } => x.rank !== null)
        .sort((a, b) => a.rank - b.rank || a.e.name.localeCompare(b.e.name, 'pt-PT'))
        .map((x) => x.e)
    : all;
  if (!matches.length && !loading && !alone) return null;
  const headingId = `tm-${category.id}`;
  return (
    <section aria-labelledby={headingId} className="grid min-w-0 gap-2">
      <h2 id={headingId} className="flex flex-wrap items-baseline gap-2 text-lg font-semibold">
        {category.label}
        <span className="text-sm font-normal text-muted" role="status">
          {loading ? 'a carregar…' : `${formatNumber(matches.length)} ${matches.length === 1 ? 'tema' : 'temas'}`}
        </span>
      </h2>
      {matches.length > 0 && (
        <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
          {matches.slice(0, limit).map((e) => (
            <Row key={`${e.source.id}|${e.id}`} entry={e} category={category} picked={picked} toggle={toggle} />
          ))}
          {matches.length > limit && (
            <li className="p-2 text-center">
              <Button size="sm" onClick={() => setLimit(limit === FIRST ? MORE : limit + MORE)}>
                Mostrar mais ({formatNumber(matches.length - limit)})
              </Button>
            </li>
          )}
        </ul>
      )}
      {!matches.length && !loading && <p className="text-sm text-muted">Nada encontrado nesta fonte.</p>}
    </section>
  );
}

function Row({ entry, category, picked, toggle }: { entry: Entry; category: Category; picked: Set<string>; toggle: (key: string, on: boolean, clear?: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const { source, id } = entry;
  const key = `${source.id}|t|${id}`;
  const prefix = `${source.id}|s|${id}|`;
  const whole = picked.has(key);
  const sections = open ? source.sections(id) : [];
  const partial = !whole && [...picked].some((k) => k.startsWith(prefix));
  const hint = category.sources.length > 1 ? [source.label, entry.hint].filter(Boolean).join(' · ') : entry.hint;
  return (
    <li className="px-3 py-2">
      <div className="flex items-center gap-2">
        {category.sections ? (
          <button type="button" aria-expanded={open} aria-label={`${open ? 'Fechar' : 'Abrir'} subtemas de ${entry.name}`} className="grid size-7 shrink-0 place-items-center rounded-md hover:bg-surface-2" onClick={() => setOpen(!open)}>
            <ChevronRight className={cn('size-4 transition-transform', open && 'rotate-90')} aria-hidden />
          </button>
        ) : (
          <span className="size-7 shrink-0" aria-hidden />
        )}
        <label className="flex min-w-0 flex-1 items-center gap-2 text-sm">
          <Checkbox
            checked={whole}
            ref={(el) => {
              if (el) el.indeterminate = partial;
            }}
            onChange={(ev) => toggle(key, ev.target.checked, source.sections(id).map((_, i) => prefix + i))}
          />
          <span className="min-w-0 sm:flex sm:items-baseline sm:gap-2">
            <span className="block truncate font-medium">{entry.name}</span>
            {hint && <span className="block truncate text-muted">{hint}</span>}
          </span>
          {(open || whole) && <span className="ml-auto shrink-0 text-muted">{formatNumber(countVerses(source.refs(id)))} versículos</span>}
        </label>
      </div>
      {open && (
        <div className="ml-9 mt-1 grid gap-1">
          {!sections.length && <span className="text-sm text-muted">Sem subtemas: só as referências gerais.</span>}
          {sections.map((s, i) => (
            <label key={i} className="flex items-start gap-2 text-sm" style={{ paddingLeft: `${Math.max(0, s.depth - 1) * 14}px` }}>
              <Checkbox checked={whole || picked.has(prefix + i)} disabled={whole} onChange={(ev) => toggle(prefix + i, ev.target.checked)} />
              <span>
                {s.name} <span className="text-muted">· {formatNumber(countVerses(s.refs))}</span>
              </span>
            </label>
          ))}
        </div>
      )}
    </li>
  );
}
