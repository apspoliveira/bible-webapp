import { BookOpen, PanelRight } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { Link } from 'react-router';
import { Loading, Notice, Page, PageHeader } from '@/components/page';
import { PracticeButton } from '@/components/study/practice';
import { useStudyHost } from '@/components/study/study-host';
import { Button } from '@/components/ui/button';
import { BELIEFS, BELIEF_GROUPS, type Belief, type LibraryKind } from '@/data/crencas';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { beliefPassages } from '@/lib/theology';
import { bookHref } from '@/lib/study-library';
import { useAsync } from '@/lib/use-async';

async function load() {
  await loadGroups(['bible']);
  return window.BIBLE_PT as BibleBook[];
}

const COLLECTION: Record<LibraryKind, string> = { study: 'study', dissertation: 'dissertation', prophecy: 'prophecy', literature: 'literature' };

function BeliefCard({ belief, books, study }: { belief: Belief; books: BibleBook[]; study: ReturnType<typeof useStudyHost> }) {
  const refs = useMemo(() => beliefPassages(books, belief), [belief, books]);
  const passages = refs.map((r) => r.passage);
  const topic = { kind: `Crença ${belief.n}`, title: <><strong>{belief.title}.</strong> {belief.summary}</>, passages };
  return (
    <details id={`crenca-${belief.n}`} className="bible-leaf group rounded-2xl border border-border bg-surface open:shadow-sm">
      <summary className="flex cursor-pointer list-none items-start gap-3 p-4 focus-visible:outline-2 focus-visible:outline-primary">
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--area-soft,var(--primary-soft))] font-semibold text-[var(--area-text,var(--primary))]">{belief.n}</span>
        <span className="min-w-0">
          <span className="block font-serif text-lg font-semibold">{belief.title}</span>
          <span className="block text-sm text-muted">{belief.summary}</span>
        </span>
      </summary>
      <div className="grid gap-4 border-t border-border p-4">
        <div>
          <h3 className="eyebrow mb-2">Textos-chave (abrem no painel de estudo)</h3>
          <ul className="flex flex-wrap gap-2">
            {refs.map(({ text, passage }) => (
              <li key={text}>
                <Button size="sm" variant="secondary" onClick={() => study.open(passage, topic)}>
                  {text}
                </Button>
              </li>
            ))}
          </ul>
          <div className="mt-3">
            <PracticeButton passages={passages} label="Praticar estes textos" />
          </div>
        </div>
        {belief.library.length > 0 && (
          <div>
            <h3 className="eyebrow mb-2">Na biblioteca</h3>
            <ul className="grid gap-1.5 text-sm">
              {belief.library.map((work) => (
                <li key={work.id} className="flex flex-wrap items-start justify-between gap-2">
                  <Link className="inline-flex min-h-6 min-w-0 items-start gap-2 text-primary underline-offset-2 hover:underline" to={bookHref(COLLECTION[work.kind], work.id, 1)}>
                    <BookOpen className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <span lang={work.en ? 'en' : undefined}>{work.title}</span>
                  </Link>
                  {passages.length > 0 && (
                    <Button size="sm" variant="ghost" onClick={() => study.open(passages[0], { ...topic, kind: `Crença ${belief.n} · obra`, title: <><span lang={work.en ? 'en' : undefined}>{work.title}</span>: estude os textos da crença «{belief.title}» ao lê-la.</> })}>
                      <PanelRight aria-hidden /> Estudar os textos
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </details>
  );
}

function BeliefsView({ books }: { books: BibleBook[] }) {
  const study = useStudyHost(books);
  return (
    <div className="grid gap-8">
      <Notice>
        Os títulos e os textos-chave seguem as 28 Crenças Fundamentais da Igreja Adventista do Sétimo Dia (Associação Geral). As frases de resumo são nossas, não o texto oficial. Cada texto-chave abre no painel de estudo; nele, o separador «Teologia» diz quais crenças citam o versículo.
      </Notice>
      {BELIEF_GROUPS.map((group) => (
        <section key={group} aria-labelledby={`g-${group}`} className="grid gap-3">
          <h2 id={`g-${group}`} className="font-serif text-xl font-semibold">{group}</h2>
          <div className="grid gap-3">
            {BELIEFS.filter((b) => b.group === group).map((belief) => (
              <BeliefCard key={belief.n} belief={belief} books={books} study={study} />
            ))}
          </div>
        </section>
      ))}
      {study.sheet}
    </div>
  );
}

/** The 28 Fundamental Beliefs of the Seventh-day Adventist Church, each with key texts to study and practise and the works of the library that deal with it. */
export function BeliefsPage() {
  const state = useAsync(load);
  useEffect(() => {
    document.title = 'As 28 crenças · Estudo bíblico';
  }, []);
  return (
    <Page>
      <PageHeader title="As 28 crenças" description="O que a Igreja Adventista ensina, uma crença de cada vez: textos-chave para estudar e decorar e as obras da biblioteca sobre cada tema." />
      {state.status === 'loading' && <Loading>A carregar a Bíblia…</Loading>}
      {state.status === 'error' && <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>}
      {state.status === 'ready' && <BeliefsView books={state.data} />}
    </Page>
  );
}
