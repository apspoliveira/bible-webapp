import { useDeferredValue, useMemo } from 'react';
import { Loading, Notice, Page, PageHeader, Pagination, Section, Stat } from '@/components/page';
import { Checkbox, Field, Segmented, Select } from '@/components/ui/field';
import { Progress } from '@/components/ui/progress';
import { Input } from '@/components/ui/field';
import { usePageState } from '@/lib/page-state';
import { useAsync } from '@/lib/use-async';
import { formatNumber } from '@/lib/utils';
import { Rank, Table, usePaged } from './rankings/shared';

const SOURCES: { label: string; items: { id: string; label: string }[] }[] = [
  { label: 'Tudo', items: [{ id: 'general', label: 'Geral (todas as fontes juntas)' }] },
  {
    label: 'Texto bíblico e comentários',
    items: [
      { id: 'bible', label: 'Bíblia' },
      { id: 'commentary', label: 'Comentário bíblico' },
    ],
  },
  {
    label: 'Biblioteca',
    items: [
      { id: 'prophecy', label: 'Espírito de Profecia' },
      { id: 'study', label: 'Livros de estudo' },
      { id: 'sabbath', label: 'Escola Sabatina' },
      { id: 'magazine', label: 'Revistas' },
      { id: 'dissertation', label: 'Dissertações' },
      { id: 'literature', label: 'Literatura cristã' },
      { id: 'poetry', label: 'Poesia' },
      { id: 'music', label: 'Letras de músicas' },
    ],
  },
  {
    label: 'Ver e ouvir',
    items: [
      { id: 'video', label: 'Vídeos' },
      { id: 'audio', label: 'Áudios' },
      { id: 'social', label: 'Redes sociais' },
    ],
  },
];
const LANGS: Record<string, string> = { por: 'Português', eng: 'English', spa: 'Español' };
type Entry = { tokens: number; [list: string]: number | [string, number][] };
type Data = Record<string, Entry>;

async function load(source: string): Promise<Data> {
  const response = await fetch(`/data/ngrams/${source}.json`, { cache: 'no-cache' });
  if (!response.ok) throw new Error('Esta fonte ainda não foi calculada. Corra python scripts/build_ngrams.py.');
  return response.json();
}

export function NgramsPage() {
  const [source, setSource] = usePageState('ngrams-source', 'general');
  return (
    <Page>
      <PageHeader title="Palavras e expressões mais usadas" description="As palavras, os pares e os trios de palavras que mais se repetem em cada parte da app, ou em todas juntas." />
      <Field label="Fonte" htmlFor="ng-source" className="max-w-md">
        <Select id="ng-source" value={source} onChange={(e) => setSource(e.target.value)}>
          {SOURCES.map((g) => (
            <optgroup key={g.label} label={g.label}>
              {g.items.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </optgroup>
          ))}
        </Select>
      </Field>
      <Source key={source} source={source} label={SOURCES.flatMap((g) => g.items).find((s) => s.id === source)?.label ?? source} />
    </Page>
  );
}

function Source({ source, label }: { source: string; label: string }) {
  const state = useAsync(() => load(source));
  if (state.status === 'loading') return <Loading>A carregar…</Loading>;
  if (state.status === 'error') return <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>;
  return <Lists data={state.data} label={label} />;
}

function Lists({ data, label }: { data: Data; label: string }) {
  const langs = Object.keys(data).sort((a, b) => data[b].tokens - data[a].tokens);
  const [langSaved, setLang] = usePageState('ngrams-lang', langs[0]);
  const lang = data[langSaved] ? langSaved : langs[0];
  const [n, setN] = usePageState<'1' | '2' | '3'>('ngrams-n', '2');
  const [common, setCommon] = usePageState('ngrams-common', false);
  const [query, setQuery] = usePageState('ngrams-query', '');
  const deferred = useDeferredValue(query).trim().toLowerCase();
  const entry = data[lang];
  const rows = useMemo(() => {
    const list = (entry?.[`${common ? 'all' : 'content'}${n}`] ?? []) as [string, number][];
    return list.map(([text, count], i) => ({ text, count, rank: i + 1 })).filter((r) => !deferred || r.text.includes(deferred));
  }, [entry, common, n, deferred]);
  const { page, pageCount, visible, setPage } = usePaged(rows, `${lang}|${n}|${common}|${deferred}`);
  const max = (entry?.[`${common ? 'all' : 'content'}${n}`] as [string, number][] | undefined)?.[0]?.[1] || 1;
  if (!entry) return <Notice>Sem texto nesta fonte.</Notice>;
  return (
    <div className="flex flex-col gap-6">
      <Section className="p-6">
        <div className="grid grid-cols-2 gap-6 md:grid-cols-3">
          <Stat value={formatNumber(entry.tokens)} label={`palavras em ${label.toLowerCase()} (${LANGS[lang] ?? lang})`} emphasis />
          <Stat value={rows[0]?.text ?? '—'} label="mais frequente nesta lista" />
          <Stat value={formatNumber(rows[0]?.count ?? 0)} label="ocorrências" />
        </div>
        <p className="mt-6 border-t border-border pt-4 text-sm leading-relaxed text-muted [text-wrap:pretty]">
          Conta as vezes que cada sequência aparece, sem misturar idiomas. Por omissão ficam de fora as sequências que começam ou acabam numa palavra muito comum (de, the, of…). Mostra as 1500 primeiras de cada tipo.
        </p>
      </Section>
      <div className="flex flex-wrap items-end gap-3">
        {langs.length > 1 && <Segmented compact label="Idioma" value={lang} onChange={setLang} options={langs.map((l) => ({ value: l, label: LANGS[l] ?? l }))} />}
        <Segmented compact label="Tamanho" value={n} onChange={setN} options={[{ value: '1', label: '1 palavra' }, { value: '2', label: '2 palavras' }, { value: '3', label: '3 palavras' }]} />
        <label className="flex min-h-8 items-center gap-2 text-sm">
          <Checkbox checked={common} onChange={(e) => setCommon(e.target.checked)} /> Incluir palavras comuns
        </label>
        <Input className="min-w-52 flex-1" type="search" name="ng-filter" autoComplete="off" spellCheck={false} placeholder="Filtrar por palavra…" aria-label="Filtrar por palavra" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <span className="tabular text-sm text-muted">{formatNumber(rows.length)} resultados</span>
      {rows.length ? (
        <>
          <Table
            head={
              <>
                <th className="w-16">Posição</th>
                <th>{n === '1' ? 'Palavra' : 'Expressão'}</th>
                <th className="w-[38%] min-w-40">Ocorrências</th>
                <th className="text-right">Por milhão</th>
              </>
            }
          >
            {visible.map((r) => (
              <tr key={r.text} className="transition-colors hover:bg-surface-2">
                <td>
                  <Rank value={r.rank} />
                </td>
                <td className="font-serif font-semibold">{r.text}</td>
                <td>
                  <div className="flex items-center gap-3">
                    <Progress decorative tone="primary" size="sm" value={(r.count / max) * 100} className="flex-1" />
                    <span className="tabular w-16 text-right font-semibold">{formatNumber(r.count)}</span>
                  </div>
                </td>
                <td className="tabular text-right text-foreground/80">{formatNumber(Math.round((r.count / entry.tokens) * 1e6))}</td>
              </tr>
            ))}
          </Table>
          <Pagination page={page} pageCount={pageCount} onChange={setPage} />
        </>
      ) : (
        <Notice>Nenhum resultado para este filtro.</Notice>
      )}
    </div>
  );
}
