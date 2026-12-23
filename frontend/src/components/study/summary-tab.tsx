import { ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { verseText, versesOf, type Passage } from '@/lib/passage';
import { commentaryDoc } from '@/lib/study-data';
import { COLLECTIONS, bookHref, bySubstance, fetchCounts, fetchLibraryVerses, plural, hitSubstance, verseKeys, type LibraryBook } from '@/lib/study-library';
import { applyWindow, fetchVideos, filterAndSort, limitsOf, originText, readMinutes, transcriptHref, type VideoResults } from '@/lib/study-media';
import { RefText, StudyLink, TranslatedText } from './ref-text';
import { PracticeButton } from './practice';
import { useIdea, useSimilarPool } from './similar-tab';

const TOP = 3;
/** Words of its own a paragraph needs to say something about the verse. */
const EXPLAINS = 30;

type Open = (group: string, section: string) => void;

function Block({ title, more, onMore, children }: { title: string; more: string; onMore: () => void; children: ReactNode }) {
  return (
    <section aria-label={title} className="grid min-w-0 gap-1.5 rounded-xl border border-border bg-surface p-3 [overflow-wrap:anywhere]">
      <h3 className="font-serif text-base font-semibold">{title}</h3>
      {children}
      <Button variant="ghost" size="sm" className="-mx-2 justify-self-start px-2 text-primary" onClick={onMore}>
        {more} <ChevronRight aria-hidden />
      </Button>
    </section>
  );
}

const Waiting = () => <p className="text-sm text-muted">A procurar…</p>;
const Nothing = ({ children }: { children: ReactNode }) => <p className="text-sm text-muted">{children}</p>;

/** The first note of the Adventist Bible Commentary on the passage; nothing when the commentary is not installed. */
function Comment({ passage: p, books, onOpen }: { books: BibleBook[]; passage: Passage; onOpen: Open }) {
  const [note, setNote] = useState<{ text: string; id: string } | null>();
  useEffect(() => {
    let alive = true;
    loadGroups(['commentaryBooks', 'lexiconCode'])
      .then(() => {
        const id = window.COMMENTARY_BOOK_IDS?.[p.bookIdx] ?? '';
        return commentaryDoc(id).then((doc) => {
          const verse = versesOf(books, p).find((v) => (doc.entries[v.chapter]?.[v.verse] ?? []).length);
          const text = verse ? (doc.entries[verse.chapter][verse.verse][0].paragraphs?.[0] ?? '') : '';
          if (alive) setNote({ text, id: `${id}:${verse?.chapter}:${verse?.verse}` });
        });
      })
      .catch(() => alive && setNote(null));
    return () => {
      alive = false;
    };
  }, [books, p]);
  if (note === null) return null;
  return (
    <Block title="Comentário adventista" more="Ver o comentário" onMore={() => onOpen('g-text', 'comm')}>
      {note === undefined ? <Waiting /> : note.text ? <div className="line-clamp-6 text-sm"><TranslatedText text={note.text} cacheKey={`sdabc-first:${note.id}`} /></div> : <Nothing>Sem notas para este texto.</Nothing>}
    </Block>
  );
}

function Similar({ books, passage: p, onOpen }: { books: BibleBook[]; passage: Passage; onOpen: Open }) {
  const verse = useMemo(() => versesOf(books, p)[0], [books, p]);
  const { near, loading } = useSimilarPool(books, verse);
  const { data, pool } = useIdea(verse, undefined, near);
  // here only other chapters: the neighbours are one arrow away
  const list = pool.filter((s) => s.ref[0] !== verse.bookIdx || s.ref[1] !== verse.chapter).slice(0, TOP);
  return (
    <Block title="Mesma ideia" more="Ver todos os parecidos" onMore={() => onOpen('g-links', 'similar')}>
      {loading || !data ? (
        <Waiting />
      ) : !list.length ? (
        <Nothing>Nenhum versículo em que dois critérios concordem.</Nothing>
      ) : (
        <ul className="grid gap-1.5">
          {list.map((s) => (
            <li key={s.ref.join('.')} className="line-clamp-3 text-sm">
              <StudyLink className="font-medium text-primary underline" to={s.ref.join('.')}>{books[s.ref[0]].name} {s.ref[1]}:{s.ref[2]}</StudyLink>
              <span className="text-muted"> — {verseText(books, s.ref[0], s.ref[1], s.ref[2])}</span>
            </li>
          ))}
        </ul>
      )}
    </Block>
  );
}

function Cited({ books, passage: p, onOpen }: { books: BibleBook[]; passage: Passage; onOpen: Open }) {
  const keys = useMemo(() => verseKeys(versesOf(books, p)), [books, p]);
  const [counts, setCounts] = useState<Record<string, number>>();
  const [egw, setEgw] = useState<LibraryBook[]>([]);
  const [kjv, setKjv] = useState(() => !!window.BIBLE_KJV);
  useEffect(() => {
    let alive = true;
    loadGroups(['kjv']).then(() => alive && setKjv(true), () => undefined); // to know what English paragraphs only quote
    void fetchCounts(keys).then((found) => alive && setCounts(found));
    fetchLibraryVerses('prophecy', keys).then((d) => alive && setEgw(d.books), () => undefined);
    return () => {
      alive = false;
    };
  }, [keys]);
  // a paragraph in Portuguese or Spanish if there is one that explains; otherwise English, translated
  const best = useMemo(() => {
    const measure = (hit: LibraryBook['hits'][number]) => hitSubstance(books, p, hit);
    const sorted = bySubstance(egw, measure);
    return sorted.find((b) => b.language !== 'eng' && b.hits[0] && measure(b.hits[0]) >= EXPLAINS) ?? sorted[0];
  }, [egw, books, p, kjv]); // oxlint-disable-line react/exhaustive-effect-dependencies, react-hooks/exhaustive-deps -- kjv changes what counts as quoted
  const found = COLLECTIONS.filter((spec) => counts?.[spec.id]);
  return (
    <Block title="Livros e revistas que o citam" more="Ver a biblioteca" onMore={() => onOpen('g-library', found[0]?.id ?? 'egw')}>
      {!counts ? (
        <Waiting />
      ) : !found.length ? (
        <Nothing>Nada na biblioteca cita este texto.</Nothing>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {found.map((spec) => (
            <Button key={spec.id} variant="soft" size="sm" onClick={() => onOpen('g-library', spec.id)}>
              {spec.label} ({counts[spec.id]})
            </Button>
          ))}
        </div>
      )}
      {best?.hits[0] && (
        <figure className="grid gap-1 text-sm">
          <blockquote className="line-clamp-5 border-l-2 border-accent pl-3">
            {best.language === 'eng' ? <TranslatedText text={best.hits[0].text} /> : <RefText text={best.hits[0].text} />}
          </blockquote>
          <figcaption className="text-muted">
            Ellen G. White, <Link className="text-primary underline" to={bookHref('prophecy', best.id, best.hits[0].line)}><cite>{best.title}</cite></Link>
          </figcaption>
        </figure>
      )}
    </Block>
  );
}

function Videos({ books, passage: p, onOpen }: { books: BibleBook[]; passage: Passage; onOpen: Open }) {
  const own = useMemo(() => new Set(verseKeys(versesOf(books, p))), [books, p]);
  const [data, setData] = useState<VideoResults | 'loading' | 'error'>('loading');
  const limits = useMemo(() => limitsOf(readMinutes()), []);
  useEffect(() => {
    let alive = true;
    fetchVideos([...own], { window: Math.max(limits.before, limits.after, 1), type: '', group: '', platform: '' }).then(
      (d) => alive && setData(d),
      () => alive && setData('error'),
    );
    return () => {
      alive = false;
    };
  }, [own, limits]);
  const list = typeof data === 'object' ? filterAndSort(applyWindow(data.videos, own, limits), '', 'near').slice(0, TOP) : [];
  return (
    <Block title="Vídeos e áudios" more={typeof data === 'object' && data.total ? `Ver ${plural(data.total, 'pregação', 'pregações')}` : 'Ver vídeos e áudios'} onMore={() => onOpen('g-library', 'yt')}>
      {data === 'loading' ? (
        <Waiting />
      ) : data === 'error' ? (
        <Nothing>Não foi possível procurar.</Nothing>
      ) : !list.length ? (
        <Nothing>Nenhuma pregação cita este texto.</Nothing>
      ) : (
        <ul className="grid gap-1.5 text-sm">
          {list.map((v) => (
            <li key={v.id}>
              <Link className="font-medium text-primary underline" to={transcriptHref(v.id)}>{v.title}</Link>
              <span className="block text-muted">{originText(v)}</span>
            </li>
          ))}
        </ul>
      )}
    </Block>
  );
}

/** «Resumo»: the essential of each group on one screen, each with the way to see it all. */
export function SummaryTab({ books, passage, onOpen }: { books: BibleBook[]; passage: Passage; onOpen: Open }) {
  const verses = useMemo(() => versesOf(books, passage), [books, passage]);
  // the similar verses are costly to work out: let the panel appear first
  const [later, setLater] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLater(true), 150);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className="grid gap-3">
      <Block title="Texto" more="Ver versões e contexto" onMore={() => onOpen('g-text', 'bible')}>
        <p className="reading-text line-clamp-6 font-serif">
          {verses.slice(0, 6).map((v) => (
            <span key={`${v.chapter}.${v.verse}`}>
              <sup className="mr-1 text-muted">{v.verse}</sup>
              {verseText(books, v.bookIdx, v.chapter, v.verse)}{' '}
            </span>
          ))}
        </p>
        <PracticeButton className="justify-self-start" passages={[passage]} short />
      </Block>
      <Comment books={books} passage={passage} onOpen={onOpen} />
      {later && <Similar books={books} passage={passage} onOpen={onOpen} />}
      <Cited books={books} passage={passage} onOpen={onOpen} />
      <Videos books={books} passage={passage} onOpen={onOpen} />
    </div>
  );
}
