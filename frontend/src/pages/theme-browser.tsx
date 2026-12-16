import { BookmarkCheck, BookmarkPlus, ChevronRight, Download, ListChecks, Pencil } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Cluster, Loading, Notice, Page, PageHeader, ResultCard, ResultList, ResultsHeader, Section, useDensity } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Checkbox, Label, SearchInput, Segmented, Select } from '@/components/ui/field';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { saveManyWithUndo, toggleWithUndo } from '@/lib/memo-undo';
import { routeForLegacyHref } from '@/lib/routes';
import { countVerses, type ThemeRef, type ThemeSource } from '@/lib/theme-sources';
import { useAsync } from '@/lib/use-async';
import { cn, downloadText, formatNumber, normalize } from '@/lib/utils';

const PAGE = 150;
const SHOWN = 300;

interface Props {
  title: string;
  description: string;
  parent?: { label: string; to: string };
  sources: ThemeSource[];
}

/** One page that browses one or more collections of themes and lists the verses of what is picked. */
export function ThemeBrowserPage({ title, description, parent, sources }: Props) {
  const base = useAsync(() => loadGroups(['bible', 'refs', 'memoList']).then(() => window.BIBLE_PT as BibleBook[]));
  const [sourceId, setSourceId] = useState(sources[0].id);
  const source = sources.find((s) => s.id === sourceId) ?? sources[0];
  // Picks are kept per source so switching tabs does not lose them.
  const [pickedBy, setPickedBy] = useState<Record<string, Set<string>>>({});
  const picked = pickedBy[source.id] ?? new Set<string>();
  const setPicked = (next: Set<string>) => setPickedBy((p) => ({ ...p, [source.id]: next }));

  return (
    <Page>
      <PageHeader title={title} description={description} parent={parent} />
      {base.status === 'loading' && <Loading>A carregar a Bíblia…</Loading>}
      {base.status === 'error' && <Notice tone="error">{base.error}</Notice>}
      {base.status === 'ready' && (
        <div className="grid gap-6">
          {sources.length > 1 && (
            <div className="grid gap-2">
              {/* Tabs from sm up; a native select below it (tab-navigation: overflow → select fallback). */}
              <div className={sources.length > 5 ? 'hidden' : 'hidden sm:block'}>
                <Segmented
                  role="tablist"
                  panelId="tb-panel"
                  label="Fonte dos temas"
                  value={sourceId}
                  onChange={setSourceId}
                  options={sources.map((s) => ({ value: s.id, label: s.label }))}
                />
              </div>
              <div className={sources.length > 5 ? 'max-w-sm' : 'sm:hidden'}>
                <Label htmlFor="tb-source">Fonte dos temas</Label>
                <Select id="tb-source" value={sourceId} onChange={(e) => setSourceId(e.target.value)}>
                  {sources.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </Select>
              </div>
              <p className="text-sm text-muted">{source.description}</p>
            </div>
          )}
          <div id="tb-panel" role={sources.length > 1 ? 'tabpanel' : undefined} className="grid gap-6">
            <SourceLoader key={source.id} source={source} books={base.data} picked={picked} setPicked={setPicked} />
          </div>
        </div>
      )}
    </Page>
  );
}

function SourceLoader(props: { source: ThemeSource; books: BibleBook[]; picked: Set<string>; setPicked: (next: Set<string>) => void }) {
  const state = useAsync(() => props.source.load());
  if (state.status === 'loading') return <Loading>A carregar {props.source.label}…</Loading>;
  if (state.status === 'error') return <Notice tone="error">{state.error}</Notice>;
  return <Browser {...props} />;
}

function Browser({ source, books, picked, setPicked }: { source: ThemeSource; books: BibleBook[]; picked: Set<string>; setPicked: (next: Set<string>) => void }) {
  const rows = useMemo(() => source.rows(), [source]);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const [limit, setLimit] = useState(PAGE);
  const [showResults, setShowResults] = useState(false);
  const resultsRef = useRef<HTMLElement>(null);
  const q = normalize(query.trim());
  const matches = useMemo(() => (q ? rows.filter((r) => normalize(`${r.name} ${r.hint ?? ''}`).includes(q)) : rows), [rows, q]);
  useEffect(() => setLimit(PAGE), [q]);

  const sectionKeys = (id: string) => source.sections(id).map((_, i) => `s:${id}:${i}`);
  const toggle = (key: string, on: boolean, clear: string[] = []) => {
    const next = new Set(picked);
    clear.forEach((k) => next.delete(k));
    if (on) next.add(key);
    else next.delete(key);
    setPicked(next);
    setShowResults(false);
  };
  const [noun, nouns] = source.noun;

  return (
    <>
      <Section className="grid gap-3 p-5">
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-56 flex-1">
            <Label htmlFor="tb-search">Procurar entre {formatNumber(rows.length)} {nouns}</Label>
            <SearchInput id="tb-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Escreva parte do nome…" />
          </div>
          <Button type="button" size="sm" disabled={!picked.size} onClick={() => setPicked(new Set())}>
            Limpar ({picked.size})
          </Button>
          <Button type="button" variant="primary" disabled={!picked.size} onClick={() => { setShowResults(true); setTimeout(() => resultsRef.current?.scrollIntoView({ block: 'start' }), 50); }}>
            <ListChecks aria-hidden /> Mostrar versículos
          </Button>
        </div>
        <p className="text-sm text-muted">
          {formatNumber(matches.length)} {matches.length === 1 ? noun : nouns}. Marque para incluir todos os versículos{hasSections(source) ? (source.id === 'x' ? '' : ', ou abra (▸) e marque só as obras ou os subtemas') : ''}.
        </p>
        <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
          {matches.slice(0, limit).map((r) => {
            const isOpen = open.has(r.id);
            const whole = picked.has(`t:${r.id}`);
            const secs = isOpen ? source.sections(r.id) : [];
            const partial = !whole && picked.size > 0 && [...picked].some((k) => k.startsWith(`s:${r.id}:`));
            const canOpen = source.sections(r.id).length > 0 || hasSections(source);
            return (
              <li key={r.id} className="px-3 py-2">
                <div className="flex items-center gap-2">
                  {canOpen ? (
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-label={`${isOpen ? 'Fechar' : 'Abrir'} subtemas de ${r.name}`}
                      className="grid size-7 shrink-0 place-items-center rounded-md hover:bg-surface-2"
                      onClick={() => {
                        const next = new Set(open);
                        if (isOpen) next.delete(r.id);
                        else next.add(r.id);
                        setOpen(next);
                      }}
                    >
                      <ChevronRight className={cn('size-4 transition-transform', isOpen && 'rotate-90')} aria-hidden />
                    </button>
                  ) : (
                    <span className="size-7 shrink-0" aria-hidden />
                  )}
                  <label className="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium">
                    <Checkbox
                      checked={whole}
                      ref={(el) => {
                        if (el) el.indeterminate = partial;
                      }}
                      onChange={(e) => toggle(`t:${r.id}`, e.target.checked, sectionKeys(r.id))}
                    />
                    <span className="truncate">{r.name}</span>
                    {r.hint && <span className="hidden shrink-0 font-normal text-muted sm:inline">· {r.hint}</span>}
                    {(isOpen || whole) && <span className="shrink-0 font-normal text-muted">· {formatNumber(countVerses(source.refs(r.id)))} versículos</span>}
                  </label>
                </div>
                {isOpen && (
                  <div className="ml-9 mt-1 grid gap-1">
                    {secs.length === 0 && <span className="text-sm text-muted">Sem subtemas: só as referências gerais.</span>}
                    {secs.map((s, i) => (
                      <label key={i} className="flex items-start gap-2 text-sm" style={{ paddingLeft: `${Math.max(0, s.depth - 1) * 14}px` }}>
                        <Checkbox checked={whole || picked.has(`s:${r.id}:${i}`)} disabled={whole} onChange={(e) => toggle(`s:${r.id}:${i}`, e.target.checked)} />
                        <span>
                          {s.name} <span className="text-muted">· {formatNumber(countVerses(s.refs))}</span>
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
          {!matches.length && <li className="p-4 text-sm text-muted">Nada encontrado para «{query}». Tente outra palavra.</li>}
        </ul>
      </Section>
      {showResults && <Results source={source} books={books} picked={picked} rows={rows} sectionRef={resultsRef} />}
    </>
  );
}

/** Whether this source has sub-themes worth opening (everything except the dictionaries). */
function hasSections(source: ThemeSource) {
  return !['easton', 'easton-pt', 'smith', 'isbe'].includes(source.id);
}

interface Hit {
  bookIdx: number;
  chapter: number;
  verse: number;
  themes: string[];
}

function Results({ source, books, picked, rows, sectionRef }: { source: ThemeSource; books: BibleBook[]; picked: Set<string>; rows: { id: string; name: string }[]; sectionRef: React.RefObject<HTMLElement | null> }) {
  const [density] = useDensity();
  const [limit, setLimit] = useState(SHOWN);
  const [tick, setTick] = useState(0);
  const memo = window.BibleMemoList!;

  const hits = useMemo(() => {
    const names = new Map(rows.map((r) => [r.id, r.name]));
    const map = new Map<string, Hit>();
    const add = (refs: ThemeRef[], label: string) => {
      for (const r of refs) {
        const max = books[r.bookIdx]?.chapters[r.chapter - 1]?.length ?? 0;
        for (let v = r.verseStart; v <= Math.min(r.verseEnd, max); v++) {
          const key = `${r.bookIdx}.${r.chapter}.${v}`;
          let h = map.get(key);
          if (!h) map.set(key, (h = { bookIdx: r.bookIdx, chapter: r.chapter, verse: v, themes: [] }));
          if (!h.themes.includes(label)) h.themes.push(label);
        }
      }
    };
    for (const key of picked) {
      const [kind, id, idx] = key.split(':');
      const name = names.get(id) ?? id;
      if (kind === 't') add(source.refs(id), name);
      else {
        const s = source.sections(id)[Number(idx)];
        if (s) add(s.refs, `${name} › ${s.name}`);
      }
    }
    return [...map.values()].sort((a, b) => a.bookIdx - b.bookIdx || a.chapter - b.chapter || a.verse - b.verse);
  }, [source, picked, rows, books]);

  const name = (h: Hit) => `${books[h.bookIdx].name} ${h.chapter}:${h.verse}`;
  const memoItem = useCallback(
    (h: Hit) => ({
      bookIdx: h.bookIdx,
      chapter: h.chapter,
      verseStart: h.verse,
      verseEnd: h.verse,
      reference: `${books[h.bookIdx].name} ${h.chapter}:${h.verse}`,
      source: source.id,
      context: h.themes.slice(0, 2).join('; '),
    }),
    [books, source.id],
  );
  void tick;
  const text = (h: Hit) => books[h.bookIdx]?.chapters[h.chapter - 1]?.[h.verse - 1] ?? '';

  const download = () => {
    const lines = [`Versículos por tema — ${source.label}`, `${formatNumber(hits.length)} versículos`, ''];
    hits.forEach((h, i) => lines.push(`${i + 1}. ${name(h)} (${h.themes.slice(0, 3).join('; ')}${h.themes.length > 3 ? '…' : ''})`, `   ${text(h)}`, ''));
    downloadText(`versiculos por tema - ${source.id}.txt`, '﻿' + lines.join('\r\n'));
  };

  return (
    <section ref={sectionRef} aria-labelledby="tb-results" className="grid min-w-0 scroll-mt-4 gap-4">
      <ResultsHeader id="tb-results" title="Versículos dos temas escolhidos" summary={`${formatNumber(hits.length)} versículos únicos · ${picked.size} ${picked.size === 1 ? 'escolha' : 'escolhas'}`}>
        <Cluster label="Lista de memorização">
          <Button size="sm" variant="soft" disabled={!hits.length} onClick={() => saveManyWithUndo(hits.map(memoItem), () => setTick((n) => n + 1))}>
            <BookmarkPlus aria-hidden /> Guardar todos na lista
          </Button>
          <Button size="sm" asChild>
            <Link to={routeForLegacyHref('index.html?tab=memo') ?? '/'}>Ver lista ({memo.count()})</Link>
          </Button>
        </Cluster>
        <Cluster label="Exportar">
          <Button size="sm" disabled={!hits.length} onClick={download}>
            <Download aria-hidden /> Descarregar .txt
          </Button>
        </Cluster>
      </ResultsHeader>
      <ResultList empty={!hits.length && 'Os temas escolhidos não têm versículos reconhecidos. Experimente outros.'}>
        {hits.slice(0, limit).map((h) => {
          const key = memo.makeKey(h.bookIdx, h.chapter, h.verse, h.verse);
          const saved = memo.has(key);
          const n = name(h);
          return (
            <ResultCard
              key={key}
              title={n}
              meta={density === 'compact' ? h.themes[0] : `${h.themes.slice(0, 3).join(' · ')}${h.themes.length > 3 ? ` · +${h.themes.length - 3}` : ''}`}
              actions={
                <>
                  <Button size="sm" asChild>
                    <Link to={routeForLegacyHref(memo.practiceUrl(h.bookIdx, h.chapter, h.verse)) ?? '/'}>
                      <Pencil aria-hidden /> Praticar
                    </Link>
                  </Button>
                  <Button size="sm" variant={saved ? 'success' : 'soft'} aria-pressed={saved} onClick={() => toggleWithUndo(memoItem(h), n, () => setTick((x) => x + 1))}>
                    {saved ? <BookmarkCheck aria-hidden /> : <BookmarkPlus aria-hidden />} {saved ? 'Guardado' : 'Memorizar'}
                  </Button>
                </>
              }
            >
              <p className="mt-1.5 text-base leading-relaxed">{text(h) || 'Texto indisponível nesta tradução.'}</p>
            </ResultCard>
          );
        })}
      </ResultList>
      {hits.length > limit && (
        <div className="text-center">
          <Button onClick={() => setLimit(limit + SHOWN)}>Mostrar mais ({formatNumber(hits.length - limit)})</Button>
        </div>
      )}
    </section>
  );
}
