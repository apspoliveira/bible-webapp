import { ChevronLeft, ChevronRight, PlaySquare, Search } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/field';
import { Notice } from '@/components/page';
import { PracticeButton } from '@/components/study/practice';
import { passageFromKey, passageFromRef } from '@/lib/passage';
import { answerKey, dayRoot, passagesOfLinks, questionsOf, readJson, refs, shortDay, verseCountOf, writeJson, PREFS_KEY } from '@/lib/sabbath';
import { NextSteps } from '@/components/study/next-steps';
import { DayVideos } from './day-videos';
import { goldenOf } from './overview';
import { Mounted } from './legacy-study';
import { ParagraphPortals, useParagraphBible, WeightsEditor } from './paragraph-bible';
import { useLessonCtx } from './lesson-context';

const EMPTY = document.createElement('div');

export function Note({ value, placeholder, rows, label, onSave }: { value: string; placeholder: string; rows: number; label: string; onSave: (v: string) => void }) {
  const [text, setText] = useState(value);
  return (
    <textarea
      className="ss-answer-box"
      rows={rows}
      value={text}
      placeholder={placeholder}
      aria-label={label}
      onChange={(e) => {
        setText(e.target.value);
        onSave(e.target.value);
      }}
    />
  );
}

/** «Textos bíblicos para cada parágrafo»: two switches kept between visits, the weights of the search and what it is doing. */
function ParagraphBar({ on, open, status, onChange, onOpen }: { on: boolean; open: boolean; status: string; onChange: () => void; onOpen: (v: boolean) => void }) {
  const set = (patch: Record<string, boolean>) => {
    writeJson(PREFS_KEY, { ...readJson(PREFS_KEY, {}), ...patch });
    onChange();
  };
  return (
    <div className="ss-para-bar mb-4 grid gap-2">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium">
        <label className="inline-flex min-h-8 items-center gap-2">
          <Checkbox checked={on} onChange={(e) => set({ paragraphBible: e.target.checked })} /> Textos bíblicos para cada parágrafo
        </label>
        <label className="inline-flex min-h-8 items-center gap-2">
          <Checkbox
            checked={open}
            onChange={(e) => {
              writeJson(PREFS_KEY, { ...readJson(PREFS_KEY, {}), paragraphBibleOpen: e.target.checked });
              onOpen(e.target.checked);
            }}
          />{' '}
          mostrar abertos
        </label>
      </div>
      {on ? (
        <>
          <WeightsEditor onChange={onChange} />
          {status && <p className="text-sm text-muted" role="status">{status}</p>}
        </>
      ) : (
        <p className="text-sm text-muted">Ligue para ver, debaixo de cada parágrafo, os textos da Bíblia que o fundamentam.</p>
      )}
    </div>
  );
}

