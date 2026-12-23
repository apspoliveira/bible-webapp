import { BookOpen, Check, PanelRight, PencilLine } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Loading, Notice, Page, PageHeader } from '@/components/page';
import { PracticeButton } from '@/components/study/practice';
import { useStudyHost } from '@/components/study/study-host';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { BELIEFS, BELIEF_GROUPS, type Belief, type LibraryKind } from '@/data/crencas';
import { nextToStudy, readProgress, setMark, type BeliefMarks } from '@/lib/belief-progress';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { beliefPassages } from '@/lib/theology';
import { bookHref } from '@/lib/study-library';
import { useAsync } from '@/lib/use-async';

async function load() {
  await loadGroups(['bible']);
  return window.BIBLE_PT as BibleBook[];
}

const COLLECTION: Record<LibraryKind, string> = { study: 'study', dissertation: 'dissertation', prophecy: 'prophecy', literature: 'literature' };

type Mark = (n: number, mark: keyof BeliefMarks, on: boolean) => void;

function BeliefCard({ belief, books, study, marks, onMark }: { belief: Belief; books: BibleBook[]; study: ReturnType<typeof useStudyHost>; marks?: BeliefMarks; onMark: Mark }) {
  const practised = useCallback(() => onMark(belief.n, 'practised', true), [belief.n, onMark]);
  const refs = useMemo(() => beliefPassages(books, belief), [belief, books]);
  const passages = refs.map((r) => r.passage);
  const topic = { kind: `Crença ${belief.n}`, title: <><strong>{belief.title}.</strong> {belief.summary}</>, passages };
  return (
    <details id={`crenca-${belief.n}`} className="bible-leaf group scroll-mt-20 rounded-2xl border border-border bg-surface open:shadow-sm">
      <summary className="flex cursor-pointer list-none items-start gap-3 p-4 focus-visible:outline-2 focus-visible:outline-primary">
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--area-soft,var(--primary-soft))] font-semibold text-[var(--area-text,var(--primary))]">{belief.n}</span>
        <span className="min-w-0">
          <span className="block font-serif text-lg font-semibold">{belief.title}</span>
          <span className="block text-sm text-muted">{belief.summary}</span>
          {(marks?.studied || marks?.practised) && (
            <span className="mt-1.5 flex flex-wrap gap-2 text-sm font-medium text-success">
              {marks.studied && <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2"><Check aria-hidden className="size-3.5" /> Estudada</span>}
              {marks.practised && <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2"><PencilLine aria-hidden className="size-3.5" /> Praticada</span>}
            </span>
          )}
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
          <div className="mt-3 flex flex-wrap items-start gap-2">
            <PracticeButton passages={passages} label="Praticar estes textos" onDone={practised} />
            <Button size="sm" variant={marks?.studied ? 'ghost' : 'secondary'} aria-pressed={!!marks?.studied} onClick={() => onMark(belief.n, 'studied', !marks?.studied)}>
              <Check aria-hidden /> {marks?.studied ? 'Estudada (desmarcar)' : 'Marcar como estudada'}
            </Button>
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

function openBelief(id: string) {
  const card = document.getElementById(id) as HTMLDetailsElement | null;
  if (!card) return;
  card.open = true;
  card.scrollIntoView({ block: 'start' });
}

function BeliefsView({ books }: { books: BibleBook[] }) {
  const study = useStudyHost(books);
  const { hash } = useLocation();
  const [progress, setProgress] = useState(readProgress);
  const mark = useCallback<Mark>((n, what, on) => setProgress(setMark(n, what, on)), []);
  const studied = BELIEFS.filter((b) => progress[b.n]?.studied).length;
  const practised = BELIEFS.filter((b) => progress[b.n]?.practised).length;
  const next = nextToStudy(progress, BELIEFS.map((b) => b.n));
  // a link to one belief (#crenca-13) opens it: after the page has settled, or the router's scroll would undo it
  useEffect(() => {
    if (!/^#crenca-\d+$/.test(hash)) return;
    const timer = setTimeout(() => openBelief(hash.slice(1)), 60);
    return () => clearTimeout(timer);
  }, [hash]);
  return (
    <div className="grid gap-8">
      <Notice>
        Os títulos e os textos-chave seguem as 28 Crenças Fundamentais da Igreja Adventista do Sétimo Dia (Associação Geral). As frases de resumo são nossas, não o texto oficial. Cada texto-chave abre no painel de estudo; nele, o separador «Teologia» diz quais crenças citam o versículo.
      </Notice>
      <div className="grid gap-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p role="status" className="text-sm">
            <span className="font-semibold">{studied} de {BELIEFS.length} estudadas</span>
            <span className="text-muted"> · {practised} praticadas</span>
          </p>
          {next !== undefined && (
            <Button size="sm" variant="primary" onClick={() => openBelief(`crenca-${next}`)}>
              {studied ? 'Continuar' : 'Começar'} na crença {next}
            </Button>
          )}
        </div>
        <Progress value={(studied / BELIEFS.length) * 100} label="Crenças estudadas" tone={studied === BELIEFS.length ? 'success' : 'primary'} />
      </div>
      {BELIEF_GROUPS.map((group) => (
        <section key={group} aria-labelledby={`g-${group}`} className="grid gap-3">
          <h2 id={`g-${group}`} className="font-serif text-xl font-semibold">{group}</h2>
          <div className="grid gap-3">
            {BELIEFS.filter((b) => b.group === group).map((belief) => (
              <BeliefCard key={belief.n} belief={belief} books={books} study={study} marks={progress[belief.n]} onMark={mark} />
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
