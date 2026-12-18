import { CircleCheck, PencilLine } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { linesOf, loadPractice, passagesInText } from '@/lib/free-practice';
import type { Passage } from '@/lib/passage';
import './practice.css';

/**
 * «Prática livre» for any list of passages: the button, and under it the writing box (the same editor
 * as the practice page: one verse per line, Tab completes). Nothing shows when there is nothing to practise.
 * `passages` may be a function: it is read when the button is pressed (a list that is costly to build).
 */
export function PracticeButton({ passages, label = 'Prática livre', className }: { passages: Passage[] | (() => Passage[]); label?: string; className?: string }) {
  const lazy = typeof passages === 'function';
  const [ready, setReady] = useState(() => !!window.InlinePractice && !!window.FreePracticeLink);
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [lazyLines, setLazyLines] = useState<string[]>([]);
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

  useEffect(() => {
    if (ready && lines.length) setDone(window.InlinePractice!.isDone(lines));
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- `key` stands for the content of `lines`
  }, [ready, key]);

  // The box is the legacy editor: built outside React, mounted in this slot while open.
  useEffect(() => {
    const host = slot.current;
    if (!open || !host || !lines.length) return;
    const box = window.InlinePractice!.create(lines, {
      onState: () => setDone(window.InlinePractice!.isDone(lines)),
      openFull: () => window.FreePracticeLink!.openPassages(typeof passages === 'function' ? passages() : passages),
    });
    host.replaceChildren(box);
    box.focusFirst();
    return () => host.replaceChildren();
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- rebuilt only when the list of verses changes
  }, [open, key]);

  if (ready && !lazy && !lines.length) return null;
  const n = lines.length;
  const text = `${label}${n ? ` (${n} ${n === 1 ? 'versículo' : 'versículos'})` : ''}`;
  return (
    <div className={cn('grid gap-1.5', open && 'basis-full')}>
      <Button
        variant="soft"
        size="sm"
        className={cn('justify-self-start', className)}
        aria-expanded={open}
        title="Escrever estes versículos de memória aqui mesmo, um por linha (Tab completa as palavras)"
        disabled={!ready}
        onClick={() => {
          if (lazy && !open) {
            const list = (passages as () => Passage[])();
            if (!list.length) return;
            setLazyLines(linesOf(list));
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
