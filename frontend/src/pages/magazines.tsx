import { ChevronDown } from 'lucide-react';
import { useDeferredValue, useMemo } from 'react';
import { Link } from 'react-router';
import { Loading, Notice } from '@/components/page';
import { TranslatedText } from '@/components/study/ref-text';
import { Button } from '@/components/ui/button';
import { Checkbox, SearchInput, Select } from '@/components/ui/field';
import { loadGroups } from '@/lib/legacy';
import { matches, searchable, type Article, type MagazineIndex } from '@/lib/magazine-index';
import { usePageState } from '@/lib/page-state';
import { bookHref } from '@/lib/study-library';
import { useAsync } from '@/lib/use-async';

const PAGE = 40;

/** What each magazine is, in a line. */
const ABOUT: Record<string, string> = {
  'Adventist Review': 'Revista geral da Igreja: atualidade, testemunhos, doutrina (inglês)',
  'Adventist World': 'Revista mensal para a igreja mundial (inglês)',
  'Amazing Facts — Estudos bíblicos': 'Lições de perguntas e respostas sobre doutrina',
  'Amazing Facts — Livros': 'Folhetos e pequenos livros sobre doutrina',
  'Andrews University Seminary Studies': 'Artigos académicos de teologia, desde 1963 (inglês)',
  DavarLogos: 'Revista académica de teologia (espanhol)',
  "Elders' Digest": 'Para anciãos: sermões, liderança, vida da igreja (inglês)',
  'General Conference Bulletin': 'Atas e sermões das assembleias da Conferência Geral (digitalizados)',
  'In Light of the Cross (William Earnhardt)': 'Comentários à lição e sermões (inglês)',
  JAAS: 'Revista académica do seminário adventista da Ásia (inglês)',
  JATS: 'Revista da Sociedade Teológica Adventista (inglês)',
  Kerygma: 'Revista académica de teologia do UNASP (português)',
  Ministry: 'Revista para pastores (inglês)',
  'Perspective Digest': 'Teologia explicada ao leitor comum (inglês)',
  'Revista Adventista': 'Revista da Igreja no Brasil (português)',
  'Sabbath School Net': 'Comentários diários à lição da Escola Sabatina (inglês)',
  'Sabbath School Quarterly': 'Lições antigas da Escola Sabatina (digitalizadas)',
  "Youth's Instructor": 'Revista para jovens dos pioneiros, século XIX (digitalizada)',
};

/** The themes of the index in a few groups (by name: a theme missing here goes to the last group). */
const GROUPS: [string, string[]][] = [
  ['Deus e salvação', ['Jesus Cristo', 'Deus e o Espírito Santo', 'Salvação e graça', 'Lei de Deus', 'Sábado']],
  ['Profecia e últimos tempos', ['Profecia: Daniel e Apocalipse', 'Santuário e juízo', 'Segunda vinda', 'Morte e vida eterna']],
  ['Vida cristã', ['Oração e vida espiritual', 'Família e casamento', 'Jovens e educação', 'Saúde']],
  ['Igreja e missão', ['Igreja e liderança', 'Missão e evangelismo', 'Ellen G. White e pioneiros']],
  ['Bíblia, ciência e história', ['Interpretação da Bíblia', 'Criação e ciência', 'História e arqueologia', 'Sociedade e liberdade religiosa']],
];

async function load(): Promise<MagazineIndex> {
  const response = await fetch('/data/study-books/magazine-index.json');
  if (response.status === 404) throw new Error('O índice das revistas ainda não foi criado. Corra: python3 scripts/build_magazine_index.py');
  if (!response.ok) throw new Error('Não foi possível ler o índice das revistas.');
  loadGroups(['lexiconCode']).catch(() => undefined); // for the translation of titles
  return response.json() as Promise<MagazineIndex>;
}

/** «Por tema»: the articles of every magazine by theme, magazine, year and words of the title. */
export function MagazineExplorer() {
  const state = useAsync(load);
  if (state.status === 'loading') return <Loading>A carregar o índice das revistas…</Loading>;
  if (state.status === 'error') return <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>;
  return <Explore index={state.data} />;
}

