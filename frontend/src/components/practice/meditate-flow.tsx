import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Section } from '@/components/page';
import { TypeVerse, type TypeResult } from '@/components/practice/type-verse';
import { Button } from '@/components/ui/button';
import { loadGroups } from '@/lib/legacy';
import { KINDS, paramOf, planOf, readMeditations, saveMeditation, verseWords, type Kind, type Round } from '@/lib/meditate';
import { seedOf } from '@/lib/memorize';
import { usePageState } from '@/lib/page-state';
import { bibleFor, type Lang } from '@/lib/practice';
import { fetchNear, similarVerses, type Lexical, type Similar } from '@/lib/similar';
import { cn } from '@/lib/utils';
import { useAsync } from '@/lib/use-async';

/** What the meditation needs besides the Bible (the Strong's tables for «Parecidos» load only when that tab opens). */
export async function loadMeditateData() {
  await loadGroups(['bible', 'memoList']);
}

type Result = TypeResult & { run: number };

/** The steppers of an exercise: a number with − and +. */
function Stepper({ name, shown, value, min, max, onChange, hint = 'Alt+↑/↓' }: { hint?: string; name: string; shown: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-muted">{name}</span>
      <Button size="sm" aria-label="Menos" disabled={value <= min} onClick={() => onChange(value - 1)}>−</Button>
      <span className="tabular min-w-10 text-center font-semibold">{shown}</span>
      <Button size="sm" aria-label="Mais" disabled={value >= max} onClick={() => onChange(value + 1)}>+</Button>
      <span className="text-muted">({hint})</span>
    </div>
  );
}

