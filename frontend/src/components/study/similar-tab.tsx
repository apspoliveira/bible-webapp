import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Loading, Notice } from '@/components/page';
import { Tabs } from '@/components/ui/tabs';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { versesOf, type Passage, type VerseId } from '@/lib/passage';
import { fetchMeaning, fetchNear, likeByIdea, likeByNounsAndVerbs, likeVerses, rankSimilar, type By, type Idea, type Lexical, type Near, type Only, type Similar, type TopicIndex } from '@/lib/similar';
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

/** «Nomes e verbos»: by the Strong's codes of nouns and verbs alone. The list of those codes loads when it is opened. */
function NounVerbList({ books, verse, only, about, none }: { books: BibleBook[]; verse: VerseId; only?: Only; about: string; none: string }) {
  const [codes, setCodes] = useState<Set<string>>();
  useEffect(() => {
    let alive = true;
    void import('@/data/strong-noun-verb.json').then((m) => alive && setCodes(new Set(m.default)));
    return () => {
      alive = false;
    };
  }, []);
  const pool = useMemo(() => {
    if (!codes || !window.CrossrefsUtils) return [];
    const table = (verse.bookIdx < 39 ? window.BDB_VERSE_STRONGS : window.THAYER_VERSE_STRONGS) as unknown as Parameters<typeof likeByNounsAndVerbs>[0];
    const lex = window.CrossrefsUtils as unknown as Lexical;
    return likeByNounsAndVerbs(table, codes, (code) => lex.isStrongStopWord(code), verse.bookIdx, verse.chapter, verse.verse, MAX, only);
  }, [codes, verse, only]);
  if (!codes) return <Loading>A procurar nomes e verbos em comum…</Loading>;
  return <SimilarList books={books} pool={pool} by="words" about={about} none={none} />;
}

/** The «Mesma ideia» list of a verse (likeByIdea); `data` is undefined while its indexes and the meaning load. */
export function useIdea(verse: VerseId | undefined, only: Only | undefined, near: Near | null) {
  const key = verse ? `${verse.bookIdx}.${verse.chapter}.${verse.verse}.${only}` : '';
  const [found, setFound] = useState<{ key: string; indexes: TopicIndex[]; meaning: string[][] }>();
  useEffect(() => {
    if (!verse) return;
    let alive = true;
    const topics = loadGroups(['nave', 'torrey', 'thompson']).then(
      () => {
        const w = window as unknown as Record<string, unknown>;
        return ['NAVE', 'TORREY', 'TCR'].map((p) => ({ topics: w[`${p}_TOPICS`], verses: w[`${p}_VERSES`] }) as TopicIndex).filter((i) => i.topics && i.verses);
      },
      () => [],
    );
    void Promise.all([topics, fetchMeaning([verse.bookIdx, verse.chapter, verse.verse], only)]).then(([indexes, meaning]) => alive && setFound({ key, indexes, meaning }));
    return () => {
      alive = false;
    };
  }, [key, verse, only]);
  const data = found?.key === key ? found : undefined;
  const pool = useMemo(() => (data && verse ? likeByIdea(data.indexes, data.meaning, near ?? undefined, verse.bookIdx, verse.chapter, verse.verse, MAX, only) : []), [data, near, verse, only]);
  return { data, pool };
}

/** «Mesma ideia»: topics, meaning and co-citation together (likeByIdea). Its data loads when it is opened. */
function IdeaList({ books, verse, only, near, about, none }: { books: BibleBook[]; verse: VerseId; only?: Only; near: Near | null; about: string; none: string }) {
  const { data, pool } = useIdea(verse, only, near);
  if (!data) return <Loading>A procurar a mesma ideia…</Loading>;
  return (
    <div className="grid gap-3">
      {data.indexes.length === 0 && <Notice tone="error">Não foi possível carregar os índices de temas: a lista não os conta.</Notice>}
      {data.meaning.length === 0 && <Notice tone="error">Não foi possível comparar o significado (servidor): a lista não o conta.</Notice>}
      <SimilarList books={books} pool={pool} by="ready" about={about} none={none} />
    </div>
  );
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

/** `by` «ready»: the pool is already in order. */
function SimilarList({ books, pool, by, about, none }: { books: BibleBook[]; pool: (Similar | Idea)[]; by: By | 'ready'; about: string; none: string }) {
  const [shown, setShown] = useState(PAGE);
  const list: (Similar | Idea)[] = useMemo(() => (by === 'ready' ? pool : rankSimilar(pool, by, MAX)), [pool, by]);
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
                    'themes' in s && s.themes.length > 0 && `tema: ${s.themes.slice(0, 3).join(', ')}`,
                    'meaning' in s && s.meaning !== undefined && `sentido próximo (${s.meaning}.º)`,
                    s.sources !== undefined && (s.sources > 0 || !('themes' in s)) && count(s.sources, 'fonte adventista', 'fontes adventistas'),
                    s.works !== undefined && !('themes' in s) && count(s.works, 'obra', 'obras'),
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
        tabs={[
          {
            id: 'ideia',
            label: 'Mesma ideia',
            content: (
              <IdeaList
                key={`${verseKey}.${only}`}
                books={books}
                verse={verse}
                only={only}
                near={near}
                about={`Versículos com a mesma ideia de ${name}: pelo menos duas destas três coisas concordam — um tema em comum (índices de Nave, Torrey e Thompson, em inglês), sentido próximo e serem citados junto por fontes adventistas. No máximo três do mesmo capítulo.`}
                none={`Nenhum versículo em que dois critérios concordem${where}.`}
              />
            ),
          },
          ...TABS.map(({ id, label, about, none }) => ({
            id: id as string,
            label,
            content: <SimilarList key={`${verseKey}.${only}`} books={books} pool={pool} by={id} about={about(name)} none={`${none}${where}.`} />,
          })),
          {
            id: 'nomes-verbos',
            label: 'Nomes e verbos',
            content: (
              <NounVerbList
                key={`${verseKey}.${only}`}
                books={books}
                verse={verse}
                only={only}
                about={`Só as palavras originais (Strong) que são nomes ou verbos em ${name}; as raras pesam mais. Não conta a tradução nem as fontes. Compara dentro do mesmo Testamento, porque o hebraico e o grego têm códigos diferentes.`}
                none={`Nenhum versículo com os mesmos nomes e verbos${where}.`}
              />
            ),
          },
        ]}
      />
    </div>
  );
}
