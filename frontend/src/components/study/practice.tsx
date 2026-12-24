import { CircleCheck, PencilLine } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { linesOf, loadPractice, passagesInText, type PracticeSource } from '@/lib/free-practice';
import type { Passage } from '@/lib/passage';
import './practice.css';

/**
 * «Prática livre» for any list of passages: the button, and under it the writing box (the same editor
 * as the practice page: one verse per line, Tab completes). Nothing shows when there is nothing to practise.
 * `passages` may be a function: it is read when the button is pressed (a list that is costly to build).
 */
export function PracticeButton({ passages, label = 'Prática livre', className, origin, short, quiet, onDone, noCount }: {
  passages: Passage[] | (() => Passage[]);
  label?: string;
  className?: string;
  /** Leave out «(1 versículo)», for a narrow row. */
  short?: boolean;
  /** Never say how many verses: the reference beside the button already does. */
  noCount?: boolean;
  /** One of many in a list: a text link, so it does not compete with what is being read. */
  quiet?: boolean;
  /** Called when these verses are all typed (also when they already were as the button appears). */
  onDone?: () => void;
  origin?: Pick<PracticeSource, 'collection' | 'id'>;
}) {
  const lazy = typeof passages === 'function';
  const [ready, setReady] = useState(() => !!window.InlinePractice && !!window.FreePracticeLink);
  const [open, setOpen] = useState(false);
  const [doneStatus, setDoneStatus] = useState<{ key: string; done: boolean }>();
  const [lazyLines, setLazyLines] = useState<string[]>([]);
  const [lazySource, setLazySource] = useState<PracticeSource>();
  const slot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ready) return;
    let alive = true;
    loadPractice().then(() => alive && setReady(true), () => undefined);
    return () => {
      alive = false;
    };
  }, [ready]);

  const lines = ready ? (lazy ? lazyLines : linesOf(passages)) : [];
  const key = lines.join('\n');
  const source = origin
    ? lazy
      ? lazySource
      : { ...origin, references: window.FreePracticeLink?.verseKeys(passages as Passage[]) ?? [] }
    : undefined;
  const sourceKey = source ? `${source.collection}:${source.id}:${source.references?.join(',')}` : '';
  const done = doneStatus?.key === key
    ? doneStatus.done
    : ready && lines.length > 0 && window.InlinePractice!.isDone(lines);

  useEffect(() => {
    if (done) onDone?.();
  }, [done, onDone]);

  // The box is the legacy editor: built outside React, mounted in this slot while open.
  // oxlint-disable react/exhaustive-effect-dependencies, react-hooks/exhaustive-deps -- `key` and `sourceKey` identify the captured content
  useEffect(() => {
    const host = slot.current;
    if (!open || !host || !lines.length) return;
    const box = window.InlinePractice!.create(lines, {
      source,
      onState: () => setDoneStatus({ key, done: window.InlinePractice!.isDone(lines) }),
      openFull: () => window.FreePracticeLink!.openPassages(typeof passages === 'function' ? passages() : passages, 'Prática livre', origin),
    });
    host.replaceChildren(box);
    box.focusFirst();
    return () => host.replaceChildren();
  }, [open, key, sourceKey]);
  // oxlint-enable react/exhaustive-effect-dependencies, react-hooks/exhaustive-deps

  if (ready && !lazy && !lines.length) return null;
  const n = lines.length;
  const text = `${label}${n && !noCount && !(short && n === 1) ? ` (${n} ${n === 1 ? 'versículo' : 'versículos'})` : ''}`;
  return (
    <div className={cn('grid min-w-0 gap-1.5', open && 'basis-full')}>
      <Button
        variant={quiet ? 'ghost' : 'practice'}
        size="sm"
        // a long label wraps instead of widening a narrow panel
        className={cn('h-auto min-h-11 max-w-full shrink justify-self-start whitespace-normal py-1.5 text-left sm:h-auto sm:min-h-8', quiet && '-mx-2 px-2 text-primary', className)}
        aria-expanded={open}
        title="Escrever estes versículos de memória aqui mesmo, um por linha (Tab completa as palavras)"
        disabled={!ready}
        onClick={() => {
          if (lazy && !open) {
            const list = (passages as () => Passage[])();
            if (!list.length) return;
            setLazyLines(linesOf(list));
            setLazySource(origin
              ? { ...origin, references: window.FreePracticeLink?.verseKeys(list) ?? [] }
              : undefined);
          }
          setOpen((v) => !v);
        }}
      >
        <PencilLine aria-hidden /> {text}
        {done && (
          <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-success-soft px-2 text-sm font-semibold text-success">
            <CircleCheck aria-hidden className="size-3.5" /> Prática concluída
          </span>
        )}
      </Button>
      {open && <div ref={slot} />}
    </div>
  );
}

/** «Prática livre» with the references found in a text (an entry, a commentary note). */
export function PracticeFromText({ text, label = 'Prática livre com as referências desta entrada', portuguese }: { text: string; label?: string; portuguese?: boolean }) {
  return <PracticeButton passages={() => passagesInText(text, portuguese)} label={label} />;
}
