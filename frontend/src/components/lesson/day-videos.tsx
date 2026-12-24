import { FileText } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Moment } from '@/components/study/media-tab';
import { PracticeButton } from '@/components/study/practice';
import { TranslatedText } from '@/components/study/ref-text';
import { Button } from '@/components/ui/button';
import { Loading } from '@/components/page';
import type { BibleBook } from '@/lib/legacy';
import { passageFromRef, type Passage } from '@/lib/passage';
import { plural } from '@/lib/study-library';
import { fetchVerseVideos, originText, pageHref, transcriptHref, watchLabel, type Video } from '@/lib/study-media';

type Relations = Record<string, { kind: 'cited' | 'para' | 'tsk'; label: string }>;
const RANK = { cited: 3, para: 2, tsk: 1 } as const;

interface Found {
  video: Video;
  kinds: Record<'cited' | 'para' | 'tsk', number>;
  weight: number;
}

/** What the transcripts say about a day: the videos citing its texts (3), the texts found for its paragraphs (2) or its TSK references (1). */
function search(rel: Relations, videos: Video[]): Found[] {
  return videos
    .map((video) => {
      const kinds = { cited: 0, para: 0, tsk: 0 };
      let weight = 0;
      for (const r of video.refs) {
        if (rel[r]) {
          weight += RANK[rel[r].kind];
          kinds[rel[r].kind]++;
        }
      }
      return { video, kinds, weight };
    })
    .filter((f) => f.weight > 0)
    .sort((a, b) => b.weight - a.weight || b.video.lineCount - a.video.lineCount);
}

/** The imported videos and audios whose transcripts cite verses related to a lesson day. */
export function DayVideos({ books, label, passages, root, limit = 5, moments = 5 }: { books: BibleBook[]; label: string; passages: Passage[]; root: HTMLElement; limit?: number; moments?: number }) {
  const [state, setState] = useState<{ rel: Relations; imported: number; found: Found[] } | 'error' | null>(null);
  useEffect(() => {
    let alive = true;
    window
      .SabbathStudy!.dayRelations({ passages, root, label })
      .then(async (rel) => {
        const data = await fetchVerseVideos(Object.keys(rel), 60, 30);
        if (alive) setState({ rel, imported: data.imported, found: search(rel, data.videos).slice(0, limit) });
      })
      .catch(() => alive && setState('error'));
    return () => {
      alive = false;
    };
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- once per day text
  }, [root]);

  if (state === null) return <Loading>A procurar nas transcrições os versículos relacionados com {label || 'este dia'}…</Loading>;
  if (state === 'error') return <p className="text-sm text-muted">Não foi possível consultar as transcrições (o servidor local está ativo?).</p>;
  if (!state.found.length) return <p className="text-sm text-muted">Nenhuma das {state.imported} transcrições importadas cita versículos relacionados com {label || 'este dia'}.</p>;
  const { rel } = state;
  const relevant = new Set(Object.keys(rel));
  return (
    <div className="grid gap-3">
      {state.found.map(({ video: v, kinds }) => {
        const parts = [
          kinds.cited && plural(kinds.cited, 'texto do dia', 'textos do dia'),
          kinds.para && plural(kinds.para, 'texto dos parágrafos', 'textos dos parágrafos'),
          kinds.tsk && plural(kinds.tsk, 'referência TSK', 'referências TSK'),
        ].filter(Boolean);
        const related = v.hits
          .filter((h) => h.refs.some((r) => rel[r]))
          .sort((a, b) => Math.max(...b.refs.map((r) => (rel[r] ? RANK[rel[r].kind] : 0))) - Math.max(...a.refs.map((r) => (rel[r] ? RANK[rel[r].kind] : 0))) || a.line - b.line);
        const english = v.language === 'eng';
        return (
          <section key={v.id} className="grid gap-2 rounded-xl border border-border bg-surface p-3">
            <div className="font-semibold">{english ? <TranslatedText text={v.title} /> : v.title}</div>
            <div className="text-sm text-muted">{originText(v)} · cita {parts.join(', ')}</div>
            <ul className="grid gap-2">
              {related.slice(0, moments).map((h) => (
                <Moment key={h.line} video={v} hit={h} books={books} relevant={relevant} badges={rel} />
              ))}
            </ul>
            {related.length > moments && <p className="text-sm text-muted">+ {related.length - moments} momentos na transcrição.</p>}
            <div className="flex flex-wrap items-start gap-2">
              <Button asChild size="sm" variant="soft">
                <Link to={transcriptHref(v.id)}>
                  <FileText aria-hidden /> Ler a transcrição
                </Link>
              </Button>
              <Button asChild size="sm" variant="soft">
                <a href={pageHref(v)} target="_blank" rel="noopener noreferrer" title={v.license ? `Licença: ${v.license}` : undefined}>
                  {watchLabel(v)}
                </a>
              </Button>
              <PracticeButton
                passages={v.refs.filter((r) => rel[r]).map(passageFromRef).filter((p): p is Passage => !!p)}
                label="Prática livre com estes versículos"
                origin={{ collection: 'youtube', id: v.id }}
              />
            </div>
          </section>
        );
      })}
    </div>
  );
}
