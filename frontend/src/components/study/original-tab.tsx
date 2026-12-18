import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Loading, Notice } from '@/components/page';
import type { BibleBook } from '@/lib/legacy';
import { lexiconEntries, loadLexicons, lxxEntries, strongFrequency } from '@/lib/lexicon';
import { formatPassage, isOldTestament, verseText, versesOf, type Passage, type VerseId } from '@/lib/passage';
import { Entry } from './entry';
import { PracticeFromText } from './practice';
import { RefText, StudyLink, TranslatedText } from './ref-text';

const PAGE = 40; // verses drawn at once
const LINES = 150; // concordance lines drawn at once

/** Every place in the Bible where this original word occurs, listed when first opened. */
export function Occurrences({ strong, item }: { strong: string; item: VerseId }) {
  const [shown, setShown] = useState(LINES);
  const freq = strongFrequency()[strong] ?? 0;
  const [lines, setLines] = useState<string[] | null>(null);
  return (
    <details
      className="text-sm"
      onToggle={(event) => {
        if (event.currentTarget.open && !lines) {
          const text = window.StrongConcordance?.renderOccurrences(strong, item.bookIdx, item.chapter, item.verse) ?? '';
          setLines(text ? text.split('\n') : []);
        }
      }}
    >
      <summary className="cursor-pointer">Todas as ocorrências na Bíblia ({freq} versículos)</summary>
      {lines && (
        <div className="mt-1 grid gap-1">
          {lines.slice(0, shown).map((line, i) => (
            <RefText key={i} text={line} portuguese className="text-sm" />
          ))}
          {!lines.length && <p className="text-muted">Sem outras ocorrências.</p>}
          <PracticeFromText text={lines.join('\n')} portuguese label="Prática livre com todas as ocorrências" />
          {shown < lines.length && (
            <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => setShown((n) => n + LINES)}>
              Mostrar mais ({lines.length - shown})
            </Button>
          )}
        </div>
      )}
    </details>
  );
}

function VerseOriginal({ books, item }: { books: BibleBook[]; item: VerseId }) {
  const freq = strongFrequency();
  const entries = lexiconEntries(item.bookIdx, item.chapter, item.verse);
  const lxx = item.bookIdx < 39 ? lxxEntries(item.bookIdx, item.chapter, item.verse) : [];
  const here: Passage = { bookIdx: item.bookIdx, chapter: item.chapter, verseStart: item.verse, chapterEnd: item.chapter, verseEnd: item.verse };
  return (
    <section className="grid gap-1.5 rounded-xl border border-border bg-surface p-3">
      <h4 className="text-base font-semibold">
        <StudyLink className="text-primary underline" to={`${item.bookIdx}.${item.chapter}.${item.verse}`}>
          {formatPassage(here, books)}
        </StudyLink>
      </h4>
      <p className="reading-text text-sm text-muted">{verseText(books, item.bookIdx, item.chapter, item.verse)}</p>
      {!entries.length && <p className="text-sm text-muted">Sem etiquetas de Strong para este versículo.</p>}
      {entries.map((e) => (
        <Entry key={e.strong} name={`${e.name} · ${e.strong}`} badge={`${freq[e.strong] ?? 0}×`}>
          <TranslatedText text={e.text} cacheKey={e.strong} />
          <Occurrences strong={e.strong} item={item} />
        </Entry>
      ))}
      {lxx.length > 0 && (
        <details className="rounded-lg">
          <summary className="cursor-pointer text-sm font-semibold">Septuaginta (LXX): {lxx.length} palavras gregas</summary>
          <div className="mt-1 grid gap-1.5">
            {lxx.map((x) => (
              <Entry key={x.strong} name={`${x.strong} · ${x.text.split(/[\n.;]/)[0].slice(0, 60)}`}>
                <TranslatedText text={x.text} cacheKey={x.strong} />
                <Occurrences strong={x.strong} item={item} />
              </Entry>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}

/** «Palavras do original»: for each verse, the Hebrew (BDB) or Greek (Thayer) words with their lexicon entries and every occurrence. */
export function OriginalTab({ books, passage: p }: { books: BibleBook[]; passage: Passage }) {
  const ot = isOldTestament(p);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [shown, setShown] = useState(PAGE);
  useEffect(() => {
    let alive = true;
    loadLexicons(ot).then(
      () => alive && setState('ready'),
      () => alive && setState('error'),
    );
    return () => {
      alive = false;
    };
  }, [ot]);

  if (state === 'loading') return <Loading>A carregar o {ot ? 'hebraico (BDB) e a Septuaginta' : 'grego (Thayer)'}…</Loading>;
  if (state === 'error') return <Notice tone="error">Não foi possível carregar os léxicos.</Notice>;
  const verses = versesOf(books, p);
  return (
    <div className="grid gap-2">
      <h3 className="font-serif text-lg font-semibold">{ot ? 'Palavras do original em hebraico' : 'Palavras do original em grego'}</h3>
      <p className="text-sm text-muted">
        {ot
          ? 'Hebraico: Brown-Driver-Briggs, com a palavra portuguesa correspondente. Abra uma palavra para ver o léxico e todas as ocorrências. A Septuaginta (LXX) mostra as palavras gregas usadas na tradução antiga, ligando o vocabulário do AT ao NT.'
          : 'Grego: léxico de Thayer, com a palavra portuguesa correspondente. Abra uma palavra para ver o léxico e todas as ocorrências.'}
      </p>
      {verses.slice(0, shown).map((item) => (
        <VerseOriginal key={`${item.chapter}:${item.verse}`} books={books} item={item} />
      ))}
      {shown < verses.length && (
        <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => setShown((n) => n + PAGE)}>
          Mostrar mais {Math.min(PAGE, verses.length - shown)} de {verses.length - shown}
        </Button>
      )}
    </div>
  );
}
