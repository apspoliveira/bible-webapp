import { Camera, FileText, Headphones, MessageCircle, Play, PlaySquare, Share2 } from 'lucide-react';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/field';
import { Loading, Notice } from '@/components/page';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { formatPassage, passageFromRef, verseText, versesOf, type Passage } from '@/lib/passage';
import {
  applyWindow, canPlay, clipRange, clock, fetchVideos, filterAndSort, limitsOf, lineOfMoment, loadTranscript, mediaHref, nearVerses, noFile, originText,
  pageHref, platformKind, platformName, readMinutes, saveMinutes, shortClock, transcriptHref, watchLabel,
  type Hit, type Minutes, type MediaSort, type Transcript, type Video, type VideoResults,
} from '@/lib/study-media';
import { plural, refRanges, verseKeys } from '@/lib/study-library';
import { AddToStudy } from '@/components/study/add-to-study';
import { PracticeButton } from './practice';
import { StudyLink, TranslatedText } from './ref-text';

const PAGE = 10;

/** Colour of the reason a verse relates to a lesson day: the day's own text, a paragraph's text, a TSK reference. */
const BADGE: Record<string, string> = { cited: 'bg-success-soft text-success', para: 'bg-accent/25 text-foreground', tsk: 'bg-primary-soft text-primary', near: 'bg-surface-2 text-muted' };

const KIND_ICON = { youtube: PlaySquare, instagram: Share2, facebook: Share2, whatsapp: MessageCircle, video: Camera, audio: Headphones };

/** ▶ 12:30 — opens the video or audio at that second. ≈ when the transcript came without times. */
function MomentLink({ video, start }: { video: Video; start: number }) {
  const title = (video.videoId ? 'Abrir o vídeo neste momento' : video.media && !noFile(video) ? 'Ouvir a partir deste momento' : 'Abrir a transcrição na página original (sem vídeo para reproduzir aqui)') + (video.approximateTiming ? ' (momento aproximado: a transcrição não tem tempos)' : '');
  return (
    <a className="inline-flex min-h-8 items-center gap-1 rounded-full bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary-hover" href={mediaHref(video, start || 0)} target="_blank" rel="noopener noreferrer" title={title}>
      <Play aria-hidden className="size-3.5" /> {video.approximateTiming ? '≈ ' : ''}{clock(start || 0)}
    </a>
  );
}

/** The excerpt, played right under the moment. */
function ClipPlayer({ video, range, title }: { video: Video; range: { from: number; to: number }; title: string }) {
  const [gone, setGone] = useState(false);
  const stopped = useRef(false);
  if (video.videoId) {
    return (
      <iframe
        className="aspect-video w-full max-w-xl rounded-lg"
        title={title}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        referrerPolicy="strict-origin-when-cross-origin"
        src={`https://www.youtube.com/embed/${encodeURIComponent(video.videoId)}?autoplay=1&rel=0&playsinline=1&start=${range.from}&end=${range.to}`}
      />
    );
  }
  if (gone) {
    return (
      <Notice tone="info">
        O ficheiro já não está disponível na origem.{' '}
        {video.url && <a className="text-primary underline" href={video.url} target="_blank" rel="noopener noreferrer">Abrir a página original</a>}
      </Notice>
    );
  }
  const Tag = video.mediaType === 'video' ? 'video' : 'audio';
  return (
    <Tag
      controls
      autoPlay
      preload="metadata"
      playsInline
      aria-label={title}
      className="w-full max-w-xl"
      src={`${video.media}#t=${range.from}`}
      onLoadedMetadata={(e) => {
        const m = e.currentTarget;
        if (Math.abs(m.currentTime - range.from) > 1) m.currentTime = range.from;
      }}
      onTimeUpdate={(e) => {
        const m = e.currentTarget;
        if (!stopped.current && m.currentTime >= range.to) {
          stopped.current = true; // only once: the person may go on listening after the excerpt
          m.pause();
        }
      }}
      onError={() => setGone(true)}
    />
  );
}

const CLIP_EVENT = 'study:clip-open';

