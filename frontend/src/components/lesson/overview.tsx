import { CalendarDays, CheckCircle2, Info, NotebookPen, Quote, Star, HelpCircle, BookMarked, Network, Pencil, Search } from 'lucide-react';
import { useCallback, useMemo, type ReactNode } from 'react';
import { Link } from 'react-router';
import { MemoButton } from '@/components/bible/quick-tools';
import { Button } from '@/components/ui/button';
import { PracticeButton } from '@/components/study/practice';
import type { BibleBook } from '@/lib/legacy';
import { formatPassage, type Passage } from '@/lib/passage';
import { answerKey, dayRoot, passagesOfLinks, refs, dayLabel, isExtraDay, shortDay, verseCountOf, type DayInfo, type DayRead } from '@/lib/sabbath';
import { Mounted } from './legacy-study';
import { useLessonCtx } from './lesson-context';
import { Note } from './day-view';

function Card({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <h2 className="mb-3 flex items-center gap-2 font-serif text-xl font-semibold">
        <span className="text-primary" aria-hidden>{icon}</span> {title}
      </h2>
      {children}
    </section>
  );
}

const ORIGIN = (title: string) => ({ source: 'escola-sabatina', context: `Escola Sabatina — ${title}` });

/** The lesson's memory verse: the quotation of the first day, with its link and passage. */
export function goldenOf(day: DayRead, books: BibleBook[]) {
  const quote = dayRoot(day).querySelector('blockquote');
  if (!quote) return null;
  const node = quote.cloneNode(true) as HTMLElement;
  const label = node.querySelector('p');
  if (label && /verso\s+áureo/i.test(label.textContent ?? '')) label.remove();
  node.className = 'ss-golden';
  const link = quote.querySelector<HTMLAnchorElement>('a.verse');
  const passage = link ? refs().parseVerseAttr(link.getAttribute('verse') ?? '', verseCountOf(books), link.textContent ?? '')[0] : undefined;
  return { node, passage, attr: link?.getAttribute('verse') ?? null };
}

