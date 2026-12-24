import { useCallback, useMemo, type ReactNode } from 'react';
import { StudySheet } from '@/components/bible/study-sheet';
import { Button } from '@/components/ui/button';
import type { BibleBook } from '@/lib/legacy';
import { useKeptState } from '@/lib/page-state';
import { formatPassage, type Passage } from '@/lib/passage';

/** What a study of the side panel is for: a question, a belief, a book of the library; and the passages that go with it. */
export interface StudyTopic {
  /** «Pergunta do quiz», «Crença 24»… (the small line over the passage). */
  kind: string;
  title: ReactNode;
  passages: Passage[];
}

/**
 * Lets a page open the side study panel on a passage, as the Bible page does: `open(passage, topic)` shows the panel, a reference
 * opened from inside stacks on top («Voltar» returns), and the topic (with its other passages) stays under the title.
 * Render `sheet` once in the page.
 */
export function useStudyHost(books: BibleBook[]) {
  const [state, setState] = useKeptState<{ stack: Passage[]; topic?: StudyTopic } | null>('study-host', null);
  const open = useCallback((passage: Passage, topic?: StudyTopic) => setState({ stack: [passage], topic }), [setState]);
  const close = useCallback(() => setState(null), [setState]);

  const sheet = useMemo(() => {
    if (!state) return null;
    const { stack, topic } = state;
    const current = stack[stack.length - 1];
    const turnVerse = (step: 1 | -1) =>
      setState((s) => {
        if (!s) return s;
        const verse = current.verseStart + step;
        const count = (books[current.bookIdx]?.chapters[current.chapter - 1] ?? []).length;
        if (verse < 1 || verse > count) return s;
        return { ...s, stack: [{ ...current, verseStart: verse, verseEnd: verse }] };
      });
    return (
      <StudySheet
        books={books}
        stack={stack}
        heading={topic?.kind}
        extra={
          topic && (
            <div className="mb-3 grid gap-2 rounded-lg bg-primary-soft p-3">
              <p className="font-medium">{topic.title}</p>
              {topic.passages.length > 1 && (
                <ul className="flex flex-wrap gap-1.5" aria-label="Textos deste tema">
                  {topic.passages.map((p) => {
                    const label = formatPassage(p, books);
                    const active = stack.length === 1 && formatPassage(current, books) === label;
                    return (
                      <li key={label}>
                        <Button size="sm" variant={active ? 'primary' : 'secondary'} aria-pressed={active} onClick={() => setState({ stack: [p], topic })}>
                          {label}
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )
        }
        onOpen={(p) => setState((s) => (s ? { ...s, stack: [...s.stack, p] } : s))}
        onBack={() => setState((s) => (s ? { ...s, stack: s.stack.slice(0, -1) } : s))}
        onClose={close}
        onTurnVerse={turnVerse}
      />
    );
  }, [state, books, close, setState]);

  return { open, close, sheet };
}
