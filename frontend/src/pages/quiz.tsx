import { Check, History, PanelRight, RotateCcw, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Loading, Notice, Page, PageHeader, Section } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { PracticeButton } from '@/components/study/practice';
import { VerseLinks } from '@/components/verse-links';
import { useStudyHost } from '@/components/study/study-host';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { QUESTIONS, QUESTIONS_COURSE, QUESTIONS_HARD, booksWithCounts, englishIndex, loadEnglishQuestions, missedQuestions, optionsOf, pick, readResults, recordAnswer, saveResult, type Level, type Question, type Result } from '@/lib/quiz';
import { useAsync } from '@/lib/use-async';
import { cn } from '@/lib/utils';
import { Picker } from './quiz/picker';

async function load() {
  await loadGroups(['bible']);
  return window.BIBLE_PT as BibleBook[];
}


const MIXED = 'Todos os livros';
/** ?livro=erradas: the round made of the questions answered wrong before. */
const REVIEW = 'erradas';

const LEVEL_PARAM: Record<Level, string> = { normal: 'normal', hard: 'dificil', english: 'ingles', course: 'disciplina' };
const levelOf = (param: string | null): Level => (Object.keys(LEVEL_PARAM) as Level[]).find((l) => LEVEL_PARAM[l] === param) ?? 'normal';

