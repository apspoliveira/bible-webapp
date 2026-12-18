import { Search, Zap } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/field';
import { Loading, Notice } from '@/components/page';
import type { BibleBook } from '@/lib/legacy';
import { loadLexicons } from '@/lib/lexicon';
import { versesOf } from '@/lib/passage';
import { dayRoot, passagesOfLinks, shortDay, verseLinksOf } from '@/lib/sabbath';
import { loadData, sizeOf } from '@/lib/study-data';
import { verseKeys } from '@/lib/study-library';
import { lessonVideos } from './legacy-study';
import { useLessonCtx } from './lesson-context';
import { LessonVideos } from './deep-study-videos';
import { Analysis } from './deep-study-analysis';
import { type DeepDay, GROUPS, Card } from './deep-study-shared';

/** «Estudo exaustivo»: the analysis of the week or of one day (glossary, themes, texts, videos), as React. */
export function DeepStudy({ books, scope: initialScope, autoRun, tabName }: { books: BibleBook[]; scope: string; autoRun: boolean; tabName: string }) {
  void tabName;
  const { data, days, quarterly } = useLessonCtx();
  const loaded = data.days.filter((d) => days[d.id]);
  const input = useMemo<DeepDay[]>(
    () =>
      loaded.map((d) => {
        const root = dayRoot(days[d.id]);
        const passages = passagesOfLinks(root, books);
        // The lesson's prose without the Bible references themselves, so that book names ("Juízes 4:4") don't count as glossary terms.
        const prose = root.cloneNode(true) as HTMLElement;
        verseLinksOf(prose).forEach((a) => a.remove());
        return { id: d.id, label: shortDay(d.date), title: d.title, text: prose.textContent ?? '', passages, root };
      }),
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- rebuilt when a day arrives
    [loaded.length, books, data],
  );
  const [scope, setScope] = useState(initialScope);
  const [run, setRun] = useState<{ n: number; state: 'idle' | 'loading' | 'error' | 'ready' }>({ n: 0, state: autoRun ? 'loading' : 'idle' });
  const missing = data.days.length - loaded.length;
  const videos = useMemo(() => lessonVideos(quarterly.id, data.lesson.id, data.lesson.title), [quarterly.id, data.lesson.id, data.lesson.title]);
  const lessonKeys = useMemo(() => {
    const keys: Record<string, string> = {};
    for (const d of input) for (const k of verseKeys(d.passages.flatMap((p) => versesOf(books, p)))) keys[k] ??= d.label;
    return keys;
  }, [input, books]);

  const generate = () => {
    setRun((r) => ({ n: r.n + 1, state: 'loading' }));
    // let the spinner paint before the heavy work
    setTimeout(async () => {
      try {
        const ok = (await loadData(GROUPS)) && (await loadLexicons(true).then(() => true));
        setRun((r) => ({ ...r, state: ok ? 'ready' : 'error' }));
      } catch {
        setRun((r) => ({ ...r, state: 'error' }));
      }
    }, 30);
  };
  useEffect(() => {
    if (autoRun) generate();
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- only when asked from a day
  }, []);
  const chosen = scope === 'all' ? input : input.filter((d) => d.id === scope);
  return (
    <div className="grid gap-4">
      {missing > 0 && <Notice>Ainda a obter {missing} dia(s) da lição; a análise da semana fica completa quando terminar.</Notice>}
      <Card
        title="Estudo exaustivo da lição"
        icon={<Search className="size-5" />}
        subtitle="Cruza todos os textos e todo o texto da lição com os recursos da app: dicionários, hebraico e grego, temas de Thompson, referências cruzadas do TSK e vídeos. Escolha a semana inteira ou um dia."
      >
        <div className="flex flex-wrap items-end gap-2">
          <label className="grid gap-1 text-sm text-muted">
            Âmbito
            <Select
              value={input.some((d) => d.id === scope) || scope === 'all' ? scope : 'all'}
              onChange={(e) => {
                setScope(e.target.value);
                if (run.state === 'ready') setRun((r) => ({ ...r, n: r.n + 1 }));
              }}
            >
              <option value="all">Semana inteira</option>
              {input.map((d) => <option key={d.id} value={d.id}>{d.label} — {d.title}</option>)}
            </Select>
          </label>
          <Button variant="primary" disabled={run.state === 'loading'} title={`Carrega ≈${sizeOf(GROUPS)} MB de dados locais na primeira vez`} onClick={generate}>
            <Zap aria-hidden /> Gerar estudo exaustivo
          </Button>
        </div>
      </Card>
      <LessonVideos videos={videos} lessonKeys={lessonKeys} books={books} />
      {run.state === 'loading' && <Loading>A carregar dados (≈{sizeOf(GROUPS)} MB) e a analisar…</Loading>}
      {run.state === 'error' && <Notice tone="error">Não foi possível carregar todos os dados locais.</Notice>}
      {run.state === 'ready' && <Analysis key={`${run.n}.${scope}.${input.length}`} days={chosen} books={books} rerun={generate} />}
    </div>
  );
}
