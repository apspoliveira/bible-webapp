import { BookOpenText, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PracticeButton } from '@/components/study/practice';
import { Loading, Notice } from '@/components/page';
import type { BibleBook } from '@/lib/legacy';
import { passageKey, type Passage } from '@/lib/passage';
import type { ParaEngine, ParaResult } from './paragraph-bible';
import { WeightsEditor } from './paragraph-bible';
import { type DeepDay, type Reading, Card, Chips, Ref } from './deep-study-shared';

export function BibleReading({ days, books, rerun, onLists }: { days: DeepDay[]; books: BibleBook[]; rerun: () => void; onLists: (l: { paragraph: Passage[]; support: Passage[] }) => void }) {
  const [state, setState] = useState<{ reading: Reading[]; top: { r: ParaResult; n: number; days: string[] }[] } | 'error' | null>(null);
  useEffect(() => {
    let alive = true;
    const S = window.SabbathStudy!;
    const nodes = days.flatMap((d) => S.lessonParagraphs(d.root));
    S.engineWith(nodes.map((n) => S.paragraphInfo(n)))
      .then(async (eng) => {
        const reading: Reading[] = [];
        const counts = new Map<string, { r: ParaResult; n: number; days: Set<string> }>();
        const found: Passage[] = [];
        for (const d of days) {
          const background = S.dayBackground(d.root);
          const cited = S.dayCited(d.root);
          const paragraphs: Reading['paragraphs'] = [];
          for (const node of S.lessonParagraphs(d.root)) {
            const info = { ...(S.paragraphInfo(node) as { text: string }), background, dayCited: cited };
            if (info.text.split(/\s+/).length < 4) continue;
            const results = (eng as ParaEngine).forParagraph(info, 6);
            paragraphs.push({ text: info.text, question: !!node.querySelector('code'), results });
            for (const r of results) {
              found.push(r.passage);
              const k = passageKey(r.passage);
              const c = counts.get(k) ?? { r, n: 0, days: new Set<string>() };
              c.n++;
              c.days.add(d.label);
              counts.set(k, c);
            }
            await new Promise((resolve) => setTimeout(resolve, 0));
            if (!alive) return;
          }
          reading.push({ day: d, paragraphs });
        }
        const top = [...counts.values()].filter((c) => c.n > 1).sort((a, b) => b.n - a.n).slice(0, 30).map((c) => ({ r: c.r, n: c.n, days: [...c.days] }));
        if (!alive) return;
        setState({ reading, top });
        onLists({ paragraph: found, support: top.map((c) => c.r.passage) });
      })
      .catch(() => alive && setState('error'));
    return () => {
      alive = false;
    };
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- once per analysis
  }, [days]);
  return (
    <>
      <Card
        title="Leitura bíblica de todo o texto da lição"
        icon={<BookOpenText className="size-5" />}
        subtitle="Cada parágrafo de cada dia (incluindo as citações e as perguntas) com os textos bíblicos que melhor o fundamentam: semelhança de conteúdo com toda a Bíblia, referências cruzadas TSK dos textos citados e referências do dicionário para as pessoas e lugares mencionados."
      >
        <div className="mb-3"><WeightsEditor onChange={rerun} /></div>
        {state === null && <Loading>A analisar o texto da lição…</Loading>}
        {state === 'error' && <Notice tone="error">Não foi possível preparar a pesquisa bíblica.</Notice>}
        {state && state !== 'error' &&
          state.reading.map(({ day, paragraphs }) => (
            <section key={day.id} className="mb-4">
              <h4 className="mb-2 text-sm font-semibold text-muted">{day.label} — {day.title}</h4>
              <div className="grid gap-3">
                {paragraphs.map((p, i) => (
                  <div key={i} className="ss-reading-para">
                    <p className={`mb-1 text-sm ${p.question ? 'font-semibold' : ''}`}>{p.question ? '❓ ' : ''}{p.text.length > 220 ? `${p.text.slice(0, 217)}…` : p.text}</p>
                    <div className="flex flex-wrap items-start gap-1.5">
                      <Chips list={p.results.map((r) => r.passage)} books={books} />
                      <PracticeButton passages={p.results.map((r) => r.passage)} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-2"><PracticeButton passages={paragraphs.flatMap((p) => p.results.map((r) => r.passage))} label={`Prática livre com todos os textos de ${day.label}`} /></div>
            </section>
          ))}
      </Card>
      <Card title="Versículos que mais sustentam a lição" icon={<Star className="size-5" />} subtitle="Textos bíblicos (fora dos citados) que aparecem como fundamento de vários parágrafos.">
        {state && state !== 'error' && !state.top.length && <p className="text-sm text-muted">Nenhum versículo aparece em mais de um parágrafo.</p>}
        {state && state !== 'error' && state.top.length > 0 && (
          <>
            <ul className="grid gap-2">
              {state.top.map((c) => (
                <li key={passageKey(c.r.passage)} className="text-sm">
                  <Ref p={c.r.passage} books={books} />
                  <span className="ml-1.5 rounded-full bg-accent/25 px-2 text-xs font-semibold">{c.n} parágrafos</span>
                  <span className="text-muted"> ({c.days.join(', ')}) — {c.r.text}</span>
                </li>
              ))}
            </ul>
            <div className="mt-2"><PracticeButton passages={state.top.map((c) => c.r.passage)} label="Prática livre com estes versículos" /></div>
          </>
        )}
      </Card>
    </>
  );
}

// ---------- the analysis proper ----------