interface Filters {
  query: string;
  theme: number;
  magazine: number;
  year: number;
  shown: number;
}
const NONE: Filters = { query: '', theme: -1, magazine: -1, year: 0, shown: PAGE };

function Explore({ index }: { index: MagazineIndex }) {
  const [filters, setFilters] = usePageState<Filters>('magazines-filters', NONE, true);
  const [translate, setTranslate] = usePageState('magazines-translate', false, true);
  const [openGroup, setOpenGroup] = usePageState<number>('magazines-group', -1, true);
  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, shown: PAGE, ...patch }));
  const { theme, magazine, year, shown } = filters;
  const query = useDeferredValue(filters.query);

  const texts = useMemo(() => searchable(index), [index]);
  // everything but the theme: the theme buttons count what each one would give
  const base = useMemo(() => index.articles.filter((a, i) => matches(index, a, texts[i], { query, magazine, year })), [index, texts, query, magazine, year]);
  const counts = useMemo(() => {
    const out = index.themes.map(() => 0);
    for (const a of base) for (const t of a[5]) out[t] += 1;
    return out;
  }, [index, base]);
  const groups = useMemo(() => {
    const out = GROUPS.map(([name, names]) => [name, names.map((n) => index.themes.indexOf(n)).filter((i) => i >= 0)] as const);
    const listed = new Set(out.flatMap(([, themes]) => themes));
    index.themes.forEach((_, i) => !listed.has(i) && out[out.length - 1][1].push(i));
    return out;
  }, [index]);
  // the group of the chosen theme stays open
  const shownGroup = theme >= 0 ? groups.findIndex(([, themes]) => themes.includes(theme)) : openGroup;
  const found = useMemo(
    () => (theme < 0 ? base : base.filter((a) => a[5].includes(theme))).toSorted((a, b) => b[4] - a[4] || a[2].localeCompare(b[2])),
    [base, theme],
  );
  const years = useMemo(() => [...new Set(index.articles.map((a) => a[4]).filter(Boolean))].sort((a, b) => b - a), [index]);
  const filtered = !!query.trim() || theme >= 0 || magazine >= 0 || year > 0;

  return (
    <div className="grid gap-6">
      <div className="grid gap-3 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-[2fr_1.5fr_11rem]">
        <SearchInput aria-label="Palavras do título ou autor" placeholder="Palavras do título ou autor…" value={filters.query} onChange={(e) => set({ query: e.target.value })} />
        <Select aria-label="Revista" value={magazine} onChange={(e) => set({ magazine: Number(e.target.value) })}>
          <option value={-1}>Todas as revistas</option>
          {index.magazines.map((m, i) => (
            <option key={m.name} value={i}>{m.name}</option>
          ))}
        </Select>
        <Select aria-label="Ano" value={year} onChange={(e) => set({ year: Number(e.target.value) })}>
          <option value={0}>Todos os anos</option>
          {years.map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </Select>
      </div>

      <section aria-labelledby="mag-themes">
        <h2 id="mag-themes" className="mb-2 font-serif text-xl font-semibold">Temas</h2>
        <div className="flex flex-wrap gap-2">
          {groups.map(([name, themes], g) => (
            <Button key={name} variant={shownGroup === g ? 'soft' : 'secondary'} aria-expanded={shownGroup === g} aria-controls="mag-group" onClick={() => {
              setOpenGroup(shownGroup === g ? -1 : g);
              // a theme of another group stops filtering when the group is closed or changed
              if (theme >= 0) set({ theme: -1 });
            }}>
              {name}
              <ChevronDown aria-hidden className={shownGroup === g && themes.length ? 'rotate-180' : undefined} />
            </Button>
          ))}
        </div>
        {shownGroup >= 0 && (
          <div id="mag-group" role="group" aria-label={groups[shownGroup][0]} className="mt-2 flex flex-wrap gap-2 rounded-xl bg-surface-2 p-2">
            {groups[shownGroup][1].map((i) => (
              <Button key={index.themes[i]} size="sm" variant={theme === i ? 'primary' : 'secondary'} aria-pressed={theme === i} disabled={!counts[i] && theme !== i} onClick={() => set({ theme: theme === i ? -1 : i })}>
                {index.themes[i]} <span className="tabular opacity-70">{counts[i].toLocaleString('pt-PT')}</span>
              </Button>
            ))}
          </div>
        )}
      </section>

      {!filtered && <Magazines index={index} onPick={(i) => set({ magazine: i })} />}

      {filtered && (
        <section aria-labelledby="mag-articles" className="grid gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="mag-articles" aria-live="polite" className="font-serif text-xl font-semibold">
              {found.length.toLocaleString('pt-PT')} {found.length === 1 ? 'artigo' : 'artigos'}
            </h2>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={translate} onChange={(e) => setTranslate(e.target.checked)} /> Traduzir os títulos
            </label>
            <Button size="sm" variant="ghost" className="ml-auto" onClick={() => { setFilters(NONE); setOpenGroup(-1); }}>Limpar filtros</Button>
          </div>
          {magazine >= 0 && <Issues index={index} magazine={magazine} />}
          <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
            {found.slice(0, shown).map((a) => (
              <Row key={`${a[0]}.${a[1]}`} index={index} article={a} translate={translate} />
            ))}
          </ul>
          {shown < found.length && (
            <Button className="justify-self-start" onClick={() => setFilters((f) => ({ ...f, shown: f.shown + PAGE }))}>
              Mostrar mais ({(found.length - shown).toLocaleString('pt-PT')} por ver)
            </Button>
          )}
        </section>
      )}
    </div>
  );
}

