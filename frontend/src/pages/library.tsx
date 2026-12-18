import { BookMarked, FileDown, Moon, Music2, NotebookPen, Search, Sparkles, Star } from 'lucide-react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router';
import { Loading, Notice, Page, PageHeader } from '@/components/page';
import { Button } from '@/components/ui/button';
import { COLLECTION_IDS, loadCatalogue, toolUrl, treasureCount, type CollectionId, type LibraryTool } from '@/lib/library';
import { COLLECTIONS, isCatalogueQuery } from '@/lib/routes';
import { useAsync } from '@/lib/use-async';
import { HubPage } from '@/pages/hub';
import { cn, formatNumber } from '@/lib/utils';
import { Shelves } from './library/shelves';

const TABS = COLLECTIONS.filter((item) => item.to.startsWith('/biblioteca'));
const SECTIONS = [...new Set(TABS.map((t) => t.section!))];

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

function Catalogue({ collection }: { collection: CollectionId }) {
  const state = useAsync(() => loadCatalogue(collection));
  if (state.status === 'loading') return <Loading>A carregar o catálogo…</Loading>;
  if (state.status === 'error') return <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>;
  return <Shelves collection={collection} items={state.data} />;
}
