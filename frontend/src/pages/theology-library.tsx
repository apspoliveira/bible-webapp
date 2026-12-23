import { BookOpen, PanelRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Loading, Notice, Page, PageHeader, Section } from '@/components/page';
import { PracticeButton } from '@/components/study/practice';
import { useStudyHost } from '@/components/study/study-host';
import { Journals } from '@/components/theology/journals';
import { Button } from '@/components/ui/button';
import { Field, Segmented, Select, SearchInput } from '@/components/ui/field';
import { BELIEFS } from '@/data/crencas';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import type { Passage } from '@/lib/passage';
import { bookHref } from '@/lib/study-library';
import { beliefPassages } from '@/lib/theology';
import { useAsync } from '@/lib/use-async';
import { cn } from '@/lib/utils';

interface Topic {
  id: string;
  label: string;
  count: number;
}
interface Sub {
  id: string;
  label: string;
  topic: string;
  count: number;
}
interface Item {
  c: string; // collection of the reader
  i: string;
  t: string;
  a: string;
  l: string;
  k: string; // main topic
  ks: string[]; // every topic it belongs to
  s: string[]; // sub-topics
  v: string[]; // its most cited verses, «book.chapter.verse» (book from 0)
  o: string; // origin
}
interface Index {
  topics: Topic[];
  subtopics: Sub[];
  items: Item[];
}

/** One line under each topic, and where the app already has a page of its own for it. */
const ABOUT: Record<string, { note: string; to?: { label: string; href: string } }> = {
  biblia: { note: 'Inspiração, interpretação, comentários e estudos de livros da Bíblia.' },
  deus: { note: 'Deus, Cristo, o Espírito Santo, a criação e o grande conflito.', to: { label: 'Crenças 1 a 8', href: '/teologia/crencas' } },
  salvacao: { note: 'Graça, fé, justificação, conversão e o evangelho.', to: { label: 'Crenças 9 a 11', href: '/teologia/crencas' } },
  sabado: { note: 'O sábado, o quarto mandamento e a lei de Deus.', to: { label: 'Crença 20', href: '/teologia/crencas' } },
  santuario: { note: 'O santuário, o sacerdócio de Cristo e o juízo desde 1844.', to: { label: 'Crença 24', href: '/teologia/crencas' } },
  profecia: { note: 'Daniel, o Apocalipse e a interpretação das profecias.', to: { label: 'Os três anjos', href: '/teologia/escatologia?ver=tres-anjos' } },
  escatologia: { note: 'Segunda vinda, ressurreição, estado dos mortos, milénio e nova terra.', to: { label: 'Escatologia', href: '/teologia/escatologia' } },
  igreja: { note: 'A igreja, o remanescente, a missão e o ministério.', to: { label: 'Crenças 12 a 17', href: '/teologia/crencas' } },
  historia: { note: 'Miller, os pioneiros e a história do movimento adventista.' },
  vida: { note: 'Vida cristã, família, educação, saúde e mordomia.' },
  conselhos: { note: 'Testemunhos, cartas e manuscritos de Ellen G. White.' },
  devocional: { note: 'Clássicos cristãos e devoção.' },
  estudos: { note: 'Dissertações e estudos sobre exegese, teologia e missão.' },
};

/** The works the 28 beliefs point to, with the numbers of the beliefs each one serves. */
const BELIEF_WORKS = new Map<string, number[]>();
for (const belief of BELIEFS) for (const work of belief.library) BELIEF_WORKS.set(work.id, [...(BELIEF_WORKS.get(work.id) ?? []), belief.n]);

const KINDS: { id: string; label: string; match: (i: Item) => boolean }[] = [
  { id: 'egw', label: 'Ellen G. White', match: (i) => i.c === 'prophecy' },
  { id: 'dissertation', label: 'Dissertações e teses', match: (i) => i.c === 'dissertation' },
  { id: 'adventista', label: 'Pioneiros adventistas', match: (i) => i.c === 'literature' && i.o === 'adventista' },
  { id: 'classico', label: 'Clássicos cristãos', match: (i) => i.c === 'literature' && i.o === 'clássico' },
  { id: 'meus', label: 'Os meus livros e artigos (PDF próprios)', match: (i) => i.o === 'meu' },
  { id: 'study', label: 'Livros e guias de estudo', match: (i) => i.c === 'study' },
];
/** A filter only: these works also belong to one of the groups above. */
const LINKED = { id: 'crencas', label: 'Ligadas às 28 crenças', match: (i: Item) => BELIEF_WORKS.has(i.i) };
const PAGE = 20;
const LIST_VERSES = 20;

