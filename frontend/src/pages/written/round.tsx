import { Check, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Notice, Section } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { VerseLinks } from '@/components/verse-links';
import type { BibleBook } from '@/lib/legacy';
import { checkAnswer, countWords, lengthStatus, type WrittenQuestion } from '@/lib/written';
import { cn } from '@/lib/utils';

type Mark = 'right' | 'almost' | 'wrong';
interface AiResult {
  nota: number;
  pontos_fortes: string[];
  em_falta: string[];
  sugestao: string;
}

const BAND_TEXT = { good: 'Cobre quase todas as ideias da resposta modelo', partial: 'Cobre parte das ideias da resposta modelo', low: 'Faltam as ideias principais da resposta modelo' };

function passageOf(q: WrittenQuestion, books: BibleBook[]) {
  const idx = books.findIndex((b) => b.name === q.book);
  const verses = [];
  for (let v = q.verse; v <= q.lastVerse; v++) {
    const text = books[idx]?.chapters[q.chapter - 1]?.[v - 1];
    if (text) verses.push({ v, text });
  }
  return { idx, verses };
}

/** One written question: write, check against the model answer, optionally ask the AI, then mark yourself. */
export function WrittenRound({ q, books, aiReady, last, onMark, onNext }: { q: WrittenQuestion; books: BibleBook[]; aiReady: boolean; last: boolean; onMark: (m: Mark) => void; onNext: () => void }) {
  const [answer, setAnswer] = useState('');
  const [checked, setChecked] = useState(false);
  const [marked, setMarked] = useState<Mark | null>(null);
  const [ai, setAi] = useState<AiResult | null>(null);
  const [aiState, setAiState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [aiError, setAiError] = useState('');
  const result = useRef<HTMLDivElement>(null);
  const { idx, verses } = passageOf(q, books);
  const words = countWords(answer);
  const length = lengthStatus(words, q.minWords, q.maxWords);
  const local = q.model ? checkAnswer(answer, q.text, q.model) : null;
  const passage = verses.map((x) => `${x.v} ${x.text}`).join(' ');

  useEffect(() => {
    if (checked) result.current?.focus();
  }, [checked]);

  const askAi = async () => {
    setAiState('loading');
    try {
      const response = await fetch('/assess-answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q.text, passage, model: q.model ?? '', answer, minWords: q.minWords ?? 0, maxWords: q.maxWords ?? 0 }),
      });
      const data = await response.json().catch(() => null);
      if (response.status === 404 || !data) throw new Error('O servidor ainda não tem a avaliação por IA: reinicie o serve.py e tente de novo.');
      if (!response.ok) throw new Error(data.error || 'Falhou.');
      setAi(data);
      setAiState('idle');
    } catch (error) {
      setAiError(error instanceof Error ? error.message : 'Falhou.');
      setAiState('error');
    }
  };

  const mark = (m: Mark) => {
    setMarked(m);
    onMark(m);
  };

  return (
    <Section className="grid gap-4 p-5">
      <p className="text-sm text-muted">
        {q.book} {q.chapter}:{q.verse}
        {q.lastVerse > q.verse ? `-${q.lastVerse}` : ''}
      </p>
      <h2 className="font-serif text-xl font-semibold">{q.text}</h2>
      {verses.length > 0 && (
        <details className="rounded-lg border border-border p-3 text-sm">
          <summary className="cursor-pointer font-medium">Ler o texto bíblico</summary>
          <p className="mt-2 leading-relaxed">
            {verses.map((x) => (
              <span key={x.v}>
                <sup className="mr-1 text-muted">{x.v}</sup>
                {x.text}{' '}
              </span>
            ))}
          </p>
        </details>
      )}
      <div>
        <label htmlFor="written-answer" className="mb-1.5 block text-sm font-medium text-muted">
          A sua resposta{q.minWords ? ` (entre ${q.minWords} e ${q.maxWords} palavras)` : ''}
        </label>
        <textarea
          id="written-answer"
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          readOnly={checked}
          rows={q.minWords ? 10 : 4}
          className="w-full rounded-lg border border-[var(--control-border)] bg-surface p-3 text-base leading-relaxed focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-transparent focus-visible:ring-4 focus-visible:ring-ring"
        />
        <p className={cn('mt-1 text-sm', length === 'ok' ? 'text-muted' : 'text-warning')} aria-live="polite">
          {words} {words === 1 ? 'palavra' : 'palavras'}
          {length === 'short' && ` · faltam ${q.minWords! - words} para o mínimo`}
          {length === 'long' && ` · ${words - q.maxWords!} a mais do que o máximo`}
        </p>
      </div>

      {!checked ? (
        <div>
          <Button variant="primary" disabled={words < 1} onClick={() => setChecked(true)}>
            <Check aria-hidden /> Avaliar a minha resposta
          </Button>
        </div>
      ) : (
        <div ref={result} tabIndex={-1} className="grid gap-4 outline-none" aria-live="polite">
          {local && (
            <div className="grid gap-2 rounded-xl border border-border p-4">
              <p className="font-semibold">{BAND_TEXT[local.band]}</p>
              <Progress value={local.coverage * 100} decorative size="sm" tone={local.band === 'good' ? 'success' : 'primary'} />
              {local.covered.length > 0 && (
                <p className="text-sm">
                  <span className="font-medium">Referiu:</span> {local.covered.join(', ')}
                </p>
              )}
              {local.missing.length > 0 && (
                <p className="text-sm">
                  <span className="font-medium">Não referiu:</span> {local.missing.join(', ')}
                </p>
              )}
              <p className="text-sm text-muted">Esta verificação conta palavras-chave; não julga se a resposta está certa. Compare com a resposta modelo.</p>
            </div>
          )}
          {q.model && (
            <div className="rounded-xl border border-border bg-surface-2 p-4">
              <p className="mb-1 text-sm font-medium text-muted">Resposta modelo (unfoldingWord)</p>
              <p>{q.model}</p>
            </div>
          )}
          {!q.model && <Notice>Esta pergunta não tem resposta modelo. Use a avaliação por IA ou releia o texto bíblico.</Notice>}

          {aiReady && !ai && (
            <div>
              <Button onClick={askAi} disabled={aiState === 'loading'}>
                <Sparkles aria-hidden /> {aiState === 'loading' ? 'A avaliar…' : 'Pedir avaliação à IA'}
              </Button>
              <p className="mt-1 text-sm text-muted">Envia a pergunta, o texto bíblico e a sua resposta ao Gemini (a sua chave).</p>
              {aiState === 'error' && <Notice tone="error">{aiError}</Notice>}
            </div>
          )}
          {ai && (
            <div className="grid gap-2 rounded-xl border border-primary/40 bg-primary-soft p-4">
              <p className="font-semibold">Avaliação da IA: {ai.nota.toLocaleString('pt-PT')} / 10</p>
              {ai.pontos_fortes.length > 0 && (
                <ul className="list-disc pl-5 text-sm">
                  {ai.pontos_fortes.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              )}
              {ai.em_falta.length > 0 && (
                <>
                  <p className="text-sm font-medium">O que falta ou está errado</p>
                  <ul className="list-disc pl-5 text-sm">
                    {ai.em_falta.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </>
              )}
              {ai.sugestao && <p className="text-sm">{ai.sugestao}</p>}
              <p className="text-xs text-muted">A IA pode enganar-se; decida você.</p>
            </div>
          )}

          <div className="grid gap-2">
            <p className="text-sm font-medium">Como avalia a sua resposta?</p>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['right', 'Acertei'],
                  ['almost', 'Quase'],
                  ['wrong', 'Errei'],
                ] as const
              ).map(([m, label]) => (
                <Button key={m} variant={marked === m ? 'primary' : 'secondary'} disabled={marked !== null} aria-pressed={marked === m} onClick={() => mark(m)}>
                  {label}
                </Button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" disabled={marked === null} onClick={onNext}>
              {last ? 'Ver o resumo' : 'Próxima pergunta'}
            </Button>
            {idx >= 0 && <VerseLinks book={idx} chapter={q.chapter} verse={q.verse} themes={false} />}
          </div>
        </div>
      )}
    </Section>
  );
}