/** The level and the book are in the address (?nivel=dificil&livro=Romanos), so a round can be shared and survives a reload. */
export function QuizPage() {
  const state = useAsync(load);
  const [params, setParams] = useSearchParams();
  const level = levelOf(params.get('nivel'));
  const wanted = params.get('livro');
  const [results, setResults] = useState<Record<string, Result>>(readResults);
  const [pool, setPool] = useState<{ key: string; questions: Question[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const local = level === 'hard' ? QUESTIONS_HARD : level === 'course' ? QUESTIONS_COURSE : QUESTIONS;
  const totals: Record<Level, number> = { normal: QUESTIONS.length, hard: QUESTIONS_HARD.length, course: QUESTIONS_COURSE.length, english: englishIndex.reduce((n, b) => n + b.count, 0) };
  const books = level === 'english' ? englishIndex : booksWithCounts(local);
  const slot = (name: string) => (level === 'english' ? `${name} (inglês)` : level === 'course' ? `${name} (disciplina)` : level === 'hard' ? `${name} (difícil)` : name);
  // undefined: choosing; null: ten mixed questions; a name: that book (a name that does not exist is ignored)
  const book: string | null | undefined = wanted === null ? undefined : wanted === 'todos' ? null : books.some((b) => b.name === wanted) ? wanted : undefined;
  const key = `${level}:${book}`;

  const go = (next: { livro?: string }, replace = false) => setParams({ ...(level === 'normal' ? {} : { nivel: LEVEL_PARAM[level] }), ...next }, { replace });
  const start = (chosen: string | null) => go({ livro: chosen ?? 'todos' });

  // the round's questions: the English bank is split by book, so only what the round needs is loaded
  useEffect(() => {
    if (book === undefined || pool?.key === key) return;
    if (level !== 'english') {
      setPool({ key, questions: local });
      return;
    }
    let alive = true;
    setLoading(true);
    setFailed(false);
    loadEnglishQuestions(book)
      .then((questions) => alive && setPool({ key, questions }))
      .catch(() => alive && setFailed(true))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [attempt, book, key, level, local, pool?.key]);

  return (
    <Page>
      <PageHeader
        title="Quiz bíblico"
        description="Responda a perguntas de escolha múltipla sobre cada livro do Antigo e do Novo Testamento. Depois de cada resposta vê o versículo que a confirma."
      />
      {state.status === 'loading' && <Loading>A carregar os dados bíblicos…</Loading>}
      {state.status === 'error' && <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>}
      {state.status === 'ready' && wanted === REVIEW && <Review books={state.data} onExit={() => go({})} />}
      {state.status === 'ready' && wanted !== REVIEW &&
        (book === undefined || pool?.key !== key ? (
          <div className="grid gap-4">
            <MissedCard onStart={() => go({ livro: REVIEW })} />
            <Picker level={level} onLevel={(l) => setParams(l === 'normal' ? {} : { nivel: LEVEL_PARAM[l] }, { replace: true })} totals={totals} books={books} results={results} slot={slot} onPick={start}>
              {level === 'normal' && (
                <Notice>
                  Inclui as perguntas do Quiz Bíblico (Almeida ARC-1911, licença GPL-3.0), com notas do que aprender.
                </Notice>
              )}
              {level === 'english' && (
                <Notice>
                  Fontes (inglês): MushroomGecko/BIBLE (CC BY 4.0; perguntas de biblicalelearning.org, algumas geradas por IA e assinaladas),{' '}
                  Bible Academy (CC BY 4.0), Kingdom Bible Quiz (gratuito online; não consegui ler os termos de uso), Good Bible Trivia (uso livre
                  em igrejas, aulas e casa), e teyo-bible-quest (MIT segundo o README). Os versículos aparecem em português; nenhuma é de origem adventista.
                </Notice>
              )}
              {loading && <Loading>A carregar as perguntas…</Loading>}
              {failed && <Notice tone="error" onRetry={() => setAttempt((n) => n + 1)}>Não foi possível carregar as perguntas.</Notice>}
            </Picker>
          </div>
        ) : (
          <Round
            key={slot(book ?? MIXED)}
            books={state.data}
            book={book}
            pool={pool.questions}
            english={level === 'english' || level === 'course'}
            onDone={(score, total) => setResults(saveResult(slot(book ?? MIXED), score, total))}
            onExit={() => go({})}
          />
        ))}
    </Page>
  );
}

function MissedCard({ onStart }: { onStart: () => void }) {
  const [{ saved, due }] = useState(() => missedQuestions());
  if (!saved) return null;
  return (
    <Section className="flex flex-wrap items-center justify-between gap-3 p-4">
      <div>
        <h2 className="font-serif text-lg font-semibold">As que errei</h2>
        <p className="text-sm text-muted">
          {due ? `${due} para rever hoje` : 'Nenhuma é para hoje; pode revê-las já'}
          {saved > due && ` · ${saved} guardadas`}
        </p>
      </div>
      <Button variant={due ? 'primary' : 'secondary'} onClick={onStart}>
        <History aria-hidden /> Rever as que errei
      </Button>
    </Section>
  );
}

function Review({ books, onExit }: { books: BibleBook[]; onExit: () => void }) {
  // taken once: answering changes what is saved, not the round in progress
  const [{ questions }] = useState(() => missedQuestions());
  if (!questions.length) return <Notice>Não há perguntas erradas guardadas. <Button size="sm" onClick={onExit}>Escolher um livro</Button></Notice>;
  return <Round books={books} book={null} title="As que errei" pool={questions} english={false} onDone={() => {}} onExit={onExit} />;
}

function Round({ books, book, title, pool, english, onDone, onExit }: { books: BibleBook[]; book: string | null; title?: string; pool: Question[]; english: boolean; onDone: (score: number, total: number) => void; onExit: () => void }) {
  const [attempt, setAttempt] = useState(0);
  // a new attempt reshuffles questions and answers
  const questions = useMemo(() => (attempt >= 0 ? pick(book, Math.random, pool) : []), [book, attempt, pool]);
  const deck = useMemo(() => questions.map((q) => ({ q, ...optionsOf(q) })), [questions]);
  const study = useStudyHost(books);
  const studyQuestion = (q: Question) => {
    const bookIdx = books.findIndex((b) => b.name === q.book);
    if (bookIdx < 0) return;
    const passage = { bookIdx, chapter: q.chapter, verseStart: q.verse, chapterEnd: q.chapter, verseEnd: q.verse };
    study.open(passage, { kind: 'Pergunta do quiz', title: <span lang={english ? 'en' : undefined}>{q.text}</span>, passages: [passage] });
  };
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [missed, setMissed] = useState<Question[]>([]);
  const nextButton = useRef<HTMLButtonElement>(null);
  const finished = index >= deck.length;
  const score = deck.length - missed.length;

  // keyboard users land on «Próxima pergunta» right after answering
  useEffect(() => {
    if (chosen !== null) nextButton.current?.focus();
  }, [chosen]);

  // the result is saved once, when the last question has been answered
  const saved = useRef(false);
  useEffect(() => {
    if (finished && deck.length && !saved.current) {
      saved.current = true;
      onDone(score, deck.length);
    }
  }, [finished, deck.length, score, onDone]);

  const again = () => {
    setAttempt((n) => n + 1);
    setIndex(0);
    setChosen(null);
    setMissed([]);
    saved.current = false;
  };

  if (finished) {
    return (
      <Section className="grid gap-4 p-5" aria-live="polite">
        <h2 className="font-serif text-2xl font-semibold">
          {score} de {deck.length} certas
        </h2>
        <Progress value={(score / deck.length) * 100} label="Resultado" tone={score === deck.length ? 'success' : 'primary'} />
        {missed.length > 0 && (
          <div>
            <h3 className="mb-2 font-medium">Para rever</h3>
            <ul className="grid gap-2">
              {missed.map((q) => (
                <li key={q.id} className="rounded-xl border border-border p-3 text-sm">
                  <p lang={english ? 'en' : undefined} className="font-medium">{q.text}</p>
                  <p className="text-muted">
                    <span lang={english ? 'en' : undefined}>{q.correct}</span> — {q.book} {q.chapter}:{q.verse}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <PracticeButton passages={() => [{ bookIdx: books.findIndex((b) => b.name === q.book), chapter: q.chapter, verseStart: q.verse, chapterEnd: q.chapter, verseEnd: q.verse }]} />
                    <Button size="sm" variant="secondary" onClick={() => studyQuestion(q)}>
                      <PanelRight aria-hidden /> Estudar no painel
                    </Button>
                    <VerseLinks book={books.findIndex((b) => b.name === q.book)} chapter={q.chapter} verse={q.verse} themes={false} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={again}>
            <RotateCcw aria-hidden /> Tentar de novo
          </Button>
          <Button onClick={onExit}>Escolher outro livro</Button>
        </div>
        {study.sheet}
      </Section>
    );
  }

  const { q, options, answer } = deck[index];
  const foreign = english || q.en;
  const bookIdx = books.findIndex((b) => b.name === q.book);
  const verseText = books[bookIdx]?.chapters[q.chapter - 1]?.[q.verse - 1];
  const answered = chosen !== null;
  const right = chosen === answer;

  const choose = (i: number) => {
    if (answered) return;
    setChosen(i);
    if (i !== answer) setMissed((m) => [...m, q]);
    recordAnswer(english ? { ...q, en: true } : q, i === answer);
  };
  const next = () => {
    setIndex((n) => n + 1);
    setChosen(null);
  };

  return (
    <Section className="grid gap-4 p-5">
      <div className="flex items-center justify-between gap-3 text-sm text-muted">
        <span>
          {title ?? book ?? MIXED} · pergunta {index + 1} de {deck.length}
        </span>
<span className="flex gap-1">
          <Button size="sm" variant="secondary" onClick={() => studyQuestion(q)}>
            <PanelRight aria-hidden /> Estudar no painel
          </Button>
                  <Button size="sm" variant="ghost" onClick={onExit}>
          Sair
        </Button>
        </span>
      </div>
      <Progress value={(index / deck.length) * 100} decorative size="sm" />
      <fieldset className="grid gap-3">
        <legend lang={foreign ? 'en' : undefined} className="mb-2 font-serif text-xl font-semibold leading-snug">{q.text}</legend>
        {options.map((option, i) => {
          const isRight = answered && i === answer;
          const isWrong = answered && i === chosen && !right;
          return (
            <button
              key={option}
              type="button"
              aria-pressed={chosen === i}
              disabled={answered}
              onClick={() => choose(i)}
              className={cn(
                'flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl border px-4 py-2 text-left text-base transition-colors focus-visible:outline-2 focus-visible:outline-primary',
                !answered && 'border-border bg-surface hover:bg-surface-2',
                isRight && 'border-success bg-success-soft font-semibold',
                isWrong && 'border-danger bg-danger-soft',
                answered && !isRight && !isWrong && 'border-border bg-surface text-muted',
              )}
            >
              <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full border border-current text-sm">
                {isRight ? <Check className="size-4" /> : isWrong ? <X className="size-4" /> : String.fromCharCode(97 + i)}
              </span>
              <span lang={foreign ? 'en' : undefined}>{option}</span>
              {isRight && <span className="sr-only"> (resposta certa)</span>}
              {isWrong && <span className="sr-only"> (a sua resposta, errada)</span>}
            </button>
          );
        })}
      </fieldset>
      <div aria-live="polite">
        {answered && (
          <div className="grid gap-3 rounded-xl bg-primary-soft p-4">
            <p className="font-semibold">
              {right ? 'Certo!' : <>Errado. A resposta certa é: <span lang={foreign ? 'en' : undefined}>{q.correct}</span></>}
            </p>
            {q.note && <p className="text-sm">{q.note}</p>}
            {verseText && (
              <p className="font-serif leading-relaxed">
                <strong>
                  {q.book} {q.chapter}:{q.verse}
                </strong>{' '}
                {verseText}
              </p>
            )}
            {bookIdx >= 0 && <PracticeButton key={q.id} passages={[{ bookIdx, chapter: q.chapter, verseStart: q.verse, chapterEnd: q.chapter, verseEnd: q.verse }]} short />}
            <div className="flex flex-wrap items-center gap-2">
              <Button ref={nextButton} variant="primary" onClick={next}>
                {index + 1 < deck.length ? 'Próxima pergunta' : 'Ver resultado'}
              </Button>
              <VerseLinks book={bookIdx} chapter={q.chapter} verse={q.verse} themes={false} />
              <Button size="sm" asChild>
                <Link to="/praticar/memorizar">Memorizar versículos</Link>
              </Button>
            </div>
          </div>
        )}
      </div>
      {study.sheet}
    </Section>
  );
}
