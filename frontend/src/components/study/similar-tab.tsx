import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Loading, Notice } from '@/components/page';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { versesOf, type Passage } from '@/lib/passage';
import { similarVerses, type Lexical, type Similar } from '@/lib/similar';
import { PracticeButton } from './practice';
import { StudyLink } from './ref-text';

const MAX = 100;
const PAGE = 25;

/** Parecidos: up to 100 verses that share Strong's words and synonyms with the verse studied (the same method as the meditation's «Parecidos»). */
export function SimilarTab({ books, passage: p }: { books: BibleBook[]; passage: Passage }) {
  const verses = useMemo(() => versesOf(books, p), [books, p]);
  const [pick, setPick] = useState(0);
  const [only, setOnly] = useState(-1);
  const [mode, setMode] = useState<'words' | 'meaning'>('words');
  const [meaning, setMeaning] = useState<{ key: string; list: Similar[]; error?: boolean } | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const verse = verses[Math.min(pick, verses.length - 1)];
  useEffect(() => {
    let alive = true;
    loadGroups(['crossrefsUtils', 'greekRefs', 'hebrewRefs']).then(() => alive && setLoaded(true), () => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => setShown(PAGE), [verse?.bookIdx, verse?.chapter, verse?.verse, only]);
  const wanted = verse ? `${verse.bookIdx}.${verse.chapter}.${verse.verse}:${only}` : '';
  useEffect(() => {
    if (mode !== 'meaning' || !verse) return;
    let alive = true;
    fetch(`/similar-verses?ref=${verse.bookIdx}.${verse.chapter}.${verse.verse}&n=${MAX}${only >= 0 ? `&book=${only}` : ''}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('falhou'))))
      .then((d: { verses: { ref: string; score: number }[] }) => alive && setMeaning({ key: wanted, list: d.verses.map((x) => ({ ref: x.ref.split('.').map(Number) as [number, number, number], strong: [], synonyms: [], score: x.score })) }))
      .catch(() => alive && setMeaning({ key: wanted, list: [], error: true }));
    return () => {
      alive = false;
    };
  }, [mode, wanted, verse]);
  const byWords = useMemo<Similar[]>(() => {
    if (!loaded || !verse || !window.CrossrefsUtils) return [];
    const table = (verse.bookIdx < 39 ? window.BDB_VERSE_STRONGS : window.THAYER_VERSE_STRONGS) as unknown as Parameters<typeof similarVerses>[1];
    return similarVerses(books, table, window.CrossrefsUtils as unknown as Lexical, verse.bookIdx, verse.chapter, verse.verse, MAX, only >= 0 ? only : undefined);
  }, [loaded, verse, books, only]);
  const list = mode === 'words' ? byWords : meaning?.key === wanted ? meaning.list : [];
  const textOf = (r: [number, number, number]) => books[r[0]]?.chapters[r[1] - 1]?.[r[2] - 1] ?? '';

  if (failed) return <Notice tone="error">Não foi possível carregar as palavras Strong.</Notice>;
  if (mode === 'words' && !loaded) return <Loading>A procurar versículos com palavras em comum…</Loading>;
  return (
    <div className="grid gap-3">
      <div role="radiogroup" aria-label="Critério" className="flex flex-wrap gap-1 rounded-xl bg-surface-2 p-1">
        {([['words', 'Palavras (Strong e sinónimos)'], ['meaning', 'Significado']] as const).map(([id, label]) => (
          <button key={id} role="radio" aria-checked={mode === id} onClick={() => { setMode(id); setOnly(-1); }} className={`min-h-8 cursor-pointer rounded-lg px-2.5 text-sm font-medium ${mode === id ? 'bg-surface text-primary shadow-xs' : 'text-muted hover:text-foreground'}`}>
            {label}
          </button>
        ))}
      </div>
      <p className="text-sm text-muted">
        {mode === 'words'
          ? `Versículos com palavras Strong (do original) e sinónimos em comum com ${books[verse.bookIdx].name} ${verse.chapter}:${verse.verse}. As palavras raras pesam mais do que as muito comuns.`
          : `Versículos que dizem algo parecido com ${books[verse.bookIdx].name} ${verse.chapter}:${verse.verse}, mesmo com outras palavras: comparados pelo sentido do texto (modelo de linguagem), em toda a Bíblia.`}
      </p>
      {verses.length > 1 && (
        <label className="flex flex-wrap items-center gap-2 text-sm">
          Versículo
          <select className="min-h-9 rounded-lg border border-[var(--control-border)] bg-surface px-2" value={Math.min(pick, verses.length - 1)} onChange={(e) => setPick(Number(e.target.value))}>
            {verses.map((v, i) => (
              <option key={`${v.chapter}.${v.verse}`} value={i}>{v.chapter !== p.chapter ? `${v.chapter}:` : ''}{v.verse}</option>
            ))}
          </select>
        </label>
      )}
      <label className="flex flex-wrap items-center gap-2 text-sm">
        Livro
        <select className="min-h-9 rounded-lg border border-[var(--control-border)] bg-surface px-2" value={only} onChange={(e) => setOnly(Number(e.target.value))}>
          <option value={-1}>{mode === 'meaning' ? 'Toda a Bíblia' : verse.bookIdx < 39 ? 'Todo o Antigo Testamento' : 'Todo o Novo Testamento'}</option>
          {books.map((b, i) => (mode === 'meaning' || i < 39 === verse.bookIdx < 39 ? <option key={b.name} value={i}>{b.name}</option> : null))}
        </select>
      </label>
      {mode === 'meaning' && meaning?.error && <Notice tone="error">Não foi possível calcular a semelhança de sentido.</Notice>}
      {list.length === 0 && (mode === 'words' || meaning?.key === wanted) && <p className="text-sm text-muted">Não há versículos com palavras Strong em comum suficientes com este.</p>}
      {list.length > 0 && (
        <>
          <PracticeButton
            passages={list.map((s) => ({ bookIdx: s.ref[0], chapter: s.ref[1], verseStart: s.ref[2], chapterEnd: s.ref[1], verseEnd: s.ref[2] }))}
            label="Prática livre com estes"
          />
          <ol className="grid min-w-0 gap-2">
            {list.slice(0, shown).map((s, i) => (
              <li key={s.ref.join(".")} className="min-w-0 break-words text-sm">
                <span className="tabular text-muted">{i + 1}. </span>
                <StudyLink className="font-medium text-primary underline" to={s.ref.join('.')}>{books[s.ref[0]].name} {s.ref[1]}:{s.ref[2]}</StudyLink>
                <span className="text-muted"> — {textOf(s.ref)}</span>
                <span className="block text-xs text-muted">
                  {mode === 'meaning' ? `Semelhança de sentido: ${s.score.toFixed(2)}` : `Strong: ${s.strong.slice(0, 6).join(', ')}`}
                  {mode === 'words' && s.synonyms.length > 0 && ` · sinónimos: ${s.synonyms.slice(0, 4).map(([a, b]) => `${a} ≈ ${b}`).join(', ')}`}
                </span>
              </li>
            ))}
          </ol>
          {shown < list.length && <Button className="justify-self-start" onClick={() => setShown(shown + PAGE)}>Mostrar mais ({list.length - shown})</Button>}
        </>
      )}
    </div>
  );
}