/** «Ver / Ouvir 30 s antes e depois»: one excerpt plays at a time in the whole study. */
function Clip({ video, start, text }: { video: Video; start: number; text: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onOther = (e: Event) => (e as CustomEvent<string>).detail !== id && setOpen(false);
    window.addEventListener(CLIP_EVENT, onOther);
    return () => window.removeEventListener(CLIP_EVENT, onOther);
  }, [id]);
  if (!canPlay(video)) return null;
  const range = clipRange(start, text);
  const watch = !!video.videoId || video.mediaType === 'video';
  const title = `De ${clock(range.from)} a ${clock(range.to)}${video.approximateTiming ? ' (tempos aproximados)' : ''}`;
  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        aria-expanded={open}
        title={title}
        onClick={() => {
          if (!open) window.dispatchEvent(new CustomEvent(CLIP_EVENT, { detail: id }));
          setOpen(!open);
        }}
      >
        {watch ? <Play aria-hidden /> : <Headphones aria-hidden />} {watch ? 'Ver' : 'Ouvir'} 30 s antes e depois
      </Button>
      {open && <div className="basis-full"><ClipPlayer video={video} range={range} title={title} /></div>}
    </>
  );
}

/** What is said at a moment, with the paragraph before and after, and «+» for more of either side. */
function Context({ video, t, index }: { video: Video; t: Transcript; index: number }) {
  const [before, setBefore] = useState(1);
  const [after, setAfter] = useState(1);
  const first = Math.max(0, index - before);
  const last = Math.min(t.lines.length - 1, index + after);
  const english = video.language === 'eng';
  const rows = [];
  for (let l = first; l <= last; l++) {
    rows.push(
      <div key={l} className={l === index ? 'grid gap-0.5 rounded-md bg-surface p-2 font-medium' : 'grid gap-0.5 pl-2 text-muted'}>
        <MomentLink video={video} start={t.starts[l]} />
        <div className="text-sm">{english ? <TranslatedText text={t.lines[l]} /> : t.lines[l]}</div>
      </div>,
    );
  }
  return (
    <div className="grid gap-1.5">
      {first > 0 && <button type="button" className="justify-self-start text-sm text-muted underline" onClick={() => setBefore((n) => n + 2)}>+ Parágrafo anterior</button>}
      {rows}
      {last < t.lines.length - 1 && <button type="button" className="justify-self-start text-sm text-muted underline" onClick={() => setAfter((n) => n + 2)}>+ Parágrafo seguinte</button>}
    </div>
  );
}

function Said({ video, hit, books, note }: { video: Video; hit: Pick<Hit, 'start' | 'text' | 'before' | 'after'>; books: BibleBook[]; note?: string }) {
  void books;
  const [t, setT] = useState<Transcript | null>(null);
  const [opened, setOpened] = useState(false);
  const english = video.language === 'eng';
  const id = video.transcript || video.id;
  useEffect(() => {
    if (!opened || !id) return;
    let alive = true;
    loadTranscript(id).then((tr) => alive && setT(tr), () => undefined);
    return () => {
      alive = false;
    };
  }, [opened, id]);
  const index = t ? lineOfMoment(t, hit.start) : -1;
  return (
    <details className="text-sm" onToggle={(e) => e.currentTarget.open && setOpened(true)}>
      <summary className="cursor-pointer font-medium text-primary hover:underline">
        O que é dito neste momento{hit.before || hit.after ? ', com o que vem antes e depois' : ''}{english ? ' (traduzido)' : ''}
        {note ? ` ${note}` : ''}
      </summary>
      <div className="mt-1.5">
        {t && index >= 0 ? (
          <Context video={video} t={t} index={index} />
        ) : (
          <div className="grid gap-1">
            {[hit.before, hit.text, hit.after].map((part, i) => part && (english ? <TranslatedText key={i} text={part} /> : <p key={i} className={i === 1 ? '' : 'text-muted'}>{part}</p>))}
          </div>
        )}
      </div>
    </details>
  );
}

/** One moment: the time, the excerpt, the verses it cites and what is said. */
export function Moment({ video, hit, books, relevant, note, badges }: { video: Video; hit: Pick<Hit, 'start' | 'text' | 'before' | 'after'> & { refs: string[] }; books: BibleBook[]; relevant: Set<string> | null; note?: string; /** Why each verse relates to the lesson (shown after it). */ badges?: Record<string, { kind: string; label: string }> }) {
  const refs = hit.refs.filter((r) => (!relevant || relevant.has(r)) && passageFromRef(r) && books[passageFromRef(r)!.bookIdx]);
  if (!refs.length) return null;
  return (
    <li className="grid gap-2 rounded-lg border border-border border-l-4 border-l-primary bg-surface-2 p-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <MomentLink video={video} start={hit.start} />
        <Clip video={video} start={hit.start} text={hit.text} />
        {note && <span className="text-sm text-muted">{note}</span>}
      </div>
      {refs.map((r) => {
        const p = passageFromRef(r)!;
        return (
          <p key={r} className="rounded-md border-l-2 border-accent bg-surface px-2.5 py-1.5 text-sm">
            <StudyLink className="font-semibold text-primary underline" to={r}>{formatPassage(p, books)}</StudyLink>
            {badges?.[r] && <span className={`ml-1.5 rounded-full px-2 text-xs font-semibold ${BADGE[badges[r].kind] ?? 'bg-surface-2 text-muted'}`}>{badges[r].label}</span>}
            <span className="font-serif text-foreground"> — {verseText(books, p.bookIdx, p.chapter, p.verseStart)}</span>
          </p>
        );
      })}
      <Said video={video} hit={hit} books={books} />
    </li>
  );
}

