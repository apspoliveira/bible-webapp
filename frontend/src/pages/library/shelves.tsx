import { BookOpenText, ChevronRight } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Notice, Section } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, SearchInput, Select } from '@/components/ui/field';
import { collectionOf, readerUrl, recentReading, type CollectionId, type LibraryItem } from '@/lib/library';
import { Progress } from '@/components/ui/progress';
import { cn, formatNumber, normalize } from '@/lib/utils';

const PAGE = 40;
const LANGUAGES: Record<string, string> = { por: 'Português', eng: 'Inglês', spa: 'Espanhol' };
function stored(key: string) {
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}


export function Shelves({ collection, items }: { collection: CollectionId; items: LibraryItem[] }) {
  const media = collection === 'youtube' || collection === 'social';
  const [params, setParams] = useSearchParams();
  const channel = media ? (params.get('channel') ?? '') : '';
  const [query, setQuery] = useState('');
  const [language, setLanguage] = useState('');
  // same keys as the reader, so the choice holds in both
  const [type, setType] = useState(() => (collection === 'youtube' ? stored('youtubeType') : ''));
  const [onlyYoutube, setOnlyYoutube] = useState(() => stored('youtubeOnly') === '1');
  const needle = useDeferredValue(normalize(query.trim()));

  useEffect(() => {
    if (collection !== 'youtube') return;
    try {
      localStorage.setItem('youtubeType', type);
      localStorage.setItem('youtubeOnly', onlyYoutube ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, [collection, type, onlyYoutube]);

  const ofType = useMemo(
    () =>
      // YouTube entries carry no mediaType nor platform: they are videos
      items.filter((i) => (!type || (i.mediaType || 'video') === type) && !(type === 'video' && onlyYoutube && i.platform)),
    [items, type, onlyYoutube],
  );
  const channels = useMemo(() => {
    const counts = new Map<string, number>();
    if (media) for (const i of ofType) counts.set(i.channel ?? '', (counts.get(i.channel ?? '') ?? 0) + 1);
    return [...counts].sort((a, b) => a[0].localeCompare(b[0], 'pt'));
  }, [ofType, media]);
  const languages = useMemo(() => [...new Set(items.map((i) => i.language).filter((l): l is string => !!l))].sort(), [items]);
  const searchable = useMemo(() => new Map(items.map((i) => [i.id, normalize(`${i.title} ${i.channel ?? ''}`)])), [items]);

  const found = useMemo(() => {
    const words = needle.split(/\s+/).filter(Boolean);
    return ofType.filter(
      (i) =>
        (!channel || i.channel === channel) &&
        (!language || i.language === language) &&
        words.every((w) => searchable.get(i.id)!.includes(w)),
    );
  }, [ofType, channel, language, needle, searchable]);
  const groups = useMemo(() => {
    const shelves = window.LibraryGroups!.group(collection, found);
    // undated items go last: the shelf that opens first should be the newest year
    const undated = (label: string) => Number(label === 'Sem data');
    return shelves.sort((x, y) => undated(x.label) - undated(y.label));
  }, [collection, found]);

  // with a short result everything is open; otherwise the first shelf
  const openAll = found.length <= PAGE * 2;

  function chooseChannel(value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set('channel', value);
    else next.delete('channel');
    setParams(next, { replace: true });
  }

  return (
    <div className="grid gap-6">
      <ContinueReading collection={collection} />

      {!items.length ? (
        <Notice>Ainda não há nada importado nesta coleção.</Notice>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Procurar pelo título" htmlFor="library-search" className="min-w-60 flex-1">
              <SearchInput id="library-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={media ? 'Título ou canal' : 'Título'} />
            </Field>
            {collection === 'youtube' && (
              <Field label="Tipo" htmlFor="library-type">
                <Select id="library-type" value={type} onChange={(e) => setType(e.target.value)}>
                  <option value="">Vídeo e áudio</option>
                  <option value="video">Só vídeo</option>
                  <option value="audio">Só áudio</option>
                </Select>
              </Field>
            )}
            {media && (
              <Field label="Origem" htmlFor="library-channel" className="min-w-0 max-w-full sm:max-w-72">
                <Select id="library-channel" value={channel} onChange={(e) => chooseChannel(e.target.value)}>
                  <option value="">Todas as origens ({formatNumber(channels.length)})</option>
                  {channel && !channels.some(([name]) => name === channel) && <option value={channel}>{channel}</option>}
                  {channels.map(([name, count]) => (
                    <option key={name} value={name}>
                      {name} ({formatNumber(count)})
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            {languages.length > 1 && (
              <Field label="Língua" htmlFor="library-language">
                <Select id="library-language" value={language} onChange={(e) => setLanguage(e.target.value)}>
                  <option value="">Todas</option>
                  {languages.map((code) => (
                    <option key={code} value={code}>
                      {LANGUAGES[code] ?? code}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
          </div>
          {collection === 'youtube' && type === 'video' && (
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={onlyYoutube} onChange={(e) => setOnlyYoutube(e.target.checked)} />
              Só os vídeos do YouTube (sem AudioVerse, 3ABN, Amara…)
            </label>
          )}

          <p className="text-sm text-muted" aria-live="polite">
            {formatNumber(found.length)} de {formatNumber(items.length)} · {formatNumber(groups.length)} {groups.length === 1 ? 'grupo' : 'grupos'}
          </p>
          {!found.length && <Notice>Nada corresponde a estes filtros.</Notice>}
          <div className="grid gap-3">
            {groups.map((group, index) => (
              <Shelf
                key={`${group.label}|${openAll}`}
                label={group.label}
                items={group.items}
                collection={collection}
                // a newest year with only a handful of items opens together with the next one
                initiallyOpen={openAll || index === 0 || (index === 1 && groups[0].items.length < 10)}
                showChannel={media && !channel}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** What was being read in this collection. */
function ContinueReading({ collection }: { collection: CollectionId }) {
  const recent = useMemo(() => recentReading().filter((r) => collectionOf(r.id) === collection), [collection]);
  if (!recent.length) return null;
  return (
    <section aria-labelledby="continue-reading">
      <h2 id="continue-reading" className="mb-3 font-serif text-lg font-semibold">
        Continuar a ler
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {recent.map((r) => (
          <li key={r.id}>
            <Link
              to={readerUrl(collectionOf(r.id), r.id)}
              className="flex h-full flex-col gap-2 rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span className="flex items-start gap-2 font-serif font-semibold leading-snug">
                <BookOpenText className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                <span className="line-clamp-2">{r.title}</span>
              </span>
              <span className="line-clamp-1 text-sm text-muted">
                {r.sectionTitle}
                {r.total > 1 && ` · ${r.section + 1} de ${r.total}`}
              </span>
              {r.total > 1 && (
                <Progress decorative tone="primary" size="sm" value={((r.section + 1) / r.total) * 100} className="mt-auto" />
              )}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function duration(seconds: number) {
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;
}

function Shelf({
  label,
  items,
  collection,
  initiallyOpen,
  showChannel,
}: {
  label: string;
  items: LibraryItem[];
  collection: CollectionId;
  initiallyOpen: boolean;
  showChannel: boolean;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  const [shown, setShown] = useState(PAGE);
  return (
    <Section>
      <h2>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex min-h-12 w-full cursor-pointer items-center gap-2 rounded-2xl px-4 py-2 text-left font-medium focus-visible:outline-2 focus-visible:outline-primary"
        >
          <ChevronRight className={cn('size-4 shrink-0 text-muted transition-transform', open && 'rotate-90')} aria-hidden />
          <span className="min-w-0 flex-1">{label}</span>
          <span className="tabular text-sm text-muted">{formatNumber(items.length)}</span>
        </button>
      </h2>
      {/* rows are only built for open shelves: there are tens of thousands of items */}
      {open && (
        <div className="border-t border-border p-2">
          <ul className="grid gap-x-4 md:grid-cols-2">
            {items.slice(0, shown).map((item) => (
              <li key={item.id} className="min-w-0">
                <Link to={readerUrl(collection, item.id)} className="block h-full rounded-lg px-3 py-2 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-primary">
                  <span className="block break-words text-sm leading-snug">{item.title}</span>
                  <span className="mt-0.5 block text-xs text-muted">
                    {[
                      showChannel && item.channel,
                      item.date && item.date.split('-').reverse().join('/'),
                      item.duration ? duration(item.duration) : '',
                      item.language && LANGUAGES[item.language],
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {items.length > shown && (
            <Button variant="secondary" size="sm" className="m-2" onClick={() => setShown(shown + PAGE)}>
              Mostrar mais {formatNumber(Math.min(PAGE, items.length - shown))} (de {formatNumber(items.length)})
            </Button>
          )}
        </div>
      )}
    </Section>
  );
}
