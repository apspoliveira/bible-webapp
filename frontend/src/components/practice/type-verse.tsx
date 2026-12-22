import { useEffect, useRef, useState } from 'react';
import { hintOf, norm } from '@/lib/meditate';
import { cn } from '@/lib/utils';

export type TypeMode = 'copy' | 'initials' | 'memory' | 'cloze';
export interface TypeResult {
  errors: number;
  hints: number;
}

/** Complete a verse word by word: each word locks in when it is right (case, accents and punctuation do not matter); a wrong word
 * (space or Enter) counts as an error and, after two, gives the first letter; «Dica» shows one more letter each time.
 * `mode` is how much of the verse stays visible: all of it (copy), the first letter of each word, or nothing. */
export function TypeVerse({ words, mode, emphasis, hidden, tabWords, tabLetters, initialsOnly, onDone, label = 'Escrever o versículo' }: { words: string[]; mode: TypeMode; emphasis?: number; /** Tab completes this many words at once */ tabWords?: number; /** Tab completes this many letters of the current word at once */ tabLetters?: number; /** type only the first letter of each word */ initialsOnly?: boolean; /** cloze: the words shown as dots (the rest stay visible) */ hidden?: Set<number>; onDone: (result: TypeResult) => void; label?: string }) {
  const [idx, setIdx] = useState(0);
  const [value, setValue] = useState('');
  const [wrong, setWrong] = useState(0); // errors on the current word
  const [hints, setHints] = useState(0); // letters shown for the current word
  const [errors, setErrors] = useState(0);
  const [helps, setHelps] = useState(0);
  const [flash, setFlash] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const done = idx >= words.length;
  const reported = useRef(false);

  useEffect(() => {
    if (done && !reported.current) {
      reported.current = true;
      onDone({ errors, hints: helps });
    }
  }, [done, errors, helps, onDone]);
  useEffect(() => input.current?.focus({ preventScroll: true }), []);

  const advance = () => {
    setIdx((i) => i + 1);
    setValue('');
    setWrong(0);
    setHints(0);
  };
  const miss = () => {
    setErrors((n) => n + 1);
    setWrong((n) => n + 1);
    setValue('');
    setFlash(true);
    setTimeout(() => setFlash(false), 250);
    if (wrong + 1 >= 2) setHints((h) => Math.max(h, 1));
  };
  const hint = () => {
    setHints((h) => h + 1);
    setHelps((n) => n + 1);
    input.current?.focus();
  };
  // Tab: the next `tabWords` words, or the next `tabLetters` letters of this word, are filled in (like «Palavras por Tab» of the free practice)
  const tab = () => {
    if (done) return;
    setHelps((n) => n + 1);
    if (tabWords) {
      setIdx((i) => Math.min(words.length, i + tabWords));
      setValue('');
      setWrong(0);
      setHints(0);
    } else if (tabLetters) {
      const letters = [...words[idx]].filter((c) => norm(c));
      const typed = [...value].filter((c) => norm(c)).length;
      change(letters.slice(0, Math.min(letters.length, typed + tabLetters)).join(''));
    } else hint();
    input.current?.focus();
  };
  const change = (next: string) => {
    if (done) return;
    const target = initialsOnly ? norm(words[idx]).slice(0, 1) : norm(words[idx]);
    if (norm(next) && norm(next) === target) return advance();
    if (/\s$/.test(next)) return norm(next) ? miss() : setValue('');
    setValue(next);
  };

  const shown = (word: string, i: number) => {
    if (i < idx) return word;
    if (mode === 'cloze') return i === idx ? (hints ? hintOf(word, hints) + '…' : hidden?.has(i) ? '…' : word) : hidden?.has(i) && i > idx ? '·'.repeat(Math.min(5, Math.max(2, norm(word).length / 2))) : word;
    if (i === idx) return mode === 'copy' ? word : hints ? hintOf(word, hints) + '…' : mode === 'initials' ? hintOf(word, 1) + '…' : '…';
    if (mode === 'copy') return word;
    if (mode === 'initials') return hintOf(word, 1) + '…';
    return '·'.repeat(Math.min(5, Math.max(2, norm(word).length / 2)));
  };

  return (
    <div className="grid gap-3">
      <p className="reading-text flex flex-wrap gap-x-1.5 gap-y-1 rounded-xl border border-border bg-surface-2 p-4 text-lg leading-relaxed" aria-label="O versículo">
        {words.map((w, i) => (
          <span
            key={i}
            className={cn(
              'rounded px-0.5',
              i < idx && 'text-success',
              i === idx && !done && 'bg-primary-soft font-semibold text-primary underline underline-offset-4',
              i > idx && (mode === 'copy' || (mode === 'cloze' && !hidden?.has(i)) ? 'text-muted' : 'text-muted/70'),
              emphasis === i && 'rounded-md bg-accent-soft px-1.5 text-xl font-bold text-accent-text',
            )}
          >
            {shown(w, i)}
          </span>
        ))}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={input}
          value={value}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (norm(value)) miss();
            } else if (e.key === 'Tab' && !e.shiftKey && !done) {
              e.preventDefault();
              tab();
            }
          }}
          disabled={done}
          aria-label={label}
          placeholder={done ? '' : `${initialsOnly ? 'Primeira letra da palavra' : 'Palavra'} ${idx + 1} de ${words.length}… (Tab = dica)`}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          className={cn('min-h-11 min-w-48 flex-1 rounded-lg border bg-surface px-3 text-base focus-visible:outline-2 focus-visible:outline-primary', flash ? 'border-danger' : 'border-[var(--control-border)]')}
        />
        <button type="button" onClick={tab} disabled={done} className="min-h-11 cursor-pointer rounded-lg border border-border px-3 text-sm text-muted hover:text-foreground disabled:opacity-40">
          {tabWords ? `Tab · ${tabWords} palavra(s)` : tabLetters ? `Tab · ${tabLetters} letra(s)` : 'Dica'}
        </button>
      </div>
      <p role="status" className={cn('text-sm', done ? 'font-semibold text-success' : 'text-muted')}>
        {done ? `✓ Versículo completo${errors || helps ? ` (${errors} erro(s), ${helps} dica(s))` : ' sem erros nem dicas'}` : `${idx} / ${words.length} palavras`}
      </p>
    </div>
  );
}