function VideoRow({ video, own, books }: { video: Video; own: Set<string>; books: BibleBook[] }) {
  const Icon = KIND_ICON[platformKind(video)];
  const near = useMemo(() => nearVerses(video, own), [video, own]);
  const relevant = useMemo(() => new Set([...own, ...near.map((n) => n.ref)]), [own, near]);
  const english = video.language === 'eng';
  const first = video.hits[0];
  const owner = useMemo(() => {
    // each nearby moment once, under the citation of this passage closest to it
    const map = new Map<number, { hit: number; delta: number; near: Hit['near'][number] }>();
    video.hits.forEach((h, i) => {
      for (const n of h.near) {
        const delta = (n.start || 0) - (h.start || 0);
        const cur = map.get(n.line);
        if (!cur || Math.abs(delta) < Math.abs(cur.delta)) map.set(n.line, { hit: i, delta, near: n });
      }
    });
    return [...map.values()];
  }, [video]);
  const [showAll, setShowAll] = useState(false);
  const hits = showAll ? video.hits : video.hits.slice(0, 3);

  return (
    <details className="group rounded-xl border border-border bg-surface">
      <summary className="grid cursor-pointer list-none gap-1 p-3">
        {first?.text && (
          <blockquote className="text-sm">
            {english ? <TranslatedText text={first.text} /> : first.text}
          </blockquote>
        )}
        <span className="flex flex-wrap items-center gap-2 text-sm">
          <Icon aria-hidden className="size-4 shrink-0 text-muted" />
          <span className="font-medium">{english || /\b(the|of|and)\b/i.test(video.title) ? <TranslatedText text={video.title} /> : video.title}</span>
          <span className="text-muted">{video.channel || platformName(video)}</span>
          {english && <span title="Em inglês, traduzido automaticamente" className="rounded bg-surface-2 px-1.5 font-semibold">EN</span>}
          {video.lineCount > 1 && <span className="rounded-full border border-border px-2 text-muted">{video.lineCount} momentos</span>}
        </span>
        <span className="text-sm text-muted">{originText(video)} · {plural(video.refs.length, 'versículo citado', 'versículos citados')} em {plural(video.lineCount, 'momento', 'momentos')}</span>
      </summary>
      <div className="grid gap-2 border-t border-border p-3">
        <ul className="grid gap-2">
          {hits.map((h, i) => {
            const mine = owner.filter((o) => o.hit === i).sort((a, b) => a.near.line - b.near.line);
            return (
              <div key={h.line} className="grid gap-1.5">
                <Moment video={video} hit={{ ...h, refs: h.allRefs?.length ? h.allRefs : h.refs }} books={books} relevant={relevant} />
                {mine.length > 0 && (
                  <details className="ml-4 border-l-2 border-accent pl-3">
                    <summary className="cursor-pointer text-sm font-medium text-accent-text hover:underline">{plural(mine.length, 'passagem citada perto deste momento', 'passagens citadas perto deste momento')}</summary>
                    <ul className="mt-1 grid gap-2">
                      {mine.map((o) => <Moment key={o.near.line} video={video} hit={o.near} books={books} relevant={relevant} note={`(${shortClock(o.delta)} ${o.delta < 0 ? 'antes' : 'depois'})`} />)}
                    </ul>
                  </details>
                )}
              </div>
            );
          })}
        </ul>
        {video.hits.length > 3 && !showAll && (
          <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => setShowAll(true)}>Mais {video.hits.length - 3} {video.hits.length - 3 === 1 ? 'momento' : 'momentos'}</Button>
        )}
        {video.lineCount > video.hits.length && <p className="text-sm text-muted">+ {video.lineCount - video.hits.length} momentos na transcrição.</p>}
        {near.length > 0 && (
          <details open={near.length <= 8}>
            <summary className="cursor-pointer text-sm font-semibold text-accent-text hover:underline">{plural(near.length, 'outro versículo citado perto', 'outros versículos citados perto')}</summary>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {near.map((n) => {
                const p = passageFromRef(n.ref);
                if (!p || !books[p.bookIdx]) return null;
                return (
                  <StudyLink key={n.ref} to={n.ref} className="rounded-full bg-primary-soft px-2.5 py-0.5 text-sm font-medium text-primary hover:brightness-95" title={n.when ? `citado ${shortClock(n.when)} ${n.when < 0 ? 'antes' : 'depois'}` : 'citado no mesmo momento'}>
                    {formatPassage(p, books)}
                  </StudyLink>
                );
              })}
            </div>
          </details>
        )}
        <div className="flex flex-wrap items-start gap-2">
          <PracticeButton
            passages={refRanges([...video.refs.filter((r) => own.has(r)), ...near.map((n) => n.ref)])}
            label="Prática livre com os versículos citados"
            className=""
            origin={{ collection: 'youtube', id: video.id }}
          />
          <Button asChild size="sm" variant="soft"><Link to={transcriptHref(video.id)}><FileText aria-hidden /> Ler a transcrição</Link></Button>
          <Button asChild size="sm" variant="soft">
            <a href={pageHref(video)} target="_blank" rel="noopener noreferrer" title={video.license ? `Licença: ${video.license}` : undefined}>{watchLabel(video)}</a>
          </Button>
          <AddToStudy item={{ kind: 'source', title: video.title, href: transcriptHref(video.id) }} />
        </div>
      </div>
    </details>
  );
}