export function MeditateFlow({ lang, at, text }: { lang: Lang; at: { bookIdx: number; chapterIdx: number; verseIdx: number }; text: string }) {
  const bible = bibleFor(lang);
  const words = useMemo(() => verseWords(text), [text]);
  const key = `${at.bookIdx}.${at.chapterIdx + 1}.${at.verseIdx + 1}`;
  const reference = `${bible[at.bookIdx].name} ${at.chapterIdx + 1}:${at.verseIdx + 1}`;
  const [tab, setTab] = usePageState<Kind>(`meditate-tab:${key}`, 'copiar');
  const [values, setValues] = usePageState<Partial<Record<Kind, number>>>(`meditate-values:${key}`, {});
  const [runs, setRuns] = usePageState<Partial<Record<Kind, number>>>(`meditate-runs:${key}`, {});
  const [passed, setPassed] = usePageState<Partial<Record<Kind, Result>>>(`meditate-passed:${key}`, {});
  const [similarIdx, setSimilarIdx] = usePageState(`meditate-similar:${key}`, 0);
  const [similarCount, setSimilarCount] = useState(0);
  const [stored, setStored] = useState(() => readMeditations()[key] ?? []);
  const index = Math.max(0, KINDS.findIndex((k) => k.id === tab));
  const kind = KINDS[index];
  const param = paramOf(tab, words);
  const value = param ? Math.min(param.max, Math.max(param.min, values[tab] ?? param.def)) : 0;
  const run = runs[tab] ?? 0;
  const finished = passed[tab]?.run === run;
  const plan = useMemo(() => planOf(tab, value, words, seedOf(text) + run), [tab, value, words, text, run]);

  const setValue = (v: number) => param && setValues({ ...values, [tab]: Math.min(param.max, Math.max(param.min, v)) });
  const repeat = () => setRuns({ ...runs, [tab]: run + 1 });
  const done = useCallback((r: TypeResult) => setPassed((p) => ({ ...p, [tab]: { ...r, run } })), [setPassed, tab, run]);

  // everything is done on the keyboard: Alt+←/→ change exercise, Alt+↑/↓ its number, Enter repeats a finished one
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (e.key === 'Enter' && finished && !e.altKey && tab !== 'resumo' && tab !== 'parecidos' && !(target instanceof Element && target.closest('button, a, select, [role=tab]'))) {
        e.preventDefault();
        repeat();
        return;
      }
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowRight') setTab(KINDS[Math.min(KINDS.length - 1, index + 1)].id);
      else if (e.key === 'ArrowLeft') setTab(KINDS[Math.max(0, index - 1)].id);
      else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        const up = e.key === 'ArrowUp' ? 1 : -1;
        if (param) setValue(value + up * param.step);
        else return;
      } else if ((e.key === 'PageUp' || e.key === 'PageDown') && tab === 'parecidos') {
        setSimilarIdx(Math.min(Math.max(0, similarCount - 1), Math.max(0, similarIdx + (e.key === 'PageDown' ? 1 : -1))));
      } else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, tab, finished, value, param, run, values, runs, similarIdx, similarCount]);

  const rounds: Round[] = KINDS.flatMap((k) => {
    const r = passed[k.id];
    return r && k.id !== 'resumo' ? [{ label: k.label, errors: r.errors, hints: r.hints }] : [];
  });
  const save = () => {
    saveMeditation(key, { at: new Date().toISOString(), rounds });
    window.BibleMemoList?.recordReviewForVerse(at.bookIdx, at.chapterIdx + 1, at.verseIdx + 1);
    setStored(readMeditations()[key] ?? []);
    toast.success('Meditação guardada.');
  };

  return (
    <Section className="grid gap-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-serif text-2xl font-semibold text-primary">{reference}</h2>
        <span className="tabular text-sm text-muted">{rounds.length} de {KINDS.length - 1} exercícios feitos · Alt+←/→ muda de separador</span>
      </div>
      <div role="tablist" aria-label="Exercícios de meditação" className="flex flex-wrap gap-1 rounded-xl bg-surface-2 p-1">
        {KINDS.map((k) => (
          <button
            key={k.id}
            role="tab"
            aria-selected={tab === k.id}
            onClick={() => setTab(k.id)}
            className={cn(
              'min-h-8 cursor-pointer rounded-lg px-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary',
              tab === k.id ? 'bg-surface text-primary shadow-xs' : 'text-muted hover:text-foreground',
            )}
          >
            {passed[k.id] && k.id !== 'resumo' && <span className="text-success">✓ </span>}
            {k.label}
          </button>
        ))}
      </div>
      <div>
        <h3 className="text-lg font-semibold">{kind.label}</h3>
        <p className="text-sm text-muted">{kind.why}</p>
      </div>

      {tab !== 'resumo' && tab !== 'parecidos' && (
        <div className="grid gap-3">
          {param && <Stepper name={param.name} shown={param.show(value)} value={value} min={param.min} max={param.max} onChange={(v) => setValue(Math.round(v / param.step) * param.step)} />}
          <TypeVerse key={`${tab}:${run}:${value}`} {...plan} onDone={done} />
          {finished && (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" onClick={repeat}>Repetir com outras variações (Enter)</Button>
              {index < KINDS.length - 1 && <Button onClick={() => setTab(KINDS[index + 1].id)}>Seguinte exercício (Alt+→)</Button>}
            </div>
          )}
        </div>
      )}

      {tab === 'parecidos' && (
        <Similarity lang={lang} at={at} tabWords={value} onTabWords={setValue} index={similarIdx} onIndex={setSimilarIdx} onCount={setSimilarCount} passed={passed.parecidos} onDone={(r) => setPassed((p) => ({ ...p, parecidos: { ...r, run: similarIdx } }))} />
      )}

      {tab === 'resumo' && (
        <div className="grid gap-3">
          {rounds.length === 0 && <p className="text-sm text-muted">Ainda não completou nenhum exercício. Escolha um separador e escreva o versículo.</p>}
          <ul className="grid gap-1 text-sm">
            {rounds.map((r) => (
              <li key={r.label} className="flex justify-between gap-3 rounded-lg bg-surface-2 px-3 py-1.5">
                <span>{r.label}</span>
                <span className="text-muted">{r.errors} erro(s) · {r.hints} dica(s)</span>
              </li>
            ))}
          </ul>
          <Button variant="primary" className="justify-self-start" disabled={rounds.length === 0} onClick={save}>Guardar meditação</Button>
          {stored.length > 0 && (
            <div className="grid gap-2 border-t border-border pt-3">
              <h4 className="text-sm font-semibold text-muted">Meditações anteriores neste versículo</h4>
              {stored.map((m) => (
                <div key={m.at} className="rounded-lg bg-surface-2 p-3 text-sm">
                  <p className="text-muted">
                    {new Date(m.at).toLocaleDateString('pt-PT')}
                    {m.rounds ? ` · ${m.rounds.length} exercícios, ${m.rounds.reduce((t, r) => t + r.errors, 0)} erro(s) no total` : ''}
                  </p>
                  {m.paraphrase && <p><strong>Com as minhas palavras:</strong> {m.paraphrase}</p>}
                  {m.answer && <p><strong>{m.question}</strong> {m.answer}</p>}
                  {m.prayer && <p><strong>Oração:</strong> {m.prayer}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Section>
  );
}

/** Verses with Strong's words and synonyms in common with this one; one at a time, written from the first letters. */
function Similarity({ lang, at, tabWords, onTabWords, index, onIndex, onCount, passed, onDone }: { lang: Lang; at: { bookIdx: number; chapterIdx: number; verseIdx: number }; tabWords: number; onTabWords: (n: number) => void; index: number; onIndex: (n: number) => void; onCount: (n: number) => void; passed?: Result; onDone: (r: TypeResult) => void }) {
  const state = useAsync(async () => {
    await loadGroups(['crossrefsUtils', 'greekRefs', 'hebrewRefs']);
    const bible = bibleFor(lang);
    const lex = window.CrossrefsUtils as unknown as Lexical;
    const table = (at.bookIdx < 39 ? window.BDB_VERSE_STRONGS : window.THAYER_VERSE_STRONGS) as unknown as Parameters<typeof similarVerses>[1];
    const here: [number, number, number] = [at.bookIdx, at.chapterIdx + 1, at.verseIdx + 1];
    const near = await fetchNear(here);
    return similarVerses(bible, table, lex, at.bookIdx, at.chapterIdx + 1, at.verseIdx + 1, 5, undefined, near ?? {});
  });
  const list: Similar[] = state.status === 'ready' ? state.data : [];
  useEffect(() => onCount(list.length), [list.length, onCount]);
  if (state.status === 'loading') return <p className="text-sm text-muted">A procurar versículos com palavras em comum…</p>;
  if (state.status === 'error') return <p className="text-sm text-danger">{state.error}</p>;
  if (!list.length) return <p className="text-sm text-muted">Nenhuma fonte adventista cita este versículo perto de outro (ou o servidor precisa de ser reiniciado).</p>;
  const bible = bibleFor(lang);
  const current = list[Math.min(index, list.length - 1)];
  const i = Math.min(index, list.length - 1);
  const [b, c, v] = current.ref;
  const verse = verseWords(bible[b]?.chapters[c - 1]?.[v - 1] ?? '');
  return (
    <div className="grid gap-3">
      <Stepper name="Palavras por Tab" shown={String(tabWords)} value={tabWords} min={1} max={16} onChange={onTabWords} hint="Alt+↑/↓" />
      <Stepper name="Versículo parecido" shown={`${i + 1} de ${list.length}`} value={i} min={0} max={list.length - 1} onChange={(n) => onIndex(n)} hint="Alt+PgUp/PgDn" />
      <div>
        <p className="font-serif font-semibold text-primary">{bible[b].name} {c}:{v}</p>
        <p className="text-sm text-muted">
          Strong em comum: {current.strong.slice(0, 6).join(', ')}
          {current.synonyms.length > 0 && ` · sinónimos: ${current.synonyms.slice(0, 4).map(([x, y]) => `${x} ≈ ${y}`).join(', ')}`}
        </p>
      </div>
      <TypeVerse key={`${b}.${c}.${v}:${tabWords}`} words={verse} mode="initials" tabWords={tabWords} onDone={onDone} />
      {passed && <p className="text-sm text-success">✓ Já escreveu um parecido. Alt+PgDn passa ao seguinte.</p>}
    </div>
  );
}
