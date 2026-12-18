import { Network } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Section } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input, Select } from '@/components/ui/field';
import { explore, utils, type Options, type Priority, type Scope, type Sort, type Start, type Strategy, type Weights } from '@/lib/crossrefs';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { PassageFields, usePassageForm } from './passage-fields';
import { Results } from './results';
import { ScopePicker } from './scope-picker';
import { WEIGHTS_KEY, describe, readWeights, type Run } from './shared';
import { WeightsPanel } from './weights-panel';

export function Explorer({ books }: { books: BibleBook[] }) {
  const form = usePassageForm(books);
  const { ranges, current } = form;
  // Expert-tool habit: the last settings stay between visits.
  const saved = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('crossrefs.settings') || '{}') as Record<string, unknown>;
    } catch {
      return {};
    }
  }, []);
  const [depth, setDepth] = useState(Number(saved.depth) || 2);
  const [totalLimit, setTotalLimit] = useState(Number(saved.totalLimit) || 200);
  const [perVerse, setPerVerse] = useState(Number(saved.perVerse) || 100);
  const [strategy, setStrategy] = useState<Strategy>((saved.strategy as Strategy) || 'breadth');
  const [testament, setTestament] = useState<Options['testament']>((saved.testament as Options['testament']) || 'both');
  const [scope, setScope] = useState<Scope>(saved.scope === 'selected' ? 'all' : (saved.scope as Scope) || 'all');
  const [scopeBooks, setScopeBooks] = useState<Set<number>>(() => new Set());
  const [scopeQuery, setScopeQuery] = useState('');
  const [priority, setPriority] = useState<Priority>((saved.priority as Priority) || 'source');
  const [sort, setSort] = useState<Sort>((saved.sort as Sort) || 'relevance');
  const [includeRanges, setIncludeRanges] = useState(saved.includeRanges !== false);
  const [weights, setWeights] = useState<Weights>(readWeights);
  useEffect(() => {
    try {
      localStorage.setItem('crossrefs.settings', JSON.stringify({ depth, totalLimit, perVerse, strategy, testament, scope, priority, sort, includeRanges }));
    } catch {
      /* ignore */
    }
  }, [depth, totalLimit, perVerse, strategy, testament, scope, priority, sort, includeRanges]);
  const [busy, setBusy] = useState(false);
  const [run, setRun] = useState<Run | null>(null);
  const [, setTick] = useState(0);
  const results = useRef<HTMLElement>(null);

  useEffect(() => {
    const bump = () => setTick((n) => n + 1);
    window.addEventListener('memolistchange', bump);
    window.addEventListener('storage', bump);
    return () => {
      window.removeEventListener('memolistchange', bump);
      window.removeEventListener('storage', bump);
    };
  }, []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    let passages = ranges;
    if (!passages.length) {
      const p = current();
      if (p.endChapter < p.chapter || (p.endChapter === p.chapter && p.endVerse < p.verse)) {
        toast.warning('O fim do intervalo deve ser igual ou posterior ao início.');
        return;
      }
      passages = [p];
    }
    if (scope === 'selected' && !scopeBooks.size) {
      toast.warning('Selecione pelo menos um grupo ou livro, ou escolha outro âmbito de livros.');
      return;
    }
    const nodes = utils().expandPassagesToNodes(passages, books);
    if (!nodes.length) {
      toast.warning('Os intervalos selecionados não contêm versículos válidos.');
      return;
    }
    const w = utils().normalizeWeights(weights) as Weights;
    try {
      localStorage.setItem(WEIGHTS_KEY, JSON.stringify(w));
    } catch {
      /* ignore */
    }
    const options: Options = { depth, totalLimit, perVerseLimit: perVerse, strategy, testament, scope, scopeBooks, priority, sort, includeRanges, weights: w };
    const start: Start = { reference: passages.map((p) => describe(books, p)).join('; '), nodes };
    setBusy(true);
    setTimeout(async () => {
      try {
        await loadGroups(['tsk']);
        if (priority === 'colored' || sort === 'colored') await loadGroups(['highlight', 'highlightRankingData']);
        if (w.strong > 0) await loadGroups(['hebrewRefs', 'greekRefs', 'lxxRefs']);
        const result = explore(books, start, options);
        setRun({ start, result, options });
        toast[result.truncated ? 'warning' : 'success'](
          result.truncated ? 'A exploração atingiu o limite de ligações listadas.' : 'Exploração concluída.',
        );
        setTimeout(() => results.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Não foi possível explorar as referências.');
      } finally {
        setBusy(false);
      }
    }, 30);
  };

  return (
    <div className="grid gap-6">
      <Section className="p-5">
        {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Ctrl+Enter submits from any field */}
        <form onSubmit={submit} onKeyDown={(e) => (e.ctrlKey || e.metaKey) && e.key === 'Enter' && submit(e)} className="grid gap-10">
          <PassageFields books={books} form={form} />

          <fieldset className="grid gap-3">
            <legend className="mb-1 font-serif text-lg font-semibold">2. Profundidade, filtros e ordenação</legend>
            <div className="grid gap-3 sm:grid-cols-4">
              <Field label="Profundidade (1–1000)" htmlFor="x-depth">
                <Input id="x-depth"  type="number" min={1} max={1000} value={depth} required onChange={(e) => setDepth(Number(e.target.value))} />
              </Field>
              <Field label="Máx. ligações listadas" htmlFor="x-total">
                <Input id="x-total"  type="number" min={1} max={100000000} value={totalLimit} required onChange={(e) => setTotalLimit(Number(e.target.value))} />
              </Field>
              <Field label="Máx. por versículo explorado" htmlFor="x-per">
                <Input id="x-per"  type="number" min={1} max={100} value={perVerse} required onChange={(e) => setPerVerse(Number(e.target.value))} />
              </Field>
              <Field label="Ordem de exploração" htmlFor="x-strategy">
                <Select id="x-strategy" value={strategy} onChange={(e) => setStrategy(e.target.value as Strategy)}>
                  <option value="breadth">Em largura — ligações mais próximas primeiro</option>
                  <option value="depth">Em profundidade — seguir cada ramo</option>
                </Select>
              </Field>
              <Field label="Testamento" htmlFor="x-testament">
                <Select id="x-testament" value={testament} onChange={(e) => setTestament(e.target.value as Options['testament'])}>
                  <option value="both">Antigo e Novo Testamento</option>
                  <option value="old">Só Antigo Testamento</option>
                  <option value="new">Só Novo Testamento</option>
                </Select>
              </Field>
              <Field label="Âmbito dos livros" htmlFor="x-scope">
                <Select id="x-scope" value={scope} onChange={(e) => setScope(e.target.value as Scope)}>
                  <option value="all">Todos os livros</option>
                  <option value="same">Só o mesmo livro de origem</option>
                  <option value="other">Só outros livros</option>
                  <option value="selected">Grupos e livros selecionados</option>
                </Select>
              </Field>
              <Field label="Prioridade de exploração" htmlFor="x-priority">
                <Select id="x-priority" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
                  <option value="source">Ordem original do TSK</option>
                  <option value="connected">Mais ligações próprias</option>
                  <option value="sparse">Menos ligações próprias</option>
                  <option value="colored">Melhor ranking de palavras coloridas</option>
                </Select>
              </Field>
              <Field label="Ordenação dos resultados" htmlFor="x-sort">
                <Select id="x-sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                  <option value="relevance">Relevância na rede explorada</option>
                  <option value="closest">Mais próximos do inicial</option>
                  <option value="incoming">Mais ligações recebidas</option>
                  <option value="outgoing">Mais ligações próprias</option>
                  <option value="colored">Palavras coloridas ponderadas</option>
                  <option value="canonical">Ordem bíblica</option>
                </Select>
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={includeRanges} onChange={(e) => setIncludeRanges(e.target.checked)} />
              Incluir referências cruzadas que abrangem vários versículos
            </label>

            <ScopePicker books={books} scopeBooks={scopeBooks} setScopeBooks={setScopeBooks} scopeQuery={scopeQuery} setScopeQuery={setScopeQuery} setScope={setScope} />
            <WeightsPanel weights={weights} setWeights={setWeights} />
          </fieldset>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-xl text-sm text-muted">Esta página usa a fonte TSK. Para cruzar também comentário, Espírito de Profecia, livros, revistas, dissertações ou YouTube, use a versão completa. Atalho: Ctrl+Enter.</p>
            <Button type="submit" variant="primary" disabled={busy || (scope === 'selected' && !scopeBooks.size)}>
              <Network aria-hidden /> {busy ? 'A explorar…' : 'Explorar referências'}
            </Button>
          </div>
        </form>
      </Section>

      {run && <Results run={run} sectionRef={results} refresh={() => setTick((n) => n + 1)} />}
    </div>
  );
}
