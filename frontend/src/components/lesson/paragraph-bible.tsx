import { sanitizeHtml } from '@/lib/sanitize';
import { BookOpen } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import { PracticeButton } from '@/components/study/practice';
import type { BibleBook } from '@/lib/legacy';
import { formatPassage, type Passage } from '@/lib/passage';
import { plural } from '@/lib/study-library';
import { readJson } from '@/lib/sabbath';
import { cn } from '@/lib/utils';
import { useLessonCtx } from './lesson-context';

/** What the paragraph search (sabbath-school-study.js) gives for one paragraph: a verse, why it was chosen and how it scored. */
export interface ParaResult {
  passage: Passage;
  text: string;
  matched: string[];
  badges: { kind: string; label: string }[];
  sentence?: string;
  weighted?: number;
  rank?: number;
  metrics?: { colored: number; divine: number; synonyms: number; synonymPairs: { source: string; target: string }[]; strong: number; links: number };
}
export interface ParaEngine {
  forParagraph(info: unknown, n: number): ParaResult[];
}

const BADGE: Record<string, string> = {
  quote: 'bg-success-soft text-success',
  tsk: 'bg-primary-soft text-primary',
  sem: 'bg-primary-soft text-primary',
  knn: 'border border-border text-muted',
  co: 'bg-surface-2 text-muted',
};

/** «1.º · pontuação 2,41 · 3 palavras coloridas · …» (as in the cross-references list). */
export function metricsLine(r: ParaResult): string {
  const m = r.metrics;
  if (!m) return '';
  const parts = [`${r.rank}.º`, `pontuação ${(r.weighted || 0).toLocaleString('pt-PT', { maximumFractionDigits: 2 })}`];
  if (m.colored) parts.push(plural(m.colored, 'palavra colorida', 'palavras coloridas'));
  if (m.divine) parts.push(plural(m.divine, 'termo divino', 'termos divinos'));
  if (m.synonyms) parts.push(`${plural(m.synonyms, 'sinónimo', 'sinónimos')} (${m.synonymPairs.slice(0, 3).map((p) => `${p.source}→${p.target}`).join(', ')})`);
  if (m.strong) parts.push(plural(m.strong, 'código Strong', 'códigos Strong'));
  if (m.links) parts.push(plural(m.links, 'ligação na rede', 'ligações na rede'));
  return parts.join(' · ');
}

const FIELDS = [
  ['coloredWord', 'Palavras coloridas'],
  ['divineTerm', 'Termos divinos'],
  ['synonym', 'Sinónimos'],
  ['strong', "Códigos Strong's"],
  ['incoming', 'Ligações na rede'],
] as const;

/** The five weights of the paragraph search; `onChange` runs after a change is saved. */
export function WeightsEditor({ onChange }: { onChange: () => void }) {
  const S = window.SabbathStudy!;
  const CU = window.CrossrefsUtils as { normalizeWeights(w: unknown): Record<string, number> } | undefined;
  const [w, setW] = useState<Record<string, number>>(() => S.getWeights());
  const fromCrossrefs = readJson<Record<string, number> | null>('crossrefsWeights.v1', null);
  const save = (next: Record<string, number>) => {
    const clean = CU ? CU.normalizeWeights(next) : next;
    setW(clean);
    S.setWeights(clean);
    onChange();
  };
  return (
    <details className="ss-weights text-sm">
      <summary className="cursor-pointer">Pesos das valorizações (como nas referências cruzadas)</summary>
      <div className="mt-2 flex flex-wrap items-end gap-2">
        {FIELDS.map(([key, label]) => (
          <label key={key} className="grid gap-1">
            <span>{label}</span>
            <input
              type="number"
              min={0}
              max={50}
              step={0.5}
              defaultValue={w[key]}
              key={`${key}-${w[key]}`}
              className="h-10 w-24 rounded-lg border border-[var(--control-border)] bg-surface px-2"
              onBlur={(e) => e.target.value !== String(w[key]) && save({ ...w, [key]: Number(e.target.value) })}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            />
          </label>
        ))}
        <Button size="sm" variant="soft" onClick={() => save({ ...S.defaultWeights })}>Repor (3 · 1 · 4 · 5 · 1)</Button>
        {fromCrossrefs && <Button size="sm" variant="soft" onClick={() => save({ ...fromCrossrefs })}>Usar os das referências cruzadas</Button>}
      </div>
      <p className="mt-2 text-muted">
        Para cada parágrafo juntam-se até {S.pool} candidatos (semelhança de conteúdo, TSK dos textos citados, dicionário). Ficam os mais bem classificados por: palavras coloridas e termos divinos por palavra de conteúdo, sinónimos das palavras do parágrafo, códigos Strong em comum com os textos citados (ou, sem citações, com os textos do dia) e ligações na rede, cada um multiplicado pelo seu peso.
      </p>
    </details>
  );
}

