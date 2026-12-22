import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { TypeVerse } from '@/components/practice/type-verse';
import { verseWords } from '@/lib/meditate';
import type { BibleBook } from '@/lib/legacy';
import type { Passage } from '@/lib/passage';
import { cn } from '@/lib/utils';

const MODES = [
  { id: 'copy', label: 'Com o texto à vista' },
  { id: 'initials', label: 'Primeiras letras' },
  { id: 'memory', label: 'De memória' },
] as const;

/** «Treinar» inside the study panel: the verse typed word by word, with more or less help (Tab = hint). A finished verse counts as a review. */
export function InlineTrain({ books, passage: p }: { books: BibleBook[]; passage: Passage }) {
  const [mode, setMode] = useState<(typeof MODES)[number]['id']>('initials');
  const [run, setRun] = useState(0);
  const [finished, setFinished] = useState(false);
  const text = books[p.bookIdx]?.chapters[p.chapter - 1]?.[p.verseStart - 1] ?? '';
  const words = verseWords(text);
  if (!words.length) return null;
  const change = (id: (typeof MODES)[number]['id']) => {
    setMode(id);
    setFinished(false);
    setRun((n) => n + 1);
  };
  return (
    <div className="mb-3 grid gap-2 rounded-xl border border-border bg-surface-2 p-3">
      <div role="radiogroup" aria-label="Ajuda" className="flex flex-wrap gap-1">
        {MODES.map((m) => (
          <button
            key={m.id}
            role="radio"
            aria-checked={mode === m.id}
            onClick={() => change(m.id)}
            className={cn('min-h-8 cursor-pointer rounded-lg px-2.5 text-sm font-medium', mode === m.id ? 'bg-surface text-primary shadow-xs' : 'text-muted hover:text-foreground')}
          >
            {m.label}
          </button>
        ))}
      </div>
      <TypeVerse
        key={`${mode}:${run}`}
        words={words}
        mode={mode}
        onDone={() => {
          setFinished(true);
          window.BibleMemoList?.recordReviewForVerse(p.bookIdx, p.chapter, p.verseStart);
        }}
      />
      {finished && (
        <Button size="sm" variant="primary" className="justify-self-start" onClick={() => { setRun((n) => n + 1); setFinished(false); }}>
          Repetir
        </Button>
      )}
    </div>
  );
}