export function Overview({ infos }: { infos: Record<string, DayInfo> }) {
  const ctx = useLessonCtx();
  const { books, data, days, study, quarterly } = ctx;
  const R = refs();
  // The memory verse sits in the first day (Sabbath afternoon): its quotation, with the verse link kept.
  const firstId = data.days[0]?.id;
  const golden = useMemo(() => {
    const day = firstId ? days[firstId] : null;
    return day ? goldenOf(day, books) : null;
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [firstId && days[firstId], books]);
  const onGolden = useCallback(
    (event: MouseEvent) => {
      const a = (event.target as HTMLElement).closest<HTMLAnchorElement>('a.verse');
      if (!a || !firstId) return;
      event.preventDefault();
      const attr = a.getAttribute('verse') ?? '';
      ctx.open(R.parseVerseAttr(attr, verseCountOf(books), a.textContent ?? ''), a.textContent ?? '', attr, firstId);
    },
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
    [books, firstId, ctx.open],
  );

  const at = (p: Passage) => `book=${p.bookIdx}&chapter=${p.chapter}&verse=${p.verseStart}`;
  const allPassages = data.days.flatMap((d) => (days[d.id] ? passagesOfLinks(dayRoot(days[d.id]), books) : []));
  const egw = data.days.flatMap((d) => (infos[d.id]?.egw ?? []).map((q) => ({ ...q, day: d })));
  const intro = quarterly.introduction;

  return (
    <div className="grid gap-4">
      {golden && (
        <Card title="Verso áureo" icon={<Star className="size-5" />}>
          <Mounted node={golden.node} onClick={onGolden} className="mb-3" />
          {golden.passage && (
            <div className="flex flex-wrap items-start gap-1.5">
              <MemoButton books={books} passage={golden.passage} origin={ORIGIN(data.lesson.title)} />
              <PracticeButton passages={[golden.passage]} />
              <Button asChild size="sm" variant="soft">
                <Link to={`/praticar/memorizar?${at(golden.passage)}`}>
                  <Pencil aria-hidden /> Praticar de memória
                </Link>
              </Button>
              <Button asChild size="sm" variant="soft">
                <Link to={`/estudar/referencias?${at(golden.passage)}`}>
                  <Network aria-hidden /> Referências
                </Link>
              </Button>
            </div>
          )}
        </Card>
      )}

      <Card title="Plano da semana" icon={<CalendarDays className="size-5" />}>
        <ol className="grid gap-2">
          {data.days.map((d, n) => {
            const info = infos[d.id];
            const total = info?.questions.length ?? 0;
            const answered = info ? info.questions.filter((_, i) => (study.answers[answerKey(d.id, i)] ?? '').trim()).length : 0;
            const today = R.sameDay(d.date);
            return (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => ctx.select(d.id)}
                  className={`flex w-full min-h-12 items-center gap-3 rounded-xl border px-3 py-2 text-left hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-primary ${today ? 'border-primary bg-primary-soft' : 'border-border'}`}
                >
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-surface-2 text-sm font-semibold" aria-hidden>{n + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{d.title}</span>
                    <span className="block text-sm text-muted">
                      {isExtraDay(d) ? 'Material de apoio' : `${R.weekdayLabel(d.date)} ${shortDay(d.date).split(' ')[1]}`}
                      {today ? ' · hoje' : ''}
                      {total ? ` · ${answered}/${total} perguntas` : ''}
                    </span>
                  </span>
                  {study.read[d.id] && <CheckCircle2 className="size-5 shrink-0 text-success" aria-label="Dia estudado" />}
                </button>
              </li>
            );
          })}
        </ol>
      </Card>

      <Card title="Todos os textos bíblicos da semana" icon={<BookMarked className="size-5" />}>
        <p className="mb-3 text-sm text-muted">Toque num texto para o ler (ARC ou NVI) e abrir as referências cruzadas, o comentário adventista e as citações de Ellen G. White.</p>
        {allPassages.length === 0 ? (
          <p className="text-muted">A carregar os textos…</p>
        ) : (
          <div className="grid gap-4">
            {data.days.map((d) => {
              const list = infos[d.id]?.passages ?? [];
              const seen = new Set<string>();
              const unique = list.filter((p) => {
                const k = `${p.bookIdx}.${p.chapter}.${p.verseStart}.${p.chapterEnd}.${p.verseEnd}`;
                if (seen.has(k)) return false;
                seen.add(k);
                return true;
              });
              if (!unique.length) return null;
              return (
                <div key={d.id}>
                  <h3 className="mb-1.5 text-sm font-semibold text-muted">
                    {dayLabel(d)} — {d.title}
                  </h3>
                  <div className="flex flex-wrap items-start gap-1.5">
                    {unique.map((p) => (
                      <Button key={`${p.bookIdx}.${p.chapter}.${p.verseStart}.${p.chapterEnd}.${p.verseEnd}`} size="sm" onClick={() => ctx.open([p], formatPassage(p, books))}>
                        {formatPassage(p, books)}
                      </Button>
                    ))}
                    <PracticeButton passages={list} />
                  </div>
                </div>
              );
            })}
            <PracticeButton passages={allPassages} label="Todos os textos da semana na prática livre" />
          </div>
        )}
      </Card>

      <Card title="Perguntas da semana" icon={<HelpCircle className="size-5" />}>
        {Object.keys(infos).length === 0 ? (
          <p className="text-muted">A carregar…</p>
        ) : (
          <ol className="grid list-decimal gap-2 pl-6">
            {data.days.flatMap((d) =>
              (infos[d.id]?.questions ?? []).map((q, i) => {
                const done = (study.answers[answerKey(d.id, i)] ?? '').trim();
                return (
                  <li key={answerKey(d.id, i)}>
                    <button type="button" className={`text-left underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-primary ${done ? '' : 'font-semibold'}`} onClick={() => ctx.select(d.id, i)}>
                      {q}
                    </button>
                    <span className="text-sm text-muted"> ({dayLabel(d)}{done ? ' · respondida' : ''})</span>
                  </li>
                );
              }),
            )}
          </ol>
        )}
      </Card>

      {egw.length > 0 && (
        <Card title="Citações de Ellen G. White nesta lição" icon={<Quote className="size-5" />}>
          <div className="grid gap-4">
            {egw.map((q, i) => (
              <figure key={i}>
                <blockquote className="border-l-2 border-accent pl-3 font-serif leading-relaxed">{q.quote}</blockquote>
                <figcaption className="mt-1 pl-3 text-sm text-muted">
                  {q.book}, {q.pages} ·{' '}
                  <button type="button" className="underline underline-offset-2" onClick={() => ctx.select(q.day.id)}>
                    {dayLabel(q.day)}
                  </button>
                </figcaption>
              </figure>
            ))}
          </div>
          <Button asChild size="sm" variant="soft" className="mt-3">
            <Link to="/biblioteca?collection=prophecy">
              <Search aria-hidden /> Pesquisar no Espírito de Profecia
            </Link>
          </Button>
        </Card>
      )}

      {intro && (
        <Card title="Introdução ao trimestre" icon={<Info className="size-5" />}>
          <details>
            <summary className="cursor-pointer font-medium">{quarterly.title}</summary>
            <div className="ss-content mt-2">
              {intro
                .split(/\n{2,}/)
                .map((para) => para.trim())
                .filter((para) => para && !/^#+\s/.test(para))
                .map((para, i) => (
                  <p key={i} className={/^_.*_$/.test(para) ? 'text-sm text-muted' : undefined}>
                    {para.replace(/^_|_$/g, '')}
                  </p>
                ))}
            </div>
          </details>
        </Card>
      )}

      <Card title="Notas da semana e preparação da classe" icon={<NotebookPen className="size-5" />}>
        <Note value={study.general} placeholder="Ideia central, aplicação pessoal, perguntas para discutir no sábado…" rows={6} label="Notas da semana" onSave={ctx.saveGeneral} />
        <p className="mt-2 text-sm text-muted">As respostas e notas ficam guardadas apenas neste navegador. Use «Exportar estudo» para as guardar num ficheiro.</p>
      </Card>
    </div>
  );
}
