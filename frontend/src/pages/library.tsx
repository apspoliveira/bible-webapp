import { BookMarked, Ellipsis, FileDown, Moon, Music2, NotebookPen, Search, Sparkles, Star } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { Loading, Notice, Page, PageHeader } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Segmented, Select } from '@/components/ui/field';
import { usePageState } from '@/lib/page-state';
import { MagazineExplorer } from './magazines';
import { COLLECTION_IDS, loadCatalogue, toolUrl, treasureCount, type CollectionId, type LibraryTool } from '@/lib/library';
import { COLLECTIONS, isCatalogueQuery } from '@/lib/routes';
import { useAsync } from '@/lib/use-async';
import { HubPage } from '@/pages/hub';
import { formatNumber } from '@/lib/utils';
import { Shelves } from './library/shelves';

const TABS = COLLECTIONS.filter((item) => item.to.startsWith('/biblioteca'));
const SECTIONS = [...new Set(TABS.map((t) => t.section!))];

/**
 * The catalogue: choose a collection, find a book, open it in the reader (still the legacy page,
 * at /biblioteca/ler). Addresses that already name a book, a passage or a search go straight there.
 */
export function LibraryPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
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
      {/* one row: where to look, and the rest in a menu */}
      <div className="mb-6 flex items-center gap-2">
        <div className="w-full max-w-xs">
          <Select aria-label="Coleção" value={tab.to} onChange={(e) => navigate(e.target.value)}>
            {SECTIONS.map((section) => (
              <optgroup key={section} label={section}>
                {TABS.filter((t) => t.section === section).map((t) => (
                  <option key={t.to} value={t.to}>
                    {t.title}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </div>
        <Tools collection={collection} channel={params.get('channel') ?? ''} />
      </div>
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
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button variant="secondary" className="ml-auto">
          <Ellipsis aria-hidden /> Mais opções
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={4} className="z-[100] min-w-64 rounded-lg border border-border bg-surface p-1 text-foreground shadow-lg">
          {tools
            .filter(([, , , hidden]) => !hidden)
            .map(([tool, label, Icon]) => (
              <DropdownMenu.Item key={tool} asChild className="flex min-h-10 cursor-pointer items-center gap-2 rounded-md px-2.5 text-sm outline-none data-[highlighted]:bg-surface-2">
                <Link to={toolUrl(collection, tool, channel)}>
                  <Icon aria-hidden className="size-4 text-primary" /> {label}
                </Link>
              </DropdownMenu.Item>
            ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function Catalogue({ collection }: { collection: CollectionId }) {
  // the magazines have thousands of issues: by theme first, the list of issues on request
  if (collection === 'magazine') return <Magazines />;
  return <Issues collection={collection} />;
}

function Magazines() {
  const [view, setView] = usePageState<'themes' | 'issues'>('magazines-view', 'themes', true);
  return (
    <div className="grid gap-4">
      <Segmented label="Como procurar" value={view} onChange={setView} options={[{ value: 'themes', label: 'Por tema' }, { value: 'issues', label: 'Por número' }]} />
      {view === 'themes' ? <MagazineExplorer /> : <Issues collection="magazine" />}
    </div>
  );
}

function Issues({ collection }: { collection: CollectionId }) {
  const state = useAsync(() => loadCatalogue(collection));
  if (state.status === 'loading') return <Loading>A carregar o catálogo…</Loading>;
  if (state.status === 'error') return <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>;
  return <Shelves collection={collection} items={state.data} />;
}
