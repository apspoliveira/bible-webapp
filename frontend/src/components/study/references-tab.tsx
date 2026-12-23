import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Network } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Loading, Notice } from '@/components/page';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { versesOf, type Passage } from '@/lib/passage';
import { summariseTsk, loadData, type TskEntry } from '@/lib/study-data';
import { Entry } from './entry';
import { PracticeButton } from './practice';
import { StudyLink } from './ref-text';

const tskPassage = (e: TskEntry): Passage => ({ bookIdx: e.ref[0], chapter: e.ref[1], verseStart: e.ref[2], chapterEnd: e.ref[1], verseEnd: e.ref[3] });

const PAGE = 40;

function RefList({ entries, counts }: { entries: TskEntry[]; counts?: number[] }) {
  return (
    <ul className="grid gap-1.5">
      {entries.map((e, i) => (
        <li key={e.ref.join('.')} className="line-clamp-3 text-sm">
          <StudyLink className="font-medium text-primary underline" to={e.ref.join('.')}>{e.name}</StudyLink>
          {counts && <span className="ml-1.5 rounded-full bg-accent-soft px-2 text-sm font-semibold">{counts[i]}×</span>}
          <span className="text-muted"> — {e.text}</span>
        </li>
      ))}
    </ul>
  );
}

/** Referências cruzadas: the TSK (Treasury of Scripture Knowledge) targets of each verse, the most cited first. */
export function ReferencesTab({ books, passage: p }: { books: BibleBook[]; passage: Passage }) {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [shown, setShown] = useState(PAGE);
  useEffect(() => {
    let alive = true;
    loadGroups(['tskCode'])
      .then(() => loadData(['tsk']))
      .then((ok) => alive && setState(ok && window.TskLookup ? 'ready' : 'error'), () => alive && setState('error'));
    return () => {
      alive = false;
    };
  }, []);
  const verses = useMemo(() => versesOf(books, p), [books, p]);
  const perVerse = useMemo(() => (state === 'ready' ? verses.map((v) => window.TskLookup!.getEntries(v.bookIdx, v.chapter, v.verse)) : []), [state, verses]);
  const summary = useMemo(() => summariseTsk(perVerse), [perVerse]);
  const multi = p.chapterEnd !== p.chapter;
  const explorer = `/estudar/referencias?book=${p.bookIdx}&chapter=${p.chapter}&verse=${p.verseStart}`;

  return (
    <div className="grid gap-3">
      <Button asChild size="sm" className="justify-self-start">
        <Link to={explorer}>
          <Network aria-hidden /> Explorador com todas as fontes
        </Link>
      </Button>
      {state === 'loading' && <Loading>A carregar o Tesouro do Conhecimento Bíblico (TSK)…</Loading>}
      {state === 'error' && <Notice tone="error">Não foi possível carregar o TSK.</Notice>}
      {state === 'ready' && (
        <>
          <p className="text-sm text-muted">
            {summary.all.length} referências cruzadas TSK para {verses.length} {verses.length === 1 ? 'versículo' : 'versículos'}.
          </p>
          <PracticeButton passages={summary.all.map(tskPassage)} label="Prática livre com todas as referências TSK" />
          {summary.strong.length > 0 && (
            <section className="grid gap-1.5">
              <h4 className="text-base font-semibold">Mais citadas nesta passagem</h4>
              <RefList entries={summary.strong.slice(0, 25).map((x) => x.entry)} counts={summary.strong.slice(0, 25).map((x) => x.count)} />
              <PracticeButton quiet passages={summary.strong.slice(0, 25).map((x) => tskPassage(x.entry))} label="Prática livre com as mais citadas" />
            </section>
          )}
          <section className="grid gap-1.5">
            <h4 className="text-base font-semibold">Por versículo</h4>
            {verses.slice(0, shown).map((v, i) => (
              <Entry key={`${v.chapter}:${v.verse}`} defaultOpen={verses.length <= 3} name={`v. ${multi ? `${v.chapter}:` : ''}${v.verse} — ${perVerse[i].length} referências`}>
                <RefList entries={perVerse[i]} />
                <PracticeButton quiet passages={perVerse[i].map(tskPassage)} label="Prática livre com as referências deste versículo" />
              </Entry>
            ))}
            {shown < verses.length && (
              <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => setShown((n) => n + PAGE)}>
                Mostrar mais {Math.min(PAGE, verses.length - shown)} de {verses.length - shown}
              </Button>
            )}
          </section>
        </>
      )}
    </div>
  );
}
