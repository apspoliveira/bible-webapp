import { passageFromRef, type Passage } from '@/lib/passage';

/** A moment of a transcript that cites verses. */
export interface Near {
  line: number;
  start: number;
  text: string;
  refs: string[];
}
export interface Hit {
  line: number;
  start: number;
  text: string;
  refs: string[];
  allRefs?: string[];
  before?: string;
  after?: string;
  near: Near[];
}
/** A video, audio or social post whose transcript cites the passage (serve.py /youtube-verses). */
export interface Video {
  id: string;
  title: string;
  channel?: string;
  speakers?: string[];
  language?: string;
  videoId?: string;
  platform?: string;
  platformName?: string;
  mediaType?: string;
  media?: string;
  url?: string;
  license?: string;
  approximateTiming?: boolean;
  transcript?: string;
  lineCount: number;
  refs: string[];
  hits: Hit[];
  nearCount?: number;
}
export interface VideoResults {
  imported: number;
  total: number;
  videos: Video[];
}
export interface Transcript {
  lines: string[];
  starts: number[];
}

export const WHOLE_VIDEO = 21600; // seconds: «all the video»
const NEAR_KEY = 'ssNearMinutes.v1';
const CLIP_MARGIN = 30;

export function clock(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor(seconds / 60) % 60;
  const s = Math.floor(seconds % 60);
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : String(m)}:${String(s).padStart(2, '0')}`;
}

export function shortClock(seconds: number): string {
  const s = Math.abs(seconds);
  return s < 60 ? `${s} s` : clock(s).replace(/^0:/, '');
}

export function platformName(v: Video): string {
  return v.platformName || (v.videoId ? 'YouTube' : 'a fonte');
}

export function platformKind(v: Video): 'youtube' | 'instagram' | 'whatsapp' | 'facebook' | 'video' | 'audio' {
  if (v.videoId) return 'youtube';
  if (v.platform === 'instagram' || v.platform === 'whatsapp' || v.platform === 'facebook') return v.platform;
  return v.mediaType === 'video' ? 'video' : 'audio';
}

export function pageHref(v: Video): string {
  return v.videoId ? `https://www.youtube.com/watch?v=${encodeURIComponent(v.videoId)}` : v.url || v.media || '#';
}

/** Amara's video files (Hope Channel) are gone from their servers: only the page and the transcript remain. */
export function noFile(v: Video): boolean {
  return v.platform === 'amara';
}

export function mediaHref(v: Video, start: number): string {
  if (noFile(v)) return pageHref(v);
  if (v.videoId) return pageHref(v) + (start ? `&t=${start}s` : '');
  return v.media ? v.media + (start ? `#t=${start}` : '') : pageHref(v);
}

export function watchLabel(v: Video): string {
  if (v.platform === 'podcasts') return 'Página do episódio';
  if (v.platform === 'amara') return 'Ver o vídeo';
  if (v.platform === '3abn') return 'Transcrição na 3ABN';
  return `Ver no ${platformName(v)}`;
}

export function originText(v: Video): string {
  return v.videoId ? `YouTube · ${v.channel}` : (v.channel ?? '') + (v.speakers?.length ? ` · ${v.speakers.join(', ')}` : '');
}

/** The excerpt played under a moment: 30 s before it to 30 s after the time it takes to say the paragraph. */
export function clipRange(start: number, text: string): { from: number; to: number } {
  const words = text.split(/\s+/).filter(Boolean).length;
  const s = Math.floor(start || 0);
  return { from: Math.max(0, s - CLIP_MARGIN), to: s + Math.min(90, Math.round(words / 2.3)) + CLIP_MARGIN };
}

/** Nothing to play: 3ABN publishes only the transcript, Amara's files are gone. */
export function canPlay(v: Video): boolean {
  return !!v.videoId || (!!v.media && !noFile(v));
}

export function transcriptHref(id: string): string {
  return `/biblioteca/ler?collection=youtube&studyBook=${encodeURIComponent(id)}`;
}

/** The paragraph of the transcript that starts at (or just before) this second; -1 when none. */
export function lineOfMoment(t: Transcript, start: number): number {
  let found = -1;
  for (let l = 0; l < t.starts.length; l++) {
    if (t.starts[l] <= (start || 0) + 0.5) found = l;
    else break;
  }
  return found;
}

export interface Minutes {
  before: number | null;
  after: number | null;
}

export function readMinutes(): Minutes {
  try {
    const saved = JSON.parse(localStorage.getItem(NEAR_KEY) || 'null') as Record<string, unknown> | null;
    const ok = (x: unknown) => (typeof x === 'number' && x >= 0 ? x : null);
    return saved && typeof saved === 'object' ? { before: ok(saved.before), after: ok(saved.after) } : { before: null, after: null };
  } catch {
    return { before: null, after: null };
  }
}

