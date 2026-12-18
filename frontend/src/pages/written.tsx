import { PenLine, Plus, Shuffle, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Loading, Notice, Page, PageHeader, Section } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { Progress } from '@/components/ui/progress';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { shuffle } from '@/lib/quiz';
import { COURSE_PROMPTS, OLD_TESTAMENT_BOOKS, loadWritten, readCustom, readWrittenResults, saveCustom, saveWrittenResult, writtenIndex, type WrittenQuestion, type WrittenResults } from '@/lib/written';
import { useAsync } from '@/lib/use-async';
import { WrittenRound } from './written/round';

async function load() {
  await loadGroups(['bible']);
  const ai = await fetch('/assistant-status')
    .then((r) => r.json())
    .then((d) => Boolean(d.configured))
    .catch(() => false);
  return { books: window.BIBLE_PT as BibleBook[], ai };
}

const ROUND = 10;

function MyPrompts({ onStart }: { onStart: (list: WrittenQuestion[]) => void }) {
  const [mine, setMine] = useState<WrittenQuestion[]>(readCustom);
  const [text, setText] = useState('');
  const [ref, setRef] = useState('');
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  const [error, setError] = useState('');
  const all = [...COURSE_PROMPTS, ...mine];

  const add = () => {
    const m = ref.trim().match(/^(.+?)\s+(\d+)(?:[:.,](\d+))?(?:\s*[-–]\s*(\d+))?$/);
    const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const book = m && writtenIndex.find((b) => plain(b.name) === plain(m[1]));
    if (!text.trim()) return setError('Escreva a pergunta.');
    if (!m || !book) return setError('Indique o texto bíblico, por exemplo «Romanos 14:1-6».');
    const verse = Number(m[3] ?? 1);
    const next: WrittenQuestion = { id: `u.${Date.now()}`, book: book.name, chapter: Number(m[2]), verse, lastVerse: Number(m[4] ?? verse), text: text.trim(), minWords: Number(min) || undefined, maxWords: Number(max) || undefined, custom: true };
    const list = [...mine, next];
    setMine(list);
    saveCustom(list);
    setText('');
    setRef('');
    setError('');
  };
  const remove = (id: string) => {
    const gone = mine.find((q) => q.id === id);
    const list = mine.filter((q) => q.id !== id);
    setMine(list);
    saveCustom(list);
    if (gone) {
      toast.info('Pergunta apagada.', {
        action: {
          label: 'Anular',
          onClick: () => {
            const back = [...readCustom(), gone];
            setMine(back);
            saveCustom(back);
          },
        },
      });
    }
  };

  return (
    <section aria-labelledby="mine" className="grid gap-3">
      <h2 id="mine" className="font-serif text-lg font-semibold">
        As minhas perguntas e as da disciplina
      </h2>
      <p className="text-muted">Cole aqui uma pergunta do seu curso (por exemplo, do Moodle) com o texto bíblico. Escreve a resposta, vê o número de palavras e, se tiver a IA ligada, pede a avaliação.</p>
      <ul className="grid gap-2">
        {all.map((q) => (
          <li key={q.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface p-3">
            <span className="min-w-0 flex-1 text-sm">
              <span className="font-medium">
                {q.book} {q.chapter}:{q.verse}
                {q.lastVerse > q.verse ? `-${q.lastVerse}` : ''}
              </span>{' '}
              · {q.text}
              {q.minWords ? ` (${q.minWords}–${q.maxWords} palavras)` : ''}
            </span>
            <Button size="sm" variant="primary" onClick={() => onStart([q])}>
              <PenLine aria-hidden /> Responder
            </Button>
            {mine.some((x) => x.id === q.id) && (
              <Button size="sm" variant="secondary" onClick={() => remove(q.id)} aria-label="Apagar esta pergunta">
                <Trash2 aria-hidden />
              </Button>
            )}
          </li>
        ))}
      </ul>
      <Section className="grid gap-3 p-4">
        <Field label="Nova pergunta" htmlFor="new-q">
          <textarea id="new-q" name="pergunta" autoComplete="off" placeholder="Cole aqui a pergunta do curso…" rows={3} value={text} onChange={(e) => setText(e.target.value)} className="w-full rounded-lg border border-[var(--control-border)] bg-surface p-3 text-sm" />
        </Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Texto bíblico (ex.: Romanos 14:1-6)" htmlFor="new-ref">
            <Input id="new-ref" name="texto-biblico" autoComplete="off" spellCheck={false} placeholder="Romanos 14:1-6…" value={ref} onChange={(e) => setRef(e.target.value)} />
          </Field>
          <Field label="Mínimo de palavras (opcional)" htmlFor="new-min">
            <Input id="new-min" name="minimo" autoComplete="off" inputMode="numeric" placeholder="150…" value={min} onChange={(e) => setMin(e.target.value)} />
          </Field>
          <Field label="Máximo de palavras (opcional)" htmlFor="new-max">
            <Input id="new-max" name="maximo" autoComplete="off" inputMode="numeric" placeholder="200…" value={max} onChange={(e) => setMax(e.target.value)} />
          </Field>
        </div>
        {error && <Notice tone="error">{error}</Notice>}
        <div>
          <Button onClick={add}>
            <Plus aria-hidden /> Guardar pergunta
          </Button>
        </div>
      </Section>
    </section>
  );
}

export function WrittenPage() {
  const state = useAsync(load);
  const [round, setRound] = useState<WrittenQuestion[] | null>(null);
  const [index, setIndex] = useState(0);
  const [marks, setMarks] = useState({ right: 0, almost: 0, wrong: 0 });
  const [results, setResults] = useState<WrittenResults>(readWrittenResults);
  const [loading, setLoading] = useState(false);
  const [testament, setTestament] = useState<'antigo' | 'novo'>('novo');

  useEffect(() => {
    document.title = 'Escrever e comparar · Estudo bíblico';
  }, []);

  const begin = (list: WrittenQuestion[]) => {
    setRound(list);
    setIndex(0);
    setMarks({ right: 0, almost: 0, wrong: 0 });
  };
  // the book is in the address (?livro=Hebreus, or ?livro=todos), so the page can be shared and survives a reload
  const [params, setParams] = useSearchParams();
  const wanted = params.get('livro');
  const start = (book: string | null) => setParams({ livro: book ?? 'todos' });
  useEffect(() => {
    if (wanted === null) {
      setRound(null);
      return;
    }
    let alive = true;
    setLoading(true);
    loadWritten(wanted === 'todos' ? null : wanted).then((all) => {
      if (!alive) return;
      begin(shuffle(all).slice(0, ROUND));
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [wanted]);
  const finished = round !== null && index >= round.length;
  const total = writtenIndex.reduce((n, b) => n + b.count, 0);

  return (
    <Page>
      <PageHeader title="Escrever e comparar" description="Responda por escrito a perguntas sobre cada livro da Bíblia e compare com a resposta modelo, ou peça uma avaliação à IA." />
      {state.status === 'loading' && <Loading>A carregar…</Loading>}
      {state.status === 'error' && <Notice tone="error">Não foi possível carregar a Bíblia.</Notice>}
      {state.status === 'ready' && round === null && (
        <div className="grid gap-8">
          <Section className="flex flex-wrap items-center justify-between gap-3 p-5">
            <div>
              <p className="font-serif text-lg font-semibold">Dez perguntas ao acaso</p>
              <p className="text-sm text-muted">{total.toLocaleString('pt-PT')} perguntas dos 66 livros, com resposta modelo</p>
            </div>
            <Button variant="primary" disabled={loading} onClick={() => start(null)}>
              <Shuffle aria-hidden /> Começar
            </Button>
          </Section>
          <section aria-labelledby="by-book" className="grid gap-3">
            <h2 id="by-book" className="font-serif text-lg font-semibold">
              Por livro
            </h2>
            <div role="group" aria-label="Testamento" className="flex flex-wrap gap-2">
              {(['antigo', 'novo'] as const).map((t) => (
                <Button key={t} variant={testament === t ? 'primary' : 'secondary'} aria-pressed={testament === t} onClick={() => setTestament(t)}>
                  {t === 'antigo' ? 'Antigo Testamento' : 'Novo Testamento'}
                </Button>
              ))}
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {writtenIndex.filter((_, i) => (i < OLD_TESTAMENT_BOOKS) === (testament === 'antigo')).map((b) => {
                const r = results[b.name];
                const done = r ? r.right + r.almost + r.wrong : 0;
                return (
                  <li key={b.name}>
                    <button type="button" disabled={loading} onClick={() => start(b.name)} className="grid h-full min-h-24 w-full cursor-pointer content-between gap-3 rounded-xl border border-border bg-surface p-4 text-left transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-primary">
                      <span className="font-serif text-lg font-semibold">{b.name}</span>
                      <span className="grid gap-1.5">
                        <Progress value={done ? (r.right / done) * 100 : 0} decorative size="sm" tone="primary" />
                        <span className="text-sm text-muted">
                          {b.count} perguntas{b.lang === 'en' ? ' (em inglês)' : ''} · {done ? `${r.right} certas de ${done} respondidas` : 'por fazer'}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
          <MyPrompts onStart={begin} />
          <Notice>
            Perguntas e respostas modelo: unfoldingWord Translation Questions em português (CC BY-SA 4.0); onde a tradução portuguesa não chega (a maior parte do Antigo Testamento) vêm em inglês, assinaladas. A avaliação por IA é opcional e usa a sua chave Gemini.
          </Notice>
        </div>
      )}
      {state.status === 'ready' && round !== null && !finished && (
        <div className="grid gap-3">
          <p className="text-sm text-muted">
            Pergunta {index + 1} de {round.length}
          </p>
          <WrittenRound
            key={round[index].id + index}
            q={round[index]}
            books={state.data.books}
            aiReady={state.data.ai}
            last={index === round.length - 1}
            onMark={(m) => {
              setMarks((x) => ({ ...x, [m]: x[m] + 1 }));
              saveWrittenResult(round[index].book, m);
              setResults(readWrittenResults());
            }}
            onNext={() => setIndex((i) => i + 1)}
          />
          <div>
            <Button variant="secondary" onClick={() => (wanted === null ? setRound(null) : setParams({}))}>
              Sair
            </Button>
          </div>
        </div>
      )}
      {state.status === 'ready' && finished && (
        <Section className="grid gap-4 p-5" aria-live="polite">
          <h2 className="font-serif text-2xl font-semibold">Resumo</h2>
          <p>
            {marks.right} certas, {marks.almost} quase, {marks.wrong} erradas (segundo a sua avaliação).
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => (wanted === null ? setRound(null) : setParams({}))}>
              Voltar ao início
            </Button>
          </div>
        </Section>
      )}
    </Page>
  );
}
