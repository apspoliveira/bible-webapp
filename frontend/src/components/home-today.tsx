// The practical half of the home page: where the person stopped and what is due for review today.
import { ArrowRight, BookOpen, Library, Pencil, RotateCcw, Zap } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { loadGroups, TSK_STORAGE_KEY, type BibleBook } from '@/lib/legacy';
import { collectionOf, readerUrl, recentReading } from '@/lib/library';
import { routeForLegacyHref } from '@/lib/routes';
import { useAsync } from '@/lib/use-async';
import { formatNumber } from '@/lib/utils';

const PRACTICE_KEY = 'biblePracticeState';
const BIBLE_KEY = 'bibleStudy.last.v1';
const DAY = 86_400_000;
/** Days to wait after the 1st, 2nd, 3rd… review before a verse is due again. */
const INTERVALS = [1, 2, 4, 7, 15, 30, 60];
const SHOWN = 4;

function stored<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') as T | null;
  } catch {
    return null;
  }
}

interface MemoItem {
  key: string;
  bookIdx: number;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  reference: string;
  lastReviewedAt: number | null;
  reviewCount: number;
  mastered: boolean;
}

function due(item: MemoItem, now: number) {
  if (item.mastered) return false;
  if (!item.lastReviewedAt) return true;
  return now - item.lastReviewedAt >= INTERVALS[Math.min(Math.max(item.reviewCount, 1), INTERVALS.length) - 1] * DAY;
}

export function HomeToday() {
  const state = useAsync(() => loadGroups(['bible', 'memoList', 'studyBooks', 'libraryGroups']).then(() => window.BIBLE_PT as BibleBook[]));
  const [now] = useState(() => Date.now());
  const books = state.status === 'ready' ? state.data : null;
  const list = books ? (window.BibleMemoList!.getAll() as MemoItem[]) : [];
  const review = list.filter((i) => due(i, now)).sort((a, b) => (a.lastReviewedAt ?? 0) - (b.lastReviewedAt ?? 0));

  const bible = stored<{ book: number; chapter: number }>(BIBLE_KEY);
  const practice = stored<{ bookIdx: number; chapterIdx: number; verseIdx: number }>(PRACTICE_KEY);
  const marathon = stored<{ mastered?: unknown[] }>(TSK_STORAGE_KEY)?.mastered?.length ?? 0;

  const resume = [
    bible && books?.[bible.book] && { to: `/estudar/biblia?book=${bible.book}&chapter=${bible.chapter}`, icon: BookOpen, title: 'Ler e estudar', text: `${books[bible.book].name} ${bible.chapter}` },
    practice && books?.[practice.bookIdx] && {
      to: `/praticar/memorizar?book=${practice.bookIdx}&chapter=${practice.chapterIdx + 1}&verse=${practice.verseIdx + 1}`,
      icon: Pencil,
      title: 'Praticar',
      text: `${books[practice.bookIdx].name} ${practice.chapterIdx + 1}:${practice.verseIdx + 1}`,
    },
    ...recentReading(1).map((r) => ({
      to: readerUrl(collectionOf(r.id), r.id),
      icon: Library,
      title: 'Biblioteca',
      text: r.sectionTitle ? `${r.title} · ${r.sectionTitle}` : r.title,
    })),
    marathon > 0 && { to: '/praticar/maratona-tsk', icon: Zap, title: 'Maratona TSK', text: `${formatNumber(marathon)} passagens memorizadas` },
  ].filter((x): x is Exclude<typeof x, false | null | undefined | 0> => !!x);

  // first visit: nothing read, nothing saved. One next step instead of two empty boxes.
  if (books && !resume.length && !list.length) {
    return (
      <section aria-labelledby="start-title" className="mt-5 rounded-2xl border border-border bg-surface p-4 sm:mt-6 sm:p-5">
        <h2 id="start-title" className="font-serif text-xl font-semibold">Comece por um versículo</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Abra João 3:16: o texto, as referências, o comentário e os vídeos aparecem juntos. Se o guardar com «Memorizar», volta aqui no dia de o rever.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
          <Button asChild>
            <Link to="/estudar/biblia?book=42&chapter=3&verse=16"><BookOpen aria-hidden /> Estudar João 3:16</Link>
          </Button>
          <Link className="text-sm font-medium text-primary underline" to="/praticar/memorizar?book=42&chapter=3&verse=16">Praticar em vez de ler</Link>
        </div>
      </section>
    );
  }

  return (
    <div className="mt-5 grid grid-cols-1 gap-4 sm:mt-6 lg:grid-cols-2">
      <section aria-labelledby="resume-title" className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
        <h2 id="resume-title" className="font-serif text-xl font-semibold">Continuar onde ficou</h2>
        {!books ? (
          <p className="mt-2 text-sm text-muted">A carregar…</p>
        ) : resume.length ? (
          <ul className="mt-2 divide-y divide-border">
            {resume.map((r) => (
              <li key={r.to}>
                <Link to={r.to} className="group flex min-h-12 items-center gap-3 py-2">
                  <r.icon className="size-5 shrink-0 text-primary" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm text-muted">{r.title}</span>
                    <span className="block truncate font-medium group-hover:text-primary">{r.text}</span>
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-primary" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted">Ainda não há nada começado. <Link className="font-medium text-primary underline" to="/estudar/biblia">Abra a Bíblia</Link> ou <Link className="font-medium text-primary underline" to="/praticar/memorizar">comece a praticar</Link>.</p>
        )}
      </section>

      <section aria-labelledby="review-title" className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
        <h2 id="review-title" className="flex items-center gap-2 font-serif text-xl font-semibold">
          <RotateCcw className="size-5 text-accent" aria-hidden /> Para rever hoje{review.length ? ` (${formatNumber(review.length)})` : ''}
        </h2>
        {!books ? (
          <p className="mt-2 text-sm text-muted">A carregar…</p>
        ) : review.length ? (
          <ul className="mt-2 divide-y divide-border">
            {review.slice(0, SHOWN).map((i) => (
              <li key={i.key} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{i.reference || `${books[i.bookIdx]?.name} ${i.chapter}:${i.verseStart}`}</span>
                  <span className="block truncate text-sm text-muted">{books[i.bookIdx]?.chapters[i.chapter - 1]?.[i.verseStart - 1]}</span>
                </span>
                <Button asChild size="sm">
                  <Link to={routeForLegacyHref(window.BibleMemoList!.practiceUrl(i.bookIdx, i.chapter, i.verseStart)) ?? '/praticar/memorizar'}>
                    <Pencil aria-hidden /> Praticar
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted">{list.length ? 'Está tudo revisto por hoje.' : 'Abra um versículo e toque em «Memorizar»: volta aqui no dia de o rever.'}</p>
        )}
        {list.length > 0 && (
          <Button asChild variant="soft" size="sm" className="mt-3">
            <Link to={routeForLegacyHref('index.html?tab=memo') ?? '/praticar/memorizar'}>Ver a lista toda ({formatNumber(list.length)})</Link>
          </Button>
        )}
      </section>
    </div>
  );
}
