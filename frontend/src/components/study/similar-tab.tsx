import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Loading, Notice } from '@/components/page';
import { Tabs } from '@/components/ui/tabs';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { versesOf, type Passage, type VerseId } from '@/lib/passage';
import { fetchNear, likeVerses, rankSimilar, type By, type Lexical, type Near, type Only, type Similar } from '@/lib/similar';
import { PracticeButton } from './practice';
import { StudyLink } from './ref-text';

const MAX = 100;
const PAGE = 25;

/** Every verse that can be called close to this one (likeVerses), with what the server knows about who cites them. */
export function useSimilarPool(books: BibleBook[], verse: VerseId | undefined, only?: Only) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [found, setFound] = useState<{ key: string; near: Near | null } | null>(null);
  useEffect(() => {
    let alive = true;
    loadGroups(['crossrefsUtils', 'greekRefs', 'hebrewRefs']).then(() => alive && setLoaded(true), () => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);
  const verseKey = verse ? `${verse.bookIdx}.${verse.chapter}.${verse.verse}` : '';
  useEffect(() => {
    if (!verse) return;
    let alive = true;
    void fetchNear([verse.bookIdx, verse.chapter, verse.verse]).then((near) => alive && setFound({ key: verseKey, near }));
    return () => {
      alive = false;
    };
  }, [verseKey, verse]);
  const near = found?.key === verseKey ? found.near : null;
  const pool = useMemo<Similar[]>(() => {
    if (!loaded || !verse || !window.CrossrefsUtils) return [];
    const table = (verse.bookIdx < 39 ? window.BDB_VERSE_STRONGS : window.THAYER_VERSE_STRONGS) as unknown as Parameters<typeof likeVerses>[1];
    return likeVerses(books, table, window.CrossrefsUtils as unknown as Lexical, verse.bookIdx, verse.chapter, verse.verse, only, near ?? undefined);
  }, [loaded, verse, books, only, near]);
  return { pool, near, loading: !loaded || found?.key !== verseKey, failed, verseKey };
}

const TABS: { id: By; label: string; about: (name: string) => string; none: string }[] = [
  {
    id: 'all',
    label: 'Global',
    about: (name) => `Só versículos que Ellen G. White, as lições da Escola Sabatina ou o Comentário Bíblico Adventista citam perto de ${name}. A ordem pesa as palavras em comum (50%), o número dessas fontes (25%) e o número de obras da biblioteca (25%).`,
    none: 'Nenhuma fonte adventista cita este versículo perto de outro',
  },
  {
    id: 'words',
    label: 'Palavras',
    about: (name) => `Só as palavras em comum com ${name} (original, tradução e sinónimos). Sem filtro das fontes: um versículo pode usar as mesmas palavras e concluir o contrário.`,
    none: 'Nenhum versículo com palavras em comum',
  },
  {
    id: 'sources',
    label: 'Fontes',
    about: (name) => `Só o número de fontes adventistas (Ellen G. White, lições da Escola Sabatina, Comentário Bíblico Adventista) que citam cada versículo perto de ${name}.`,
    none: 'Nenhuma fonte adventista cita este versículo perto de outro',
  },
  {
    id: 'works',
    label: 'Obras',
    about: (name) => `Só o número de obras da biblioteca (livros, vídeos, revistas…) que citam cada versículo perto de ${name}. Inclui obras de qualquer autor.`,
    none: 'Nenhuma obra cita este versículo perto de outro',
  },
];

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function SimilarList({ books, pool, by, about, none }: { books: BibleBook[]; pool: Similar[]; by: By; about: string; none: string }) {
  const [shown, setShown] = useState(PAGE);
  const list = useMemo(() => rankSimilar(pool, by, MAX), [pool, by]);
  const textOf = (r: [number, number, number]) => books[r[0]]?.chapters[r[1] - 1]?.[r[2] - 1] ?? '';
  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted">{about}</p>
      {list.length === 0 && <p className="text-sm text-muted">{none}</p>}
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
                  {[
                    s.sources !== undefined && count(s.sources, 'fonte adventista', 'fontes adventistas'),
                    s.works !== undefined && count(s.works, 'obra', 'obras'),
                    s.strong.length > 0 && `Strong: ${s.strong.slice(0, 6).join(', ')}`,
                    s.synonyms.length > 0 && `sinónimos: ${s.synonyms.slice(0, 4).map(([a, b]) => `${a} ≈ ${b}`).join(', ')}`,
                  ].filter(Boolean).join(' · ')}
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

/** Parecidos: up to 100 verses close to the one studied, among those official Adventist sources cite next to it (see similarVerses). */
export function SimilarTab({ books, passage: p }: { books: BibleBook[]; passage: Passage }) {
  const verses = useMemo(() => versesOf(books, p), [books, p]);
  const [pick, setPick] = useState(0);
  const [only, setOnly] = useState<Only | undefined>(undefined);
  const verse = verses[Math.min(pick, verses.length - 1)];
  const { pool, near, loading, failed, verseKey } = useSimilarPool(books, verse, only);
  const where = only === 'ot' ? ' no Antigo Testamento' : only === 'nt' ? ' no Novo Testamento' : only !== undefined ? ' neste livro' : '';

  if (failed) return <Notice tone="error">Não foi possível carregar as palavras Strong.</Notice>;
  if (loading) return <Loading>A procurar versículos parecidos…</Loading>;
  const name = `${books[verse.bookIdx].name} ${verse.chapter}:${verse.verse}`;
  return (
    <div className="grid gap-3">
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
        <select className="min-h-9 rounded-lg border border-[var(--control-border)] bg-surface px-2" value={only ?? ''} onChange={(e) => setOnly(e.target.value === '' ? undefined : e.target.value === 'ot' || e.target.value === 'nt' ? e.target.value : Number(e.target.value))}>
          <option value="">Toda a Bíblia</option>
          <option value="ot">Antigo Testamento</option>
          <option value="nt">Novo Testamento</option>
          {books.map((b, i) => <option key={b.name} value={i}>{b.name}</option>)}
        </select>
      </label>
      {!near && <Notice tone="error">Não foi possível ler o índice das citações: só a aba Palavras funciona. Reinicie o servidor (serve.py) e confirme que correu scripts/near_verses.py.</Notice>}
      <Tabs
        compact
        variant="pill"
        label="Ordenar os parecidos"
        remember="similar"
        tabs={TABS.map(({ id, label, about, none }) => ({
          id,
          label,
          content: <SimilarList key={`${verseKey}.${only}`} books={books} pool={pool} by={id} about={about(name)} none={`${none}${where}.`} />,
        }))}
      />
    </div>
  );
}
