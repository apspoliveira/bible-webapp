import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Disclosure, Field, Select } from '@/components/ui/field';
import type { BibleBook } from '@/lib/legacy';
import type { VerseRef } from '@/lib/practice';

// Same key and format ("book.chapter.verse") as src/js/verse-suggestions.js, which also owns the topic list.
const KEY = 'bibleVerseSuggestions.history.v1';

function readHistory(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list.filter((e) => typeof e === 'string').slice(0, 300) : [];
  } catch {
    return [];
  }
}

function writeHistory(list: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* suggestions still work for this visit */
  }
}

export function NeedFinder({ bible, current, onOpen }: { bible: BibleBook[]; current: [number, number, number]; onOpen: (ref: VerseRef) => void }) {
  const topics = window.VerseSuggestions?.topics ?? [];
  const [topicId, setTopicId] = useState('');
  const [history, setHistory] = useState(readHistory);
  const key = current.join('.');
  const first = useRef(key);

  // verses opened on this page go to the front of the history (not the one the page opened with)
  useEffect(() => {
    if (key === first.current) return;
    first.current = '';
    const next = [key, ...readHistory().filter((e) => e !== key)].slice(0, 300);
    writeHistory(next);
    setHistory(next);
  }, [key]);

  const rank = (ref: number[]) => {
    const i = history.indexOf(ref.join('.'));
    return i < 0 ? history.length : i;
  };
  const verses = [...(topics.find((t) => t.id === topicId)?.verses ?? [])].sort((a, b) => rank(a) - rank(b));

  return (
    <Disclosure summary="Encontrar um versículo para este momento">
      <Field label="Escolha o que procura" htmlFor="pr-topic">
        <Select id="pr-topic" value={topicId} onChange={(e) => setTopicId(e.target.value)}>
          <option value="">Escolher um tema…</option>
          {topics.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </Select>
      </Field>
      <p role="note" className="my-2 text-sm text-muted">Os versículos já consultados aparecem primeiro. O histórico fica neste navegador.</p>
      <p role="status" aria-live="polite" className="sr-only">
        {topicId ? `${verses.length} versículos sugeridos` : ''}
      </p>
      <ul aria-label="Versículos sugeridos" className="grid max-h-[40vh] gap-2 overflow-y-auto">
        {verses.map(([bookIdx, chapter, verse]) => {
          const text = bible[bookIdx]?.chapters[chapter - 1]?.[verse - 1];
          if (!text) return null;
          return (
            <li key={`${bookIdx}.${chapter}.${verse}`} className="rounded-xl border border-border p-3">
              <strong className="font-serif">
                {bible[bookIdx].name} {chapter}:{verse}
              </strong>
              <span className="ml-2 text-sm text-muted">{history.includes(`${bookIdx}.${chapter}.${verse}`) ? 'Já consultado' : 'Sugestão do tema'}</span>
              <p className="my-1 font-serif leading-relaxed">{text}</p>
              <Button size="sm" variant="soft" onClick={() => onOpen({ bookIdx, chapterIdx: chapter - 1, verseIdx: verse - 1 })}>
                Praticar este versículo
              </Button>
            </li>
          );
        })}
      </ul>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => {
          writeHistory([]);
          setHistory([]);
        }}
      >
        Apagar histórico de sugestões
      </Button>
    </Disclosure>
  );
}
