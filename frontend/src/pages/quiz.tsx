import { Check, RotateCcw, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Loading, Notice, Page, PageHeader, Section } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { VerseLinks } from '@/components/verse-links';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { QUESTIONS, QUESTIONS_COURSE, QUESTIONS_HARD, booksWithCounts, englishIndex, loadEnglishQuestions, optionsOf, pick, readResults, saveResult, type Level, type Question, type Result } from '@/lib/quiz';
import { useAsync } from '@/lib/use-async';
import { cn } from '@/lib/utils';
import { Picker } from './quiz/picker';

async function load() {
  await loadGroups(['bible']);
  return window.BIBLE_PT as BibleBook[];
}


const MIXED = 'Todos os livros';

export function QuizPage() {
  const state = useAsync(load);
  const [book, setBook] = useState<string | null | undefined>(undefined); // undefined: choosing
  const [results, setResults] = useState<Record<string, Result>>(readResults);
  const [level, setLevel] = useState<Level>('normal');
  const [pool, setPool] = useState<Question[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const local = level === 'hard' ? QUESTIONS_HARD : level === 'course' ? QUESTIONS_COURSE : QUESTIONS;
  const totals: Record<Level, number> = { normal: QUESTIONS.length, hard: QUESTIONS_HARD.length, course: QUESTIONS_COURSE.length, english: englishIndex.reduce((n, b) => n + b.count, 0) };
  const books = level === 'english' ? englishIndex : booksWithCounts(local);
  const slot = (name: string) => (level === 'english' ? `${name} (inglês)` : level === 'course' ? `${name} (disciplina)` : level === 'hard' ? `${name} (difícil)` : name);

  const start = (chosen: string | null) => {
    if (level !== 'english') {
      setPool(local);
      setBook(chosen);
      return;
    }
    // the English bank is split by book: only what the round needs is loaded
    setLoading(true);
    setFailed(false);
    loadEnglishQuestions(chosen)
      .then((questions) => {
        setPool(questions);
        setBook(chosen);
      })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  };

  return (
    <Page>
      <PageHeader
        title="Quiz do Novo Testamento"
        description="Responda a perguntas de escolha múltipla sobre cada livro. Depois de cada resposta vê o versículo que a confirma."
      />
      {state.status === 'loading' && <Loading>A carregar os dados bíblicos…</Loading>}
      {state.status === 'error' && <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>}
      {state.status === 'ready' &&
        (book === undefined ? (
          <div className="grid gap-4">
            <Picker level={level} onLevel={setLevel} totals={totals} books={books} results={results} slot={slot} onPick={start}>
              {level === 'normal' && (
                <Notice>
                  Inclui as perguntas do <a className="underline" href="https://github.com/RomuloCSR/quiz-biblico-arc1911">Quiz Bíblico</a> (Almeida ARC-1911, licença GPL-3.0), com notas do que aprender.
                </Notice>
              )}
              {level === 'english' && (
                <Notice>
                  Fontes (inglês): <a className="underline" href="https://huggingface.co/datasets/MushroomGecko/BIBLE">MushroomGecko/BIBLE</a> (CC BY 4.0; perguntas de biblicalelearning.org, algumas geradas por IA e assinaladas),{' '}
                  <a className="underline" href="https://github.com/cedricwankab-hue/bible-trivia-questions">Bible Academy</a> (CC BY 4.0), <a className="underline" href="https://kingdombiblequiz.com">Kingdom Bible Quiz</a> (gratuito online; não consegui ler os termos de uso), <a className="underline" href="https://goodbibletrivia.org">Good Bible Trivia</a> (uso livre
                  em igrejas, aulas e casa), e <a className="underline" href="https://github.com/stphnvrra/teyo-bible-quest">teyo-bible-quest</a> (MIT segundo o README). Os versículos aparecem em português; nenhuma é de origem adventista.
                </Notice>
              )}
              {loading && <Loading>A carregar as perguntas…</Loading>}
              {failed && <Notice tone="error" onRetry={() => start(null)}>Não foi possível carregar as perguntas.</Notice>}
            </Picker>
          </div>
        ) : (
          <Round
            key={slot(book ?? MIXED)}
            books={state.data}
            book={book}
            pool={pool}
            english={level === 'english' || level === 'course'}
            onDone={(score, total) => setResults(saveResult(slot(book ?? MIXED), score, total))}
            onExit={() => setBook(undefined)}
          />
        ))}
    </Page>
  );
}

function Round({ books, book, pool, english, onDone, onExit }: { books: BibleBook[]; book: string | null; pool: Question[]; english: boolean; onDone: (score: number, total: number) => void; onExit: () => void }) {
  const [attempt, setAttempt] = useState(0);
  // a new attempt reshuffles questions and answers
  const questions = useMemo(() => (attempt >= 0 ? pick(book, Math.random, pool) : []), [book, attempt, pool]);
  const deck = useMemo(() => questions.map((q) => ({ q, ...optionsOf(q) })), [questions]);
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
      </Section>
    );
  }

  const { q, options, answer } = deck[index];
  const bookIdx = books.findIndex((b) => b.name === q.book);
  const verseText = books[bookIdx]?.chapters[q.chapter - 1]?.[q.verse - 1];
  const answered = chosen !== null;
  const right = chosen === answer;

  const choose = (i: number) => {
    if (answered) return;
    setChosen(i);
    if (i !== answer) setMissed((m) => [...m, q]);
  };
  const next = () => {
    setIndex((n) => n + 1);
    setChosen(null);
  };

  return (
    <Section className="grid gap-4 p-5">
      <div className="flex items-center justify-between gap-3 text-sm text-muted">
        <span>
          {book ?? MIXED} · pergunta {index + 1} de {deck.length}
        </span>
        <Button size="sm" variant="ghost" onClick={onExit}>
          Sair
        </Button>
      </div>
      <Progress value={(index / deck.length) * 100} decorative size="sm" />
      <fieldset className="grid gap-3">
        <legend lang={english ? 'en' : undefined} className="mb-2 font-serif text-xl font-semibold leading-snug">{q.text}</legend>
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
              <span lang={english ? 'en' : undefined}>{option}</span>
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
              {right ? 'Certo!' : <>Errado. A resposta certa é: <span lang={english ? 'en' : undefined}>{q.correct}</span></>}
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
    </Section>
  );
}