export function DayView({ dayId, onParagraphEngine }: { dayId: string; onParagraphEngine: (engine: unknown) => void }) {
  const ctx = useLessonCtx();
  const { books, data, days, study } = ctx;
  const meta = data.days.find((d) => d.id === dayId)!;
  const day = days[dayId];
  const [version, setVersion] = useState(0);
  const [openAll, setOpenAll] = useState(() => !!readJson<{ paragraphBibleOpen?: boolean }>(PREFS_KEY, {}).paragraphBibleOpen);
  const R = refs();

  // The text of the day: cleaned HTML plus a slot after each question for the answer (React portals fill them).
  const dom = useMemo(() => {
    if (!day) return null;
    const root = dayRoot(day);
    const slots = questionsOf(root).map((p) => {
      p.classList.add('ss-question');
      const slot = document.createElement('div');
      slot.className = 'ss-answer';
      p.insertAdjacentElement('afterend', slot);
      return slot;
    });
    // under each paragraph (and under its answer box) goes the block of Bible texts found for it
    const paras = window.SabbathStudy!.lessonParagraphs(root).map((node) => {
      const slot = document.createElement('div');
      const next = node.nextElementSibling;
      (next && next.classList.contains('ss-answer') ? next : node).insertAdjacentElement('afterend', slot);
      return { node, slot };
    });
    return { root, slots, paras };
    // `version` rebuilds the text when the paragraph switches change
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [day, version]);

  const cited = useMemo(() => (dom ? passagesOfLinks(dom.root, books) : []), [dom, books]);

  // the book the day quotes most (for its quiz), and the memory verse of the week (in the first day)
  const mainBook = useMemo(() => {
    const count = new Map<number, number>();
    for (const p of cited) count.set(p.bookIdx, (count.get(p.bookIdx) ?? 0) + 1);
    return [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
  }, [cited]);
  const first = days[data.days[0]?.id];
  const golden = useMemo(() => (first ? goldenOf(first, books)?.passage : undefined), [first, books]);

  const onClick = useCallback(
    (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      const verse = target.closest<HTMLAnchorElement>('a.verse');
      if (verse) {
        event.preventDefault();
        const attr = verse.getAttribute('verse') ?? '';
        ctx.open(R.parseVerseAttr(attr, verseCountOf(books), verse.textContent ?? ''), verse.textContent ?? '', attr, dayId);
        return;
      }
      // a reference produced by the paragraph search: its own study opens
      const ref = target.closest<HTMLAnchorElement>('a.ref');
      if (!ref) return;
      event.preventDefault();
      event.stopPropagation();
      const p = passageFromKey(ref.dataset.passage) ?? passageFromRef(ref.dataset.ref);
      document.getElementById('refCard')?.classList.add('hidden');
      if (p) ctx.open([p], undefined, null, null, true);
    },
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- `ctx.open` is stable enough for a click
    [books, dayId, ctx.open],
  );

  const on = readJson<{ paragraphBible?: boolean }>(PREFS_KEY, {}).paragraphBible !== false;
  const found = useParagraphBible(dom?.root ?? EMPTY, dom?.paras ?? [], on && !!dom, onParagraphEngine as never);

  const pos = data.days.indexOf(meta);
  const head = (
    <header className="mb-4">
      <p className="text-sm font-medium uppercase tracking-wide text-primary">
        {R.weekdayLabel(meta.date)}, {R.parseDate(meta.date)?.toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' }) ?? meta.date}
      </p>
      <h2 className="display text-2xl">{meta.title}</h2>
    </header>
  );

  if (!dom) {
    return (
      <article className="ss-day rounded-2xl border border-border bg-surface p-4 sm:p-6">
        {head}
        {ctx.dayErrors[dayId] ? (
          <Notice tone="error" onRetry={() => ctx.retryDay(dayId)}>
            Não foi possível obter o texto deste dia. Verifique a ligação à Internet.
          </Notice>
        ) : (
          <Notice>A carregar o texto deste dia…</Notice>
        )}
      </article>
    );
  }

  const read = !!study.read[dayId];
  return (
    <article className="ss-day rounded-2xl border border-border bg-surface p-4 sm:p-6">
      {head}
      <ParagraphBar on={on} open={openAll} status={found.status} onChange={() => setVersion((v) => v + 1)} onOpen={setOpenAll} />
      <Mounted node={dom.root} onClick={onClick} />
      <ParagraphPortals blocks={found.blocks} open={openAll} books={books} />
      {dom.slots.map((slot, i) =>
        createPortal(
          <Note
            key={answerKey(dayId, i)}
            value={study.answers[answerKey(dayId, i)] ?? ''}
            placeholder="A sua resposta…"
            rows={3}
            label={`Resposta à pergunta ${i + 1}`}
            onSave={(v) => ctx.saveAnswer(dayId, i, v)}
          />,
          slot,
          answerKey(dayId, i),
        ),
      )}

      <div className="mt-6 grid gap-2 rounded-xl bg-surface-2 p-3">
        <p className="text-sm text-muted">
          Toque em qualquer texto bíblico acima para o estudar ao pormenor (original, referências, temas, dicionários, comentário, biblioteca), ou analise o dia inteiro:
        </p>
        <div className="flex flex-wrap items-start gap-2">
          <Button variant="soft" size="sm" onClick={() => ctx.select('deep', null, dayId)}>
            <Search aria-hidden /> Estudo exaustivo deste dia
          </Button>
        </div>
      </div>

      <section className="mt-6" aria-labelledby={`vid-${dayId}`}>
        <h3 id={`vid-${dayId}`} className="flex items-center gap-2 font-semibold">
          <PlaySquare className="size-4 text-danger" aria-hidden /> Vídeos e áudios que citam versículos deste dia
        </h3>
        <p className="mb-2 mt-1 text-sm text-muted">
          Transcrições importadas (YouTube, AudioVerse, 3ABN, Amara, podcasts, Internet Archive) que citam os textos deste dia (verde), os textos encontrados para os seus parágrafos (amarelo) ou as suas referências TSK (azul). ▶ abre o vídeo ou o áudio nesse momento.
        </p>
        <DayVideos books={books} label={shortDay(meta.date)} passages={cited} root={dom.root} />
      </section>

      <section className="mt-6">
        <h3 className="mb-2 font-semibold">Notas do dia</h3>
        <Note
          key={dayId}
          value={study.notes[dayId] ?? ''}
          placeholder="Descobertas, aplicações, perguntas para a classe…"
          rows={4}
          label="Notas do dia"
          onSave={(v) => ctx.saveNote(dayId, v)}
        />
      </section>

      <NextSteps books={books} bookIdx={mainBook} memoryVerse={golden}>
        {cited.length > 0 && <PracticeButton passages={cited} label="Praticar os textos do dia" />}
      </NextSteps>

      <footer className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <label className="inline-flex min-h-10 items-center gap-2 text-sm font-medium">
          <Checkbox checked={read} onChange={(e) => ctx.setRead(dayId, e.target.checked)} /> Dia estudado
        </label>
        <div className="flex gap-2">
          {pos > 0 && (
            <Button size="sm" onClick={() => ctx.select(data.days[pos - 1].id)}>
              <ChevronLeft aria-hidden /> {shortDay(data.days[pos - 1].date)}
            </Button>
          )}
          {pos < data.days.length - 1 && (
            <Button
              variant="primary"
              size="sm"
              title="Marcar este dia como estudado e avançar"
              onClick={() => {
                if (!read) ctx.setRead(dayId, true);
                ctx.select(data.days[pos + 1].id);
              }}
            >
              {shortDay(data.days[pos + 1].date)} <ChevronRight aria-hidden />
            </Button>
          )}
        </div>
      </footer>
    </article>
  );
}