/** «N textos bíblicos sobre este parágrafo»: the verses found for one paragraph, as a block under it. */
export function ParagraphBlock({ results, open, books }: { results: ParaResult[]; open: boolean; books: BibleBook[] }) {
  const ctx = useLessonCtx();
  const multi = results.some((r) => r.sentence !== results[0].sentence);
  return (
    <details className="ss-para-bible my-2 rounded-xl border border-border bg-surface-2 text-sm" open={open}>
      <summary className="flex cursor-pointer items-center gap-2 px-3 py-2 font-medium">
        <BookOpen className="size-4 text-primary" aria-hidden /> {plural(results.length, 'texto bíblico', 'textos bíblicos')} sobre este parágrafo
      </summary>
      <ol className="grid list-none gap-2 px-3 pb-3">
        {results.map((r, i) => {
          // the sentence of the paragraph the next verses answer, shown once before them
          const quote = multi && r.sentence && r.sentence !== results[i - 1]?.sentence ? r.sentence : null;
          return (
            <li key={`${r.passage.bookIdx}.${r.passage.chapter}.${r.passage.verseStart}`} className="grid gap-1">
              {quote && <p className="italic text-muted">«{quote.length > 140 ? `${quote.slice(0, 137)}…` : quote}»</p>}
              <div>
                <button type="button" className="font-semibold text-primary underline underline-offset-2" onClick={() => ctx.open([r.passage], formatPassage(r.passage, books), null, null, true)}>
                  {formatPassage(r.passage, books)}
                </button>
                {r.badges.slice(0, 3).map((b) => (
                  <span key={b.label} className={cn('ml-1.5 rounded-full px-2 text-xs', BADGE[b.kind] ?? 'bg-accent/25 text-foreground')}>{b.label}</span>
                ))}
              </div>
              {r.metrics && <div className="ss-para-metrics text-xs text-muted">{metricsLine(r)}</div>}
              <p className="reading-text" dangerouslySetInnerHTML={{ __html: sanitizeHtml(window.SabbathBibleSearch!.highlight(r.text, r.matched)) }} />
            </li>
          );
        })}
      </ol>
      <div className="px-3 pb-3">
        <PracticeButton passages={results.map((r) => r.passage)} label="Praticar estes textos (prática livre)" />
      </div>
    </details>
  );
}

export interface ParaSlot {
  node: HTMLElement;
  slot: HTMLElement;
}

/**
 * Looks for the verses of every paragraph of the day, one paragraph at a time (the page stays responsive), and
 * puts each block in the slot that sits under its paragraph.
 */
export function useParagraphBible(root: HTMLElement, slots: ParaSlot[], enabled: boolean, onEngine: (e: ParaEngine) => void) {
  const [state, setState] = useState<{ status: string; blocks: { slot: HTMLElement; key: number; results: ParaResult[] }[] }>({ status: '', blocks: [] });
  const engineCb = useRef(onEngine);
  useEffect(() => {
    engineCb.current = onEngine;
  });
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const S = window.SabbathStudy!;
    setState({ status: 'A preparar a pesquisa na Bíblia inteira (TSK, dicionário e índice de 31 102 versículos)…', blocks: [] });
    S.engineWith(slots.map((s) => S.paragraphInfo(s.node)))
      .then((eng) => {
        if (!alive) return;
        const background = S.dayBackground(root);
        const cited = S.dayCited(root);
        const blocks: { slot: HTMLElement; key: number; results: ParaResult[] }[] = [];
        let i = 0;
        let total = 0;
        const step = () => {
          if (!alive) return;
          if (i >= slots.length) {
            setState({ status: `${total} textos bíblicos para ${slots.length} parágrafos. Marcados a cor: palavras em comum com o parágrafo.`, blocks: [...blocks] });
            engineCb.current(eng as ParaEngine);
            return;
          }
          const { node, slot } = slots[i];
          const info = { ...(S.paragraphInfo(node) as { text: string }), background, dayCited: cited };
          if (info.text.split(/\s+/).length >= 4) {
            const results = (eng as ParaEngine).forParagraph(info, 6);
            if (results.length) {
              total += results.length;
              blocks.push({ slot, key: i, results });
            }
          }
          i++;
          setState({ status: i < slots.length ? `A procurar textos bíblicos… (${i}/${slots.length})` : '', blocks: [...blocks] });
          setTimeout(step, 0);
        };
        step();
      })
      .catch(() => alive && setState({ status: 'Não foi possível preparar a pesquisa bíblica.', blocks: [] }));
    return () => {
      alive = false;
    };
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- once per day text
  }, [root, enabled]);
  return state;
}

export function ParagraphPortals({ blocks, open, books }: { blocks: { slot: HTMLElement; key: number; results: ParaResult[] }[]; open: boolean; books: BibleBook[] }) {
  return blocks.map((b) => createPortal(<ParagraphBlock results={b.results} open={open} books={books} />, b.slot, `p${b.key}`));
}
