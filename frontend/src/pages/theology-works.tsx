import { BookOpen, PanelRight } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router';
import { Loading, Notice, Page, PageHeader, Section } from '@/components/page';
import { useStudyHost } from '@/components/study/study-host';
import { Button } from '@/components/ui/button';
import { BELIEFS, type LibraryKind, type LibraryWork } from '@/data/crencas';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { bookHref } from '@/lib/study-library';
import { beliefPassages } from '@/lib/theology';
import { useAsync } from '@/lib/use-async';

const COLLECTION: Record<LibraryKind, string> = { study: 'study', dissertation: 'dissertation', prophecy: 'prophecy' };

interface Listed extends LibraryWork {
  beliefs: number[];
}

/** Every work of the beliefs page once, with the numbers of the beliefs it serves. */
function listed(): Listed[] {
  const map = new Map<string, Listed>();
  for (const belief of BELIEFS) {
    for (const work of belief.library) {
      const entry = map.get(work.id) ?? { ...work, beliefs: [] };
      entry.beliefs.push(belief.n);
      map.set(work.id, entry);
    }
  }
  return [...map.values()];
}

function WorkList({ title, blurb, works, to, onStudy }: { title: string; blurb: string; works: Listed[]; to?: { label: string; href: string }; onStudy: (work: Listed) => void }) {
  if (!works.length) return null;
  return (
    <section aria-label={title} className="grid gap-3">
      <div>
        <h2 className="font-serif text-xl font-semibold">{title}</h2>
        <p className="text-sm text-muted">{blurb}</p>
      </div>
      <ul className="grid gap-2">
        {works.map((work) => (
          <li key={work.id}>
            <Section className="flex flex-wrap items-start justify-between gap-2 p-3">
              <Link className="inline-flex min-w-0 items-start gap-2 text-primary underline-offset-2 hover:underline" to={bookHref(COLLECTION[work.kind], work.id, 1)}>
                <BookOpen className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span lang={work.en ? 'en' : undefined}>{work.title}</span>
              </Link>
              <Button size="sm" variant="ghost" onClick={() => onStudy(work)}>
                <PanelRight aria-hidden /> Estudar os textos
              </Button>
              <span className="text-sm text-muted">
                {work.beliefs.length === 1 ? 'Crença ' : 'Crenças '}
                {work.beliefs.map((n, i) => (
                  <span key={n}>
                    {i > 0 && ', '}
                    <Link className="underline" to={`/teologia/crencas#crenca-${n}`}>{n}</Link>
                  </span>
                ))}
              </span>
            </Section>
          </li>
        ))}
      </ul>
      {to && <Link className="text-sm text-primary underline" to={to.href}>{to.label}</Link>}
    </section>
  );
}

async function load() {
  await loadGroups(['bible']);
  return window.BIBLE_PT as BibleBook[];
}

function WorksView({ books }: { books: BibleBook[] }) {
  const study = useStudyHost(books);
  const all = listed();
  const guides = all.filter((w) => w.kind === 'study' && /^lib-en-.+-sg$/.test(w.id));
  const bookWorks = all.filter((w) => w.kind === 'study' && !w.id.startsWith('lib-en-'));
  const dissertations = all.filter((w) => w.kind === 'dissertation');
  const portuguese = all.filter((w) => w.kind === 'prophecy');
  const series = all.filter((w) => /^lib-en-jtl\d+$/.test(w.id));
  // «Estudar os textos»: the key texts of the beliefs the work serves, to study in the side panel while reading it
  const onStudy = (work: Listed) => {
    const passages = BELIEFS.filter((b) => work.beliefs.includes(b.n)).flatMap((b) => beliefPassages(books, b).map((r) => r.passage));
    if (!passages.length) return;
    const titles = BELIEFS.filter((b) => work.beliefs.includes(b.n)).map((b) => `${b.n}. ${b.title}`).join('; ');
    study.open(passages[0], { kind: 'Obra de teologia', title: <><span lang={work.en ? 'en' : undefined}>{work.title}</span>: textos das crenças {titles}.</>, passages });
  };
  return (
    <div className="grid gap-10">
      <section aria-labelledby="library" className="grid gap-8">
        <div>
          <h2 id="library" className="font-serif text-xl font-semibold">
            Obras na biblioteca
          </h2>
          <p className="text-sm text-muted">Abrem no leitor da biblioteca, onde pode procurar os versículos citados. «Estudar os textos» abre no painel de estudo os textos-chave das crenças a que a obra se liga. Cada obra indica essas crenças.</p>
        </div>
        <Notice>
          «My Journey to Life» é uma série de {series.length} lições, uma por crença (lições 1 a 28 e uma introdução), em inglês. Abra-a pela página <Link className="underline" to="/teologia/crencas">As 28 crenças</Link>, em «Na biblioteca» de cada crença.
        </Notice>
        <WorkList title="Livros adventistas de teologia" blurb="Estudos e comentários de autores adventistas, em inglês." works={bookWorks} onStudy={onStudy} />
        <WorkList title="Guias de estudo de Ellen G. White" blurb="Perguntas de estudo sobre obras do Espírito de Profecia, em inglês." works={guides} onStudy={onStudy} />
        <WorkList title="Em português" blurb="Escritos de Ellen G. White já traduzidos." works={portuguese} to={{ label: 'Ver toda a coleção Ellen G. White', href: '/biblioteca?collection=prophecy' }} onStudy={onStudy} />
        <WorkList title="Dissertações e teses" blurb="Trabalhos académicos de seminários adventistas, em inglês: santuário, sábado, Daniel, Apocalipse, soteriologia, Ellen G. White." works={dissertations} to={{ label: 'Ver todas as dissertações', href: '/biblioteca?collection=dissertation' }} onStudy={onStudy} />
      </section>
      {study.sheet}
    </div>
  );
}

/** Adventist works of theology that are in this app's library (they open in the reader; their texts open in the study panel). */
export function TheologyWorksPage() {
  const state = useAsync(load);
  useEffect(() => {
    document.title = 'Obras de teologia · Estudo bíblico';
  }, []);
  return (
    <Page>
      <PageHeader title="Obras de teologia" description="Livros, guias de estudo e dissertações de teologia adventista que já estão na biblioteca, ligados às crenças." />
      {state.status === 'loading' && <Loading>A carregar a Bíblia…</Loading>}
      {state.status === 'error' && <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>}
      {state.status === 'ready' && <WorksView books={state.data} />}
    </Page>
  );
}
