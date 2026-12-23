import { BookOpen, GraduationCap, PenLine } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Loading, Notice } from '@/components/page';
import { Button } from '@/components/ui/button';
import type { BibleBook } from '@/lib/legacy';
import type { Passage } from '@/lib/passage';
import { bookHref } from '@/lib/study-library';
import { beliefsForPassage, quizForPassage, worksForBeliefs, writtenForPassage } from '@/lib/theology';
import { useAsync } from '@/lib/use-async';
import { Entry } from './entry';

type Props = { books: BibleBook[]; passage: Passage };

const SHOWN = 6;
const COLLECTION = { study: 'study', dissertation: 'dissertation', prophecy: 'prophecy', literature: 'literature' } as const;

/** Teologia › Crenças: the beliefs of the church that cite this passage, each leading to its page. */
export function BeliefsTab({ passage }: Props) {
  const beliefs = useMemo(() => beliefsForPassage(passage), [passage]);
  if (!beliefs.length) {
    return (
      <Notice>
        Nenhuma das 28 crenças cita este texto. Veja <Link className="underline" to="/teologia/crencas">a lista completa das crenças</Link>.
      </Notice>
    );
  }
  return (
    <div className="grid gap-2">
      <p className="text-sm text-muted">
        {beliefs.length === 1 ? 'Esta passagem é citada por 1 das 28 crenças' : `Esta passagem é citada por ${beliefs.length} das 28 crenças`} da Igreja Adventista.
      </p>
      <ul className="grid gap-2">
        {beliefs.map((b) => (
          <li key={b.n} className="rounded-lg border border-border bg-surface p-3">
            <Link className="font-serif text-base font-semibold text-primary underline-offset-2 hover:underline" to={`/teologia/crencas#crenca-${b.n}`}>
              {b.n}. {b.title}
            </Link>
            <p className="text-sm text-muted">{b.summary}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Teologia › Quiz: the quiz questions about verses of this passage, with the answer folded away. */
export function QuizTab({ books, passage }: Props) {
  const book = books[passage.bookIdx]?.name ?? '';
  const state = useAsync(() => quizForPassage(passage, book));
  const [all, setAll] = useState(false);
  if (state.status === 'loading') return <Loading>A procurar perguntas…</Loading>;
  if (state.status === 'error') return <Notice tone="error" onRetry={state.retry}>Não foi possível carregar as perguntas.</Notice>;
  const list = state.data;
  const shown = all ? list : list.slice(0, SHOWN);
  return (
    <div className="grid gap-2">
      <p className="text-sm text-muted">{list.length ? `${list.length} perguntas sobre este texto. Tente responder antes de abrir a resposta.` : 'Não há perguntas do quiz sobre este texto.'}</p>
      {shown.map((q) => (
        <Entry key={q.id} name={<span lang={/^(en|c)\./.test(q.id) ? 'en' : undefined}>{q.text}</span>} badge={`${q.chapter}:${q.verse}`}>
          <p lang={/^(en|c)\./.test(q.id) ? 'en' : undefined} className="text-sm">
            <span className="font-semibold">Resposta:</span> {q.correct}
          </p>
          {q.note && <p className="text-sm text-muted">{q.note}</p>}
        </Entry>
      ))}
      {list.length > SHOWN && !all && (
        <Button variant="secondary" size="sm" onClick={() => setAll(true)}>
          Mostrar as {list.length} perguntas
        </Button>
      )}
      <Button asChild variant="soft" size="sm">
        <Link to={`/teologia/quiz?livro=${encodeURIComponent(book)}`}>
          <GraduationCap aria-hidden /> Fazer o quiz de {book}
        </Link>
      </Button>
    </div>
  );
}

/** Teologia › Escrever: the written-answer questions about this passage, with the model answer folded away. */
export function WrittenTab({ books, passage }: Props) {
  const book = books[passage.bookIdx]?.name ?? '';
  const state = useAsync(() => writtenForPassage(passage, book));
  if (state.status === 'loading') return <Loading>A procurar perguntas…</Loading>;
  if (state.status === 'error') return <Notice tone="error" onRetry={state.retry}>Não foi possível carregar as perguntas.</Notice>;
  const list = state.data;
  return (
    <div className="grid gap-2">
      <p className="text-sm text-muted">{list.length ? 'Escreva a sua resposta e depois compare com a resposta modelo.' : 'Não há perguntas para responder por escrito sobre este texto.'}</p>
      {list.map((q) => (
        <Entry key={q.id} name={<span lang={q.lang}>{q.text}</span>} badge={q.lastVerse > q.verse ? `${q.chapter}:${q.verse}-${q.lastVerse}` : `${q.chapter}:${q.verse}`}>
          {q.model && (
            <p lang={q.lang} className="text-sm">
              <span className="font-semibold">Resposta modelo:</span> {q.model}
            </p>
          )}
        </Entry>
      ))}
      <Button asChild variant="soft" size="sm">
        <Link to={`/teologia/escrever?livro=${encodeURIComponent(book)}`}>
          <PenLine aria-hidden /> Responder por escrito sobre {book}
        </Link>
      </Button>
    </div>
  );
}

/** Teologia › Obras: the works of the library behind the beliefs that cite this passage. */
export function WorksTab({ passage }: Props) {
  const works = useMemo(() => worksForBeliefs(beliefsForPassage(passage)), [passage]);
  return (
    <div className="grid gap-2">
      {works.length ? (
        <>
          <p className="text-sm text-muted">Obras da biblioteca sobre as crenças que citam este texto.</p>
          <ul className="grid gap-1.5 text-sm">
            {works.map((w) => (
              <li key={w.id}>
                <Link className="inline-flex items-start gap-2 text-primary underline-offset-2 hover:underline" to={bookHref(COLLECTION[w.kind], w.id, 1)}>
                  <BookOpen className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span lang={w.en ? 'en' : undefined}>{w.title}</span>
                </Link>
                <span className="text-muted"> · crença {w.beliefs.join(', ')}</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <Notice>Nenhuma crença cita este texto, por isso não há obras ligadas a ele aqui. Procure nas coleções do separador «Fontes».</Notice>
      )}
      <Link className="text-sm text-primary underline" to="/teologia/biblioteca">
        Todas as obras de teologia
      </Link>
    </div>
  );
}