function Row({ index, article: [issue, line, title, author, year, themes], translate }: { index: MagazineIndex; article: Article; translate: boolean }) {
  const [id, , mag] = index.issues[issue];
  const name = index.magazines[mag].name;
  // the Portuguese magazines need no translation
  const foreign = !['Revista Adventista', 'Kerygma', 'Novo Tempo'].some((p) => name.startsWith(p));
  return (
    <li className="px-4 py-3">
      <Link className="font-medium text-primary hover:underline" to={bookHref('magazine', id, line)}>{title}</Link>
      {translate && foreign && <span className="block text-sm"><TranslatedText text={title} /></span>}
      <p className="text-sm text-muted">{[name, year || '', author, themes.map((t) => index.themes[t]).join(', ')].filter(Boolean).join(' · ')}</p>
    </li>
  );
}

function Magazines({ index, onPick }: { index: MagazineIndex; onPick: (i: number) => void }) {
  const order = index.magazines.map((m, i) => ({ m, i })).sort((a, b) => b.m.articles - a.m.articles);
  return (
    <details>
      <summary className="cursor-pointer font-medium">Conhecer as {index.magazines.length} revistas</summary>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {order.map(({ m, i }) => (
          <li key={m.name}>
            <button type="button" onClick={() => onPick(i)} className="grid h-full w-full cursor-pointer content-start gap-1 rounded-xl border border-border bg-surface p-3 text-left hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-primary">
              <span className="font-semibold">{m.name}</span>
              {ABOUT[m.name] && <span className="text-sm text-muted">{ABOUT[m.name]}</span>}
              <span className="text-sm text-muted">
                {m.issues} {m.issues === 1 ? 'número' : 'números'}
                {m.from ? ` · ${m.from === m.to ? m.from : `${m.from}–${m.to}`}` : ''}
                {' · '}
                {m.articles < m.issues ? 'quase sem títulos de artigos' : `${m.articles.toLocaleString('pt-PT')} artigos`}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** The issues of one magazine: the only way in for the scanned ones, whose pages have no titles. */
function Issues({ index, magazine }: { index: MagazineIndex; magazine: number }) {
  const issues = index.issues.filter((i) => i[2] === magazine).toSorted((a, b) => b[3] - a[3] || a[1].localeCompare(b[1]));
  return (
    <details className="rounded-xl border border-border bg-surface p-3" open={index.magazines[magazine].articles < issues.length}>
      <summary className="cursor-pointer text-sm font-medium">Os {issues.length} números desta revista</summary>
      <ul className="mt-2 grid max-h-72 gap-1 overflow-y-auto sm:grid-cols-2">
        {issues.map(([id, title]) => (
          <li key={id}>
            <Link className="text-sm text-primary hover:underline" to={bookHref('magazine', id, 0)}>{title}</Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
