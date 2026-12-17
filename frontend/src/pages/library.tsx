import { BookMarked, BookOpenText, ChevronRight, FileDown, Moon, Music2, NotebookPen, Search, Sparkles, Star } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router';
import { Loading, Notice, Page, PageHeader, Section } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, SearchInput, Select } from '@/components/ui/field';
import { collectionOf, COLLECTION_IDS, loadCatalogue, readerUrl, recentReading, toolUrl, treasureCount, type CollectionId, type LibraryItem, type LibraryTool } from '@/lib/library';
import { COLLECTIONS, isCatalogueQuery } from '@/lib/routes';
import { useAsync } from '@/lib/use-async';
import { HubPage } from '@/pages/hub';
import { cn, formatNumber, normalize } from '@/lib/utils';

const TABS = COLLECTIONS.filter((item) => item.to.startsWith('/biblioteca'));
const SECTIONS = [...new Set(TABS.map((t) => t.section!))];
const PAGE = 40;
const LANGUAGES: Record<string, string> = { por: 'Português', eng: 'Inglês', spa: 'Espanhol' };

/**
 * The catalogue: choose a collection, find a book, open it in the reader (still the legacy page,
 * at /biblioteca/ler). Addresses that already name a book, a passage or a search go straight there.
 */
export function LibraryPage() {
  const [params] = useSearchParams();
  const { search } = useLocation();
  // no collection chosen: the entry page, with the collections grouped by kind
  if (!search) return <HubPage />;
  if (!isCatalogueQuery(params)) return <Navigate to={`/biblioteca/ler${search}`} replace />;
  const wanted = params.get('collection') ?? '';
  const collection = (COLLECTION_IDS as readonly string[]).includes(wanted) ? (wanted as CollectionId) : '';
  const tab = TABS.find((t) => (new URLSearchParams(t.to.split('?')[1]).get('collection') ?? '') === collection)!;
  return (
    <Page>
      <PageHeader title={tab.title} description={tab.description} />
      {/* three kinds of collection; on a phone each row scrolls sideways */}
      <nav aria-label="Coleções" className="mb-6 grid gap-1">
        {SECTIONS.map((section) => (
          <div key={section} className="flex items-center gap-2">
            <span className="w-24 shrink-0 text-xs font-bold uppercase tracking-[0.14em] text-muted">{section}</span>
            <div className="flex min-w-0 gap-1.5 overflow-x-auto py-1 sm:flex-wrap sm:overflow-visible">
              {TABS.filter((t) => t.section === section).map((t) => (
                <Link
                  key={t.to}
                  to={t.to}
                  // keep the current collection in sight
                  ref={t === tab ? (el) => el?.scrollIntoView({ block: 'nearest', inline: 'center' }) : undefined}
                  aria-current={t === tab ? 'page' : undefined}
                  className={cn(
                    'inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                    t === tab ? 'border-transparent bg-primary text-primary-foreground shadow-[0_10px_18px_-12px_var(--primary)]' : 'border-border bg-surface text-muted hover:-translate-y-px hover:border-primary/40 hover:text-foreground',
                  )}
                >
                  <t.icon className="size-4" aria-hidden />
                  {t.title}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </nav>
      <Tools collection={collection} channel={params.get('channel') ?? ''} />
      {/* one instance per collection: its own loading and filters */}
      <Catalogue key={collection} collection={collection} />
    </Page>
  );
}

/** Everything the reader offers besides opening a book. */
function Tools({ collection, channel }: { collection: CollectionId; channel: string }) {
  const treasures = treasureCount();
  const tools: [LibraryTool, string, typeof Search, boolean?][] = [
    ['versiculo', 'Procurar por versículo', BookMarked],
    ['texto', 'Pesquisar no texto', Search],
    ['exportar', 'Exportar referências (TXT)', FileDown],
    ['diario', 'Diário espiritual e oração', NotebookPen],
    ['tesouros', treasures ? `Tesouros e promessas (${formatNumber(treasures)})` : 'Tesouros e promessas', Star],
    ['meditacao', 'Modo meditação', Moon],
    ['temas', 'Inspiração diária e temas', Sparkles, collection !== 'prophecy'],
    ['letras', 'Pesquisar letras (Musixmatch)', Music2, collection !== 'music'],
  ];
  return (
    <nav aria-label="Opções da biblioteca" className="mb-6 flex flex-wrap gap-2">
      {tools
        .filter(([, , , hidden]) => !hidden)
        .map(([tool, label, Icon]) => (
          <Button key={tool} asChild variant="secondary" size="sm">
            <Link to={toolUrl(collection, tool, channel)}>
              <Icon /> {label}
            </Link>
          </Button>
        ))}
    </nav>
  );
}

function stored(key: string) {
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

function Catalogue({ collection }: { collection: CollectionId }) {
  const state = useAsync(() => loadCatalogue(collection));
  if (state.status === 'loading') return <Loading>A carregar o catálogo…</Loading>;
  if (state.status === 'error') return <Notice tone="error">{state.error}</Notice>;
  return <Shelves collection={collection} items={state.data} />;
}

function Shelves({ collection, items }: { collection: CollectionId; items: LibraryItem[] }) {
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
      <ContinueReading />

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

function ContinueReading() {
  const recent = useMemo(() => recentReading(), []);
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
                <span className="mt-auto block h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
                  <span className="block h-full bg-primary" style={{ width: `${Math.min(100, ((r.section + 1) / r.total) * 100)}%` }} />
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function duration(seconds: number) {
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