export function saveMinutes(m: Minutes): void {
  try {
    localStorage.setItem(NEAR_KEY, JSON.stringify(m));
  } catch {
    /* storage full or off */
  }
}

/** Seconds of each side to look at (null minutes = the whole video). */
export function limitsOf(m: Minutes): { before: number; after: number } {
  return { before: m.before === null ? WHOLE_VIDEO : Math.round(m.before * 60), after: m.after === null ? WHOLE_VIDEO : Math.round(m.after * 60) };
}

/** Keeps the nearby moments inside the chosen time window and counts the other verses a video cites. */
export function applyWindow(videos: Video[], own: Set<string>, limits: { before: number; after: number }): Video[] {
  const inside = (delta: number) => (delta < 0 ? -delta <= limits.before : delta <= limits.after);
  return videos.map((v) => {
    const hits = v.hits.map((h) => ({ ...h, near: (h.near ?? []).filter((n) => inside((n.start || 0) - (h.start || 0))) }));
    const refs = new Set<string>();
    for (const h of hits) {
      for (const r of h.allRefs ?? []) if (!own.has(r)) refs.add(r);
      for (const n of h.near) for (const r of n.refs) if (!own.has(r)) refs.add(r);
    }
    return { ...v, hits, nearCount: refs.size };
  });
}

export type MediaSort = 'near' | 'moments' | 'channel';

export function filterAndSort(videos: Video[], query: string, how: MediaSort): Video[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const list = videos.filter((v) => {
    const hay = `${v.title || ''} ${v.channel || ''} ${v.hits.map((h) => h.text || '').join(' ')}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
  return list.sort((a, b) => {
    if (how === 'channel') return String(a.channel || '').localeCompare(String(b.channel || '')) || b.lineCount - a.lineCount;
    if (how === 'moments') return b.lineCount - a.lineCount || (b.nearCount ?? 0) - (a.nearCount ?? 0);
    return (b.nearCount ?? 0) - (a.nearCount ?? 0) || b.lineCount - a.lineCount;
  });
}

/** The other verses a video cites near this passage, with the closest distance in seconds (0 = same moment). */
export function nearVerses(v: Video, own: Set<string>): { ref: string; when: number }[] {
  const when = new Map<string, number>();
  const note = (ref: string, delta: number) => {
    if (own.has(ref)) return;
    const cur = when.get(ref);
    if (cur === undefined || Math.abs(delta) < Math.abs(cur)) when.set(ref, delta);
  };
  for (const h of v.hits) {
    for (const r of h.allRefs ?? []) note(r, 0);
    for (const n of h.near) for (const r of n.refs) note(r, (n.start || 0) - (h.start || 0));
  }
  return [...when.entries()]
    .map(([ref, w]) => ({ ref, when: w }))
    .sort((a, b) => {
      const x = a.ref.split('.').map(Number);
      const y = b.ref.split('.').map(Number);
      return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
    });
}

export function fetchVideos(keys: string[], opts: { window: number; type: string; group: string; platform: string }): Promise<VideoResults> {
  const q = `refs=${keys.slice(0, 3000).join(',')}&limit=50&hits=50&window=${opts.window}${opts.type ? `&type=${opts.type}` : ''}${opts.group ? `&group=${opts.group}` : ''}${opts.platform ? `&platform=${opts.platform}` : ''}`;
  return fetch(`/youtube-verses?${q}`, { cache: 'no-cache' }).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json() as Promise<VideoResults>;
  });
}

/** The videos that cite any of the verses (best first), with up to `hits` moments each. */
export function fetchVerseVideos(keys: string[], limit: number, hits: number): Promise<VideoResults> {
  return fetch(`/youtube-verses?refs=${keys.slice(0, 3000).join(',')}&limit=${limit}&hits=${hits}`, { cache: 'no-cache' }).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json() as Promise<VideoResults>;
  });
}

const transcripts = new Map<string, Promise<Transcript>>();

/** The transcript of a video (the lines of its paragraphs and their times), fetched once. */
export function loadTranscript(id: string): Promise<Transcript> {
  let t = transcripts.get(id);
  if (!t) {
    t = fetch(`/youtube-item?id=${encodeURIComponent(id)}`, { cache: 'no-cache' })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<Transcript>;
      })
      .catch((error) => {
        transcripts.delete(id);
        throw error;
      });
    transcripts.set(id, t);
  }
  return t;
}

export function refPassage(ref: string): Passage | null {
  return passageFromRef(ref);
}
