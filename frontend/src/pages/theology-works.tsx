import { BookOpen, Newspaper, PanelRight } from 'lucide-react';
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

const COLLECTION: Record<LibraryKind, string> = { study: 'study', dissertation: 'dissertation', prophecy: 'prophecy', literature: 'literature' };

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
      {to && <Link className="inline-flex min-h-6 items-center text-sm text-primary underline" to={to.href}>{to.label}</Link>}
    </section>
  );
}

/** Journals of the magazines collection that carry theology: scholarly journals and the church's own periodicals. */
const JOURNALS: { magazine: string; title: string; blurb: string; lang: string }[] = [
  { magazine: 'Andrews University Seminary Studies', title: 'Andrews University Seminary Studies (AUSS)', blurb: 'Revista académica do Seminário Teológico da Universidade Andrews: exegese, teologia sistemática, história e arqueologia bíblica.', lang: 'en' },
  { magazine: 'JATS', title: 'Journal of the Adventist Theological Society (JATS)', blurb: 'Artigos de teologia adventista sobre as crenças fundamentais, o santuário, o sábado e a Bíblia.', lang: 'en' },
  { magazine: 'JAAS', title: 'Journal of Asia Adventist Seminary Studies (JAAS)', blurb: 'Revista académica do AIIAS (Filipinas): estudos bíblicos, teologia e missão.', lang: 'en' },
  { magazine: 'Perspective Digest', title: 'Perspective Digest', blurb: 'Teologia adventista em linguagem acessível, por temas.', lang: 'en' },
  { magazine: 'Ministry', title: 'Ministry', blurb: 'Revista para pastores: pregação, estudo da Bíblia e doutrina.', lang: 'en' },
  { magazine: 'Kerygma', title: 'Kerygma', blurb: 'Revista de teologia do Unasp (Brasil), em português.', lang: 'pt' },
  { magazine: 'DavarLogos', title: 'DavarLogos', blurb: 'Revista de teologia da Universidad Adventista del Plata, em espanhol.', lang: 'es' },
];

interface Issue {
  id: string;
  title: string;
  magazine: string;
  articles?: number;
}

async function loadIssues(): Promise<Issue[]> {
  const response = await fetch('/data/study-books/magazines.json');
  if (!response.ok) throw new Error('magazines.json ' + response.status);
  const data = (await response.json()) as { issues?: Issue[] };
  return Array.isArray(data.issues) ? data.issues : [];
}

/** The theology journals of the library, with how many issues and articles are there and a way into each. */
function Journals() {
  const state = useAsync(loadIssues);
  if (state.status !== 'ready') return null; // the section only shows when the collection is there
  const rows = JOURNALS.map((j) => {
    const issues = state.data.filter((i) => i.magazine === j.magazine);
    return { ...j, issues, articles: issues.reduce((n, i) => n + (i.articles ?? 0), 0) };
  }).filter((r) => r.issues.length);
  if (!rows.length) return null;
  return (
    <section aria-label="Revistas de teologia" className="grid gap-3">
      <div>
        <h2 className="font-serif text-xl font-semibold">Revistas e periódicos de teologia</h2>
        <p className="text-sm text-muted">
          Artigos académicos e pastorais, também na biblioteca. Não estão ligados a uma crença em particular: abra um número e procure os versículos citados, ou
          comece por <Link className="underline" to="/teologia/crencas">uma crença</Link> e use os textos dela para encontrar os artigos que os citam.
        </p>
      </div>
      <ul className="grid gap-2">
        {rows.map((r) => (
          <li key={r.magazine}>
            <Section className="flex flex-wrap items-start justify-between gap-2 p-3">
              <div className="min-w-0">
                <Link className="inline-flex min-w-0 items-start gap-2 text-primary underline-offset-2 hover:underline" to={bookHref('magazine', r.issues[r.issues.length - 1].id, 1)}>
                  <Newspaper className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span lang={r.lang}>{r.title}</span>
                </Link>
                <p className="text-sm text-muted">{r.blurb}</p>
              </div>
              <span className="text-sm whitespace-nowrap text-muted">
                {r.issues.length} números · {r.articles.toLocaleString('pt-PT')} artigos{r.lang === 'en' ? ' · inglês' : r.lang === 'es' ? ' · espanhol' : ' · português'}
              </span>
            </Section>
          </li>
        ))}
      </ul>
      <Link className="inline-flex min-h-6 items-center text-sm text-primary underline" to="/biblioteca?collection=magazine">Ver todas as revistas da biblioteca</Link>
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
  const classics = all.filter((w) => w.kind === 'literature');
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
        <div className="grid justify-items-start gap-1">
          <Button asChild size="sm" variant="secondary">
            <Link to="/teologia/biblioteca?tipo=meus">
              <BookOpen aria-hidden /> Ver artigos e PDFs próprios
            </Link>
          </Button>
          <p className="text-sm text-muted">Inclui os artigos da Academia.edu importados da pasta Transferências; pode filtrá-los por tema, título, autor e língua.</p>
        </div>
        <Notice>
          «My Journey to Life» é uma série de {series.length} lições, uma por crença (lições 1 a 28 e uma introdução), em inglês. Abra-a pela página <Link className="inline-flex min-h-6 items-center underline" to="/teologia/crencas">As 28 crenças</Link>, em «Na biblioteca» de cada crença.
        </Notice>
        <WorkList title="Livros adventistas de teologia" blurb="Estudos e comentários de autores adventistas, em inglês." works={bookWorks} onStudy={onStudy} />
        <WorkList title="Guias de estudo de Ellen G. White" blurb="Perguntas de estudo sobre obras do Espírito de Profecia, em inglês." works={guides} onStudy={onStudy} />
        <WorkList title="Clássicos adventistas (domínio público)" blurb="Uriah Smith, J. N. Andrews, E. J. Waggoner, James White e outros pioneiros, do Project Gutenberg, em inglês." works={classics} to={{ label: 'Ver toda a literatura cristã', href: '/biblioteca?collection=literature' }} onStudy={onStudy} />
        <WorkList title="Em português" blurb="Escritos de Ellen G. White já traduzidos." works={portuguese} to={{ label: 'Ver toda a coleção Ellen G. White', href: '/biblioteca?collection=prophecy' }} onStudy={onStudy} />
        <WorkList title="Dissertações e teses" blurb="Trabalhos académicos de seminários adventistas, em inglês: santuário, sábado, Daniel, Apocalipse, soteriologia, Ellen G. White." works={dissertations} to={{ label: 'Ver todas as dissertações', href: '/biblioteca?collection=dissertation' }} onStudy={onStudy} />
      </section>
      <Journals />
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
      <PageHeader title="Obras de teologia" description="Livros, guias de estudo, dissertações e revistas de teologia adventista que já estão na biblioteca, ligados às crenças." />
      {state.status === 'loading' && <Loading>A carregar a Bíblia…</Loading>}
      {state.status === 'error' && <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>}
      {state.status === 'ready' && <WorksView books={state.data} />}
    </Page>
  );
}
