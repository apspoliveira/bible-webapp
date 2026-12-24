import { BookOpen, PanelRight } from 'lucide-react';
import { Link } from 'react-router';
import { Notice, Section } from '@/components/page';
import { PracticeButton } from '@/components/study/practice';
import { useStudyHost } from '@/components/study/study-host';
import { Button } from '@/components/ui/button';
import type { EschatologyTopic, Reading, Source } from '@/data/escatologia';
import type { BibleBook } from '@/lib/legacy';
import { bookHref } from '@/lib/study-library';
import { beliefPassages } from '@/lib/theology';

function TopicCard({ topic, books, onStudy }: { topic: EschatologyTopic; books: BibleBook[]; onStudy: (t: EschatologyTopic) => void }) {
  const found = beliefPassages(books, { n: 0, title: topic.title, group: '', summary: '', texts: topic.texts, library: [] });
  return (
    <Section className="grid gap-3 p-4">
      <h2 id={topic.id} className="font-serif text-xl font-semibold scroll-mt-20">{topic.title}</h2>
      {topic.body.map((p) => <p key={p} className="text-sm leading-relaxed">{p}</p>)}
      {found.length < topic.texts.length && <p className="text-sm text-muted">Textos: {topic.texts.join(' · ')}</p>}
      {found.length > 0 && (
        <div className="flex flex-wrap items-start gap-2">
          {/* one button for each text: a whole topic is too much to type at once */}
          {found.map((r) => (
            <PracticeButton key={r.text} passages={[r.passage]} label={r.text} short />
          ))}
          <Button size="sm" variant="secondary" onClick={() => onStudy(topic)}>
            <PanelRight aria-hidden /> Estudar os textos
          </Button>
        </div>
      )}
      {topic.works.length > 0 && (
        <ul className="grid gap-1" aria-label="Na biblioteca">
          {topic.works.map((w) => (
            <li key={w.id}>
              <Link className="inline-flex min-h-6 items-start gap-2 text-sm text-primary underline-offset-2 hover:underline" to={bookHref(w.kind, w.id, 1)}>
                <BookOpen className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span lang={w.en ? 'en' : undefined}>{w.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

export interface TopicsData { intro: string; topics: EschatologyTopic[]; views: Reading[]; sources: Source[]; kind: string; viewsTitle: string; beliefs: string }

export function TopicsView({ books, data }: { books: BibleBook[]; data: TopicsData }) {
  const { intro: ESCHATOLOGY_INTRO, topics: TOPICS, views: OTHER_VIEWS, sources: SOURCES } = data;
  const study = useStudyHost(books);
  const onStudy = (t: EschatologyTopic) => {
    const passages = beliefPassages(books, { n: 0, title: t.title, group: '', summary: '', texts: t.texts, library: [] }).map((r) => r.passage);
    if (passages.length) study.open(passages[0], { kind: data.kind, title: t.title, passages });
  };
  return (
    <div className="grid gap-6">
      <Notice>{ESCHATOLOGY_INTRO}</Notice>
      <nav aria-label="Temas" className="flex flex-wrap gap-2">
        {TOPICS.map((t) => (
          <a key={t.id} className="min-h-6 rounded-md border border-border px-2 py-1 text-sm text-primary hover:bg-primary-soft" href={`#${t.id}`}>{t.title}</a>
        ))}
      </nav>
      {TOPICS.map((t) => <TopicCard key={t.id} topic={t} books={books} onStudy={onStudy} />)}
      <section aria-label="Outras leituras" className="grid gap-2">
        <h2 className="font-serif text-xl font-semibold">{data.viewsTitle}</h2>
        {OTHER_VIEWS.map((v) => (
          <Section key={v.title} className="p-3">
            <h3 className="font-semibold">{v.title}</h3>
            <p className="text-sm text-muted">{v.note}</p>
          </Section>
        ))}
      </section>
      <section aria-label="Mais artigos" className="grid gap-1 text-sm">
        <h2 className="font-serif text-xl font-semibold">Mais artigos e teses</h2>
        <p className="text-muted">
          Procure nas revistas (AUSS, JATS, Perspective Digest, Ministry) pelos versículos de cada tema, ou veja as dissertações.
        </p>
        <Link className="inline-flex min-h-6 items-center text-primary underline" to="/biblioteca?collection=dissertation">Todas as dissertações</Link>
        <Link className="inline-flex min-h-6 items-center text-primary underline" to="/teologia/biblioteca">Obras e revistas de teologia</Link>
        <Link className="inline-flex min-h-6 items-center text-primary underline" to="/teologia/crencas">{data.beliefs}</Link>
      </section>
      <section aria-label="Fontes" className="grid gap-1 text-sm">
        <h2 className="font-serif text-xl font-semibold">Fontes</h2>
        <ul className="grid gap-1">
          {SOURCES.map((s) => (
            <li key={s.href}>
              <a className="inline-flex min-h-6 items-center text-primary underline" href={s.href} target="_blank" rel="noreferrer">{s.label}</a> <span className="text-muted">— {s.note}</span>
            </li>
          ))}
        </ul>
      </section>
      {study.sheet}
    </div>
  );
}