function passageOf(key: string): Passage {
  const [book, chapter, verse] = key.split('.').map(Number);
  return { bookIdx: book, chapter, verseStart: verse, chapterEnd: chapter, verseEnd: verse };
}

/** The verses most cited by a list of works, one passage each. */
function topVerses(items: Item[], limit: number): Passage[] {
  const count = new Map<string, number>();
  for (const item of items) for (const key of item.v) count.set(key, (count.get(key) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([key]) => passageOf(key));
}

async function load(): Promise<{ index: Index; books: BibleBook[] }> {
  const [response] = await Promise.all([fetch('/data/study-books/theology-index.json'), loadGroups(['bible'])]);
  if (!response.ok) throw new Error('theology-index.json ' + response.status);
  return { index: (await response.json()) as Index, books: window.BIBLE_PT as BibleBook[] };
}

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function Browser({ data, books }: { data: Index; books: BibleBook[] }) {
  const study = useStudyHost(books);
  const [params, setParams] = useSearchParams();
  const topic = params.get('tema') ?? '';
  const kind = params.get('tipo') ?? '';
  const sub = params.get('sub') ?? '';
  const lang = params.get('lingua') ?? '';
  const [query, setQuery] = useState(params.get('q') ?? '');
  const [shown, setShown] = useState(PAGE);
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
    setShown(PAGE);
  };
  const setMany = (values: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next, { replace: true });
    setShown(PAGE);
  };
  const subs = data.subtopics.filter((x) => x.topic === topic);
  const rows = useMemo(() => {
    const q = norm(query.trim());
    const wanted = [...KINDS, LINKED].find((k) => k.id === kind);
    return data.items.filter((i) => (!topic || i.ks.includes(topic)) && (!sub || i.s.includes(sub)) && (!wanted || wanted.match(i)) && (!lang || i.l === lang) && (!q || norm(i.t + ' ' + i.a).includes(q)));
  }, [data, topic, sub, kind, lang, query]);
  // «Estudar os textos»: the key texts of the beliefs the work serves, to study in the side panel
  const studyWork = (item: Item) => {
    const linked = BELIEFS.filter((b) => BELIEF_WORKS.get(item.i)?.includes(b.n));
    const passages = linked.flatMap((b) => beliefPassages(books, b).map((r) => r.passage));
    if (!passages.length) return;
    study.open(passages[0], { kind: 'Obra de teologia', title: <><span lang={item.l === 'eng' ? 'en' : 'pt'}>{item.t}</span>: textos das crenças {linked.map((b) => `${b.n}. ${b.title}`).join('; ')}.</>, passages });
  };
  const about = topic ? ABOUT[topic] : undefined;
  const byKind = KINDS.map((k) => ({ ...k, items: rows.filter(k.match) })).filter((k) => k.items.length);
  // the first `shown` rows in the order of the groups
  let left = shown;
  return (
    <div className="grid gap-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Procurar por título ou autor" htmlFor="tl-q">
          <SearchInput id="tl-q" value={query} onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }} placeholder="Ex.: sábado, Daniel, Andrews" />
        </Field>
        <Field label="Tema" htmlFor="tl-topic">
          <Select id="tl-topic" value={topic} onChange={(e) => setMany({ tema: e.target.value, sub: '' })}>
            <option value="">Todos os temas ({data.items.length})</option>
            {data.topics.map((t) => <option key={t.id} value={t.id}>{t.label} ({t.count})</option>)}
          </Select>
        </Field>
        <Field label="Tipo" htmlFor="tl-kind">
          <Select id="tl-kind" value={kind} onChange={(e) => set('tipo', e.target.value)}>
            <option value="">Todos os tipos</option>
            {[...KINDS, LINKED].map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
          </Select>
        </Field>
        <Field label="Língua" htmlFor="tl-lang">
          <Select id="tl-lang" value={lang} onChange={(e) => set('lingua', e.target.value)}>
            <option value="">Todas</option>
            <option value="por">Português</option>
            <option value="eng">Inglês</option>
          </Select>
        </Field>
      </div>
      {about && (
        <p className="text-sm text-muted">
          {about.note}
          {about.to && <> Este tema tem página própria: <Link className="inline-flex min-h-6 items-center text-primary underline" to={about.to.href}>{about.to.label}</Link>.</>}
        </p>
      )}
      {topic && subs.length > 0 && (
        <nav aria-label="Subtemas" className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={!sub} onClick={() => set('sub', '')} className={cn('min-h-8 rounded-full border px-3 text-sm', !sub ? 'border-primary bg-primary-soft' : 'border-border hover:bg-surface')}>
            Todos os subtemas
          </button>
          {subs.map((x) => (
            <button key={x.id} type="button" aria-pressed={sub === x.id} onClick={() => set('sub', x.id)} className={cn('min-h-8 rounded-full border px-3 text-sm', sub === x.id ? 'border-primary bg-primary-soft' : 'border-border hover:bg-surface')}>
              {x.label} <span className="text-muted">· {x.count}</span>
            </button>
          ))}
        </nav>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <p role="status" className="text-sm text-muted">{rows.length} {rows.length === 1 ? 'obra' : 'obras'}</p>
        <PracticeButton passages={() => topVerses(rows, LIST_VERSES)} label="Praticar os versículos mais citados nesta lista" />
      </div>
      {byKind.map((group) => {
        const list = group.items.slice(0, Math.max(0, left));
        left -= list.length;
        if (!list.length) return null;
        return (
          <section key={group.id} aria-label={group.label} className="grid gap-2">
            <h2 className="font-serif text-lg font-semibold">{group.label} <span className="text-sm font-normal text-muted">({group.items.length})</span></h2>
            <ul className="grid gap-2">
              {list.map((i) => (
                <li key={i.i}>
                  <Section className="flex flex-wrap items-start justify-between gap-2 p-3">
                    <Link className="inline-flex min-w-0 items-start gap-2 text-primary underline-offset-2 hover:underline" to={bookHref(i.c, i.i, 1)}>
                      <BookOpen className="mt-0.5 size-4 shrink-0" aria-hidden />
                      <span lang={i.l === 'eng' ? 'en' : 'pt'}>{i.t}</span>
                    </Link>
                    {i.v.length > 0 && <PracticeButton passages={i.v.map(passageOf)} label="Praticar" origin={{ collection: i.c, id: i.i }} />}
                    {BELIEF_WORKS.has(i.i) && (
                      <span className="flex w-full flex-wrap items-center gap-2 text-sm text-muted">
                        <span>
                          {BELIEF_WORKS.get(i.i)!.length === 1 ? 'Crença ' : 'Crenças '}
                          {BELIEF_WORKS.get(i.i)!.map((n, at) => (
                            <span key={n}>
                              {at > 0 && ', '}
                              <Link className="underline" to={`/teologia/crencas#crenca-${n}`}>{n}</Link>
                            </span>
                          ))}
                        </span>
                        <Button size="sm" variant="ghost" onClick={() => studyWork(i)}>
                          <PanelRight aria-hidden /> Estudar os textos
                        </Button>
                      </span>
                    )}
                    <span className="w-full text-sm text-muted">
                      {i.a && i.c !== 'prophecy' ? `${i.a} · ` : ''}
                      {i.l === 'por' ? 'português' : 'inglês'}
                      {!topic && ` · ${data.topics.find((t) => t.id === i.k)?.label ?? ''}`}
                      {i.s.length > 0 && ` · ${i.s.map((id) => data.subtopics.find((x) => x.id === id)?.label).filter(Boolean).join(', ')}`}
                    </span>
                  </Section>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {rows.length > shown && <Button variant="secondary" onClick={() => setShown((n) => n + PAGE)}>Mostrar mais ({rows.length - shown} em falta)</Button>}
      {rows.length === 0 && <Notice>Nenhuma obra com estes filtros.</Notice>}
      <p className="text-sm text-muted">
        As lições da Escola Sabatina estão em <Link className="inline-flex min-h-6 items-center underline" to="/biblioteca?collection=sabbath">Biblioteca</Link>.
      </p>
      {study.sheet}
    </div>
  );
}

/** Every theological work of the library, sorted by topic (built by scripts/build_theology_index.py). */
export function TheologyLibraryPage() {
  const state = useAsync(load);
  const [params, setParams] = useSearchParams();
  const journals = params.get('ver') === 'revistas';
  useEffect(() => {
    document.title = 'Biblioteca teológica · Estudo bíblico';
  }, []);
  return (
    <Page>
      <PageHeader title="Biblioteca teológica" description="Livros, dissertações e revistas de teologia, por tema e ligados às crenças. Em cada obra e em cada lista pode praticar os versículos mais citados, sem ler." />
      <Segmented label="O que ver" value={journals ? 'revistas' : 'obras'} onChange={(v) => setParams(v === 'revistas' ? { ver: v } : {}, { replace: true })} options={[{ value: 'obras', label: 'Obras' }, { value: 'revistas', label: 'Revistas' }]} />
      {journals && <div className="mt-4"><Journals /></div>}
      {!journals && state.status === 'loading' && <Loading>A carregar o índice…</Loading>}
      {!journals && state.status === 'error' && <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>}
      {!journals && state.status === 'ready' && <div className="mt-4"><Browser data={state.data.index} books={state.data.books} /></div>}
    </Page>
  );
}