const lsGet = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const lsSet = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* off */
  }
};

/** Vídeos e áudios, or the social posts: the transcripts that cite the passage, each with its moments. */
export function MediaTab({ books, passage: p, social = false }: { books: BibleBook[]; passage: Passage; social?: boolean }) {
  const [kind, setKind] = useState(() => (['audio', 'video'].includes(lsGet('ssMediaKind') ?? '') ? lsGet('ssMediaKind')! : ''));
  const [youtubeOnly, setYoutubeOnly] = useState(() => lsGet('ssYoutubeOnly') === '1');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<MediaSort>('near');
  const [minutes, setMinutes] = useState<Minutes>(readMinutes);
  const [data, setData] = useState<VideoResults | 'loading' | 'error'>('loading');
  const [shown, setShown] = useState(PAGE);
  const [attempt, setAttempt] = useState(0);
  const own = useMemo(() => new Set(verseKeys(versesOf(books, p))), [books, p]);
  const { before: lb, after: la } = limitsOf(minutes);
  const wide = Math.max(lb, la, 1);

  useEffect(() => {
    loadGroups(['lexiconCode']).catch(() => undefined); // automatic translation of English transcripts
  }, []);
  useEffect(() => {
    let alive = true;
    setData('loading');
    const timer = setTimeout(() => {
      fetchVideos([...own], { window: wide, type: kind, group: social ? 'social' : '', platform: !social && kind === 'video' && youtubeOnly ? 'youtube' : '' }).then(
        (d) => alive && setData(d),
        () => alive && setData('error'),
      );
    }, 300); // the minutes fields change by typing
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [own, wide, kind, youtubeOnly, social, attempt]);

  const videos = useMemo(() => (typeof data === 'object' ? filterAndSort(applyWindow(data.videos, own, { before: lb, after: la }), query, sort) : []), [data, own, lb, la, query, sort]);
  const setMin = useCallback((side: 'before' | 'after', text: string) => {
    const x = parseFloat(text.replace(',', '.'));
    setMinutes((m) => {
      const next = { ...m, [side]: Number.isFinite(x) && x >= 0 ? x : null };
      saveMinutes(next);
      return next;
    });
  }, []);

  const noun = social ? ['post cita', 'posts citam'] : ['pregação cita', 'pregações citam'];
  return (
    <div className="grid gap-3">
      <h3 aria-live="polite" className="font-serif text-lg font-semibold">
        {data === 'loading' && 'A procurar nas transcrições…'}
        {data === 'error' && 'Não foi possível consultar as transcrições'}
        {typeof data === 'object' && !data.videos.length && (social ? 'Nenhum post cita este texto' : 'Nenhuma pregação cita este texto')}
        {typeof data === 'object' && data.videos.length > 0 && (query.trim() ? `${videos.length} de ${data.videos.length} ${social ? 'posts' : 'pregações'} com «${query.trim()}»` : `${plural(data.total || data.videos.length, noun[0], noun[1])} este texto${data.total > data.videos.length ? ` (as ${data.videos.length} melhores)` : ''}`)}
      </h3>

      <div className="flex flex-wrap items-end gap-2">
        {!social && (
          <>
            <Segmented compact label="Tipo de conteúdo" value={kind} onChange={(v) => { setKind(v); lsSet('ssMediaKind', v); }} options={[{ value: '', label: 'Todos' }, { value: 'video', label: 'Vídeo' }, { value: 'audio', label: 'Áudio' }]} />
            {kind === 'video' && (
              <label className="flex min-h-10 items-center gap-2 text-sm">
                <input type="checkbox" className="size-4" checked={youtubeOnly} onChange={(e) => { setYoutubeOnly(e.target.checked); lsSet('ssYoutubeOnly', e.target.checked ? '1' : '0'); }} /> Só YouTube
              </label>
            )}
          </>
        )}
        <Input className="min-w-52 flex-1" type="search" name="ss-media-filter" autoComplete="off" spellCheck={false} placeholder="Filtrar por título, canal ou frase…" aria-label="Filtrar por título, canal ou frase" value={query} onChange={(e) => setQuery(e.target.value)} />
        <Select aria-label="Ordenar os resultados" value={sort} onChange={(e) => setSort(e.target.value as MediaSort)} className="w-52">
          <option value="near">Mais versículos perto</option>
          <option value="moments">Mais momentos</option>
          <option value="channel">Por canal</option>
        </Select>
      </div>

      <details className="rounded-lg border border-border px-3 py-2 text-sm">
        <summary className="cursor-pointer font-medium">Opções e ajuda</summary>
        <div className="mt-2 grid gap-2">
          <p className="text-muted">
            {social
              ? 'Cada linha é um post. A ligação abre-o na rede social e os versículos citados no mesmo post aparecem como etiquetas.'
              : 'O tempo ▶ abre o vídeo ou o áudio nesse segundo. «30 s antes e depois» toca o excerto aqui mesmo. As etiquetas são os outros versículos que o vídeo cita perto deste momento. As transcrições em inglês são traduzidas automaticamente.'}
          </p>
          {!social && (
            <div className="flex flex-wrap items-center gap-2">
              <span>Outros versículos citados até</span>
              <Input className="w-24" type="number" inputMode="decimal" min={0} step={0.5} placeholder="todos" aria-label="Minutos antes do texto clicado (vazio: todo o vídeo)" value={minutes.before ?? ''} onChange={(e) => setMin('before', e.target.value)} />
              <span>min antes e</span>
              <Input className="w-24" type="number" inputMode="decimal" min={0} step={0.5} placeholder="todos" aria-label="Minutos depois do texto clicado (vazio: todo o vídeo)" value={minutes.after ?? ''} onChange={(e) => setMin('after', e.target.value)} />
              <span>min depois</span>
              <Button variant="ghost" size="sm" onClick={() => { const m = { before: null, after: null }; saveMinutes(m); setMinutes(m); }}>Todo o vídeo</Button>
            </div>
          )}
        </div>
      </details>

      {data === 'loading' && <Loading>A procurar nas transcrições…</Loading>}
      {data === 'error' && (
        <div className="grid gap-2">
          <Notice tone="info">O servidor local não respondeu. Confirme que o serve.py está a correr e tente de novo.</Notice>
          <Button variant="soft" size="sm" className="justify-self-start" onClick={() => setAttempt((n) => n + 1)}>Tentar de novo</Button>
        </div>
      )}
      {typeof data === 'object' && !data.videos.length && (
        <p className="text-sm text-muted">
          {social ? 'Ainda não há posts das redes sociais importados que citem este versículo. Importe mais na app de importação.' : `Há ${(data.imported || 0).toLocaleString('pt-PT')} transcrições importadas, mas nenhuma cita este versículo. Experimente um versículo vizinho.`}
        </p>
      )}
      {typeof data === 'object' && data.videos.length > 0 && !videos.length && <p className="text-sm text-muted">Nenhum resultado com este filtro. Apague o texto para ver todos.</p>}
      <PracticeButton passages={refRanges(videos.flatMap((v) => v.hits.flatMap((h) => [...(h.allRefs ?? []), ...h.near.flatMap((n) => n.refs)])))} label="Prática livre com todos os textos citados nesta aba" />
      <div role="list" className="grid gap-2">
        {videos.slice(0, shown).map((v) => <div role="listitem" key={v.id}><VideoRow video={v} own={own} books={books} /></div>)}
      </div>
      {shown < videos.length && (
        <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => setShown((n) => n + PAGE)}>
          Mostrar mais {Math.min(PAGE, videos.length - shown)} ({videos.length - shown} por ver)
        </Button>
      )}
    </div>
  );
}
