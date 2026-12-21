import { Minus, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Loading, Notice, Page, PageHeader, Section } from '@/components/page';
import { Button } from '@/components/ui/button';
import { SearchInput, Select } from '@/components/ui/field';
import { useAsync } from '@/lib/use-async';
import { cn, normalize } from '@/lib/utils';

interface Song {
  id: string;
  title: string;
  album: string;
  year: string;
}
interface Artist {
  id: string;
  name: string;
  songs: Song[];
}

/** The lyrics saved from the importer (spotify.html → «Letra minha»): data/spotify/index.json and data/spotify/lyrics/<artist>/<song>.txt. */
async function load(): Promise<Artist[]> {
  const response = await fetch('/data/spotify/index.json', { cache: 'no-store' });
  if (response.status === 404) return [];
  if (!response.ok) throw new Error('Não foi possível ler a lista de letras (erro ' + response.status + ').');
  const data = (await response.json()) as { artists?: Artist[] };
  return Array.isArray(data.artists) ? data.artists : [];
}

export function SongLyricsPage() {
  const state = useAsync(load);
  return (
    <Page>
      <PageHeader
        title="As minhas letras"
        description="Letras de músicas que guardou no importador (Spotify → «Letra minha»), para ler aqui com calma."
      />
      {state.status === 'loading' && <Loading>A carregar…</Loading>}
      {state.status === 'error' && <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>}
      {state.status === 'ready' && (state.data.length ? <Reader artists={state.data} /> : (
        <Notice>
          Ainda não guardou nenhuma letra. No importador (<code>localhost:8792/spotify.html</code>), leia um artista e, em cada faixa, use «Letra minha» para colar ou carregar a letra e guardá-la.
        </Notice>
      ))}
    </Page>
  );
}

function Reader({ artists }: { artists: Artist[] }) {
  const [artistId, setArtistId] = useState(artists[0].id);
  const [query, setQuery] = useState('');
  const [songId, setSongId] = useState<string | null>(null);
  const [size, setSize] = useState(20);
  const artist = artists.find((a) => a.id === artistId) ?? artists[0];
  const songs = useMemo(() => {
    const q = normalize(query);
    return artist.songs.filter((s) => !q || normalize(s.title + ' ' + s.album).includes(q));
  }, [artist, query]);
  const song = artist.songs.find((s) => s.id === songId) ?? null;

  return (
    <div className="grid gap-6 lg:grid-cols-[20rem_1fr]">
      <Section className="flex flex-col gap-3 p-4 lg:max-h-[75vh] lg:overflow-y-auto">
        {artists.length > 1 && (
          <Select aria-label="Artista" value={artist.id} onChange={(e) => { setArtistId(e.target.value); setSongId(null); }}>
            {artists.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.songs.length})</option>)}
          </Select>
        )}
        <SearchInput aria-label="Procurar música" placeholder="Procurar música…" value={query} onChange={(e) => setQuery(e.target.value)} />
        <p className="text-sm text-muted">{artist.name} · {songs.length} {songs.length === 1 ? 'letra' : 'letras'}</p>
        <ul className="flex flex-col gap-1">
          {songs.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => setSongId(s.id)}
                aria-current={s.id === song?.id}
                className={cn(
                  'w-full cursor-pointer rounded-lg px-3 py-2 text-left',
                  s.id === song?.id ? 'bg-primary-soft font-semibold text-primary' : 'hover:bg-surface-2',
                )}
              >
                <span className="block">{s.title}</span>
                <span className="block text-sm text-muted">{[s.album, s.year].filter(Boolean).join(' · ')}</span>
              </button>
            </li>
          ))}
        </ul>
      </Section>
      <Section className="min-h-64 p-5">
        {song ? (
          <Lyric key={song.id} artist={artist} song={song} size={size} setSize={setSize} />
        ) : (
          <p className="text-muted">Escolha uma música à esquerda para ler a letra.</p>
        )}
      </Section>
    </div>
  );
}

function Lyric({ artist, song, size, setSize }: { artist: Artist; song: Song; size: number; setSize: (n: number) => void }) {
  const state = useAsync(async () => {
    const response = await fetch(`/data/spotify/lyrics/${artist.id}/${song.id}.txt`, { cache: 'no-store' });
    if (!response.ok) throw new Error('Não foi possível ler esta letra (erro ' + response.status + ').');
    return response.text();
  });
  return (
    <article className="flex flex-col gap-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-semibold">{song.title}</h2>
          <p className="text-sm text-muted">{artist.name}{song.album ? ' · ' + song.album : ''}{song.year ? ' · ' + song.year : ''}</p>
        </div>
        <div className="flex items-center gap-1" role="group" aria-label="Tamanho do texto">
          <Button size="icon" variant="secondary" aria-label="Diminuir o texto" onClick={() => setSize(Math.max(14, size - 2))}><Minus /></Button>
          <span className="tabular w-10 text-center text-sm">{size}px</span>
          <Button size="icon" variant="secondary" aria-label="Aumentar o texto" onClick={() => setSize(Math.min(40, size + 2))}><Plus /></Button>
        </div>
      </header>
      {state.status === 'loading' && <Loading>A carregar a letra…</Loading>}
      {state.status === 'error' && <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>}
      {state.status === 'ready' && <div className="whitespace-pre-wrap font-serif leading-relaxed" style={{ fontSize: size }}>{state.data}</div>}
    </article>
  );
}
