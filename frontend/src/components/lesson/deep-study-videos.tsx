import { PlaySquare } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { PracticeButton } from '@/components/study/practice';
import { TranslatedText } from '@/components/study/ref-text';
import { Button } from '@/components/ui/button';
import { Loading, Notice } from '@/components/page';
import type { BibleBook } from '@/lib/legacy';
import { passageFromRef, type Passage } from '@/lib/passage';
import { plural } from '@/lib/study-library';
import { originText, pageHref, transcriptHref, type Video } from '@/lib/study-media';
import { Moment } from '@/components/study/media-tab';
import { loadTranscript } from '@/lib/study-media';
import { Card, Chip } from './deep-study-shared';

export function LessonVideos({ videos, lessonKeys, books }: { videos: Promise<unknown>; lessonKeys: Record<string, string>; books: BibleBook[] }) {
  const [list, setList] = useState<Video[] | 'loading' | 'error'>('loading');
  useEffect(() => {
    let alive = true;
    videos.then((v) => alive && setList(v as Video[]), () => alive && setList('error'));
    return () => {
      alive = false;
    };
  }, [videos]);
  return (
    <Card
      title="Vídeos sobre esta lição"
      icon={<PlaySquare className="size-5" />}
      subtitle="Encontrados nas transcrições importadas e nas listagens dos canais guardadas na app, pelo número da lição e trimestre ou pelo título. Os que têm transcrição importada mostram os textos bíblicos citados e podem ser lidos aqui, traduzidos."
    >
      {list === 'loading' && <Loading>A procurar vídeos…</Loading>}
      {list === 'error' && <p className="text-sm text-muted">Não foi possível consultar as listagens de vídeos (o servidor local está ativo?).</p>}
      {Array.isArray(list) && !list.length && <p className="text-sm text-muted">Ainda não há vídeos desta lição nas listagens guardadas. Atualize as listagens dos canais (scripts/download_youtube_transcripts.py) e volte a abrir.</p>}
      {Array.isArray(list) && list.length > 0 && (
        <div className="grid gap-2">
          {list.map((v) => (
            <div key={v.videoId ?? v.transcript ?? v.url} className="rounded-xl border border-border p-3">
              <a href={pageHref(v)} target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline">
                <TranslatedText text={v.title} />
              </a>
              <div className="text-sm text-muted">{originText(v)}{(v as { duration?: number }).duration ? ` · ${Math.round((v as { duration?: number }).duration! / 60)} min` : ''}{v.transcript ? ' · transcrição importada' : ''}</div>
              {v.transcript && <TranscriptBlock video={v} lessonKeys={lessonKeys} books={books} />}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

interface FullTranscript {
  lines: string[];
  starts: number[];
  references: Record<string, number[]>;
  videoId?: string;
  media?: string;
  url?: string;
  mediaType?: string;
  platform?: string;
  approximateTiming?: boolean;
  platformName?: string;
  language?: string;
}

/** Under a lesson video with an imported transcript: the Bible texts it cites (green when the lesson cites them too) and the moments it cites the lesson's texts. */
export function TranscriptBlock({ video, lessonKeys, books }: { video: Video; lessonKeys: Record<string, string>; books: BibleBook[] }) {
  const [open, setOpen] = useState(false);
  const [t, setT] = useState<FullTranscript | 'error' | null>(null);
  useEffect(() => {
    if (!open || t) return;
    loadTranscript(video.transcript!).then((x) => setT(x as FullTranscript), () => setT('error'));
  }, [open, t, video.transcript]);
  const rel = useMemo(() => Object.fromEntries(Object.entries(lessonKeys).map(([k, label]) => [k, { kind: 'cited', label: `texto de ${label}` }])), [lessonKeys]);
  const data = useMemo(() => {
    if (!t || t === 'error') return null;
    const first: Record<string, number> = {};
    const byLine: Record<number, string[]> = {};
    for (const [ref, lines] of Object.entries(t.references ?? {})) {
      for (const line of lines ?? []) {
        if (first[ref] === undefined || line < first[ref]) first[ref] = line;
        (byLine[line] ||= []).push(ref);
      }
    }
    const refs = Object.keys(first).filter((r) => passageFromRef(r) && books[passageFromRef(r)!.bookIdx]).sort((a, b) => first[a] - first[b]);
    const lines = Object.keys(byLine).map(Number).filter((l) => byLine[l].some((r) => lessonKeys[r])).sort((a, b) => a - b);
    return { refs, byLine, lines };
  }, [t, books, lessonKeys]);
  const v2: Video = t && t !== 'error' ? { ...video, videoId: t.videoId || video.videoId, media: t.media, url: t.url, mediaType: t.mediaType, platform: t.platform, approximateTiming: t.approximateTiming, platformName: t.platformName, language: t.language } : video;
  const common = data ? data.refs.filter((r) => lessonKeys[r]) : [];
  return (
    <details className="mt-2" onToggle={(e) => e.currentTarget.open && setOpen(true)}>
      <summary className="cursor-pointer text-sm font-semibold">Transcrição importada: textos bíblicos citados e leitura</summary>
      <div className="mt-2 grid gap-2">
        {open && !t && <Loading>A carregar a transcrição…</Loading>}
        {t === 'error' && <Notice>Não foi possível carregar a transcrição.</Notice>}
        {data && t && t !== 'error' && (
          <>
            <p className="text-sm font-semibold">
              {plural(data.refs.length, 'texto bíblico citado', 'textos bíblicos citados')} no vídeo, por ordem{common.length ? ` (${common.length} também na lição, a verde)` : ''}:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {data.refs.map((r) => (
                <Chip key={r} p={passageFromRef(r)!} books={books} note={lessonKeys[r] ? <span className="ml-1 text-success">●</span> : null} />
              ))}
            </div>
            <PracticeButton passages={data.refs.map(passageFromRef).filter((p): p is Passage => !!p)} label="Prática livre com os textos do vídeo" />
            {data.lines.length > 0 && (
              <>
                <p className="text-sm font-semibold">Momentos em que fala dos textos da lição:</p>
                <ul className="grid gap-2">
                  {data.lines.map((l) => (
                    <Moment key={l} video={v2} hit={{ start: t.starts[l], text: t.lines[l], refs: data.byLine[l] }} books={books} relevant={null} badges={rel} />
                  ))}
                </ul>
              </>
            )}
            <Button asChild size="sm" variant="soft" className="justify-self-start">
              <Link to={transcriptHref(video.transcript!)}>Abrir a transcrição completa na biblioteca (marcações, pesquisa)</Link>
            </Button>
          </>
        )}
      </div>
    </details>
  );
}

// ---------- practice: every verse of the study, one per line ----------
