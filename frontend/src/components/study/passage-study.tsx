import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, GraduationCap, LayoutList, Library, Network } from 'lucide-react';
import { Picker, Tabs, type OpenRequest, type TabSpec } from '@/components/ui/tabs';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { versesOf, type Passage } from '@/lib/passage';
import { CommentaryTab, DictionariesTab, TopicsTab } from './explain-tabs';
import { MediaTab } from './media-tab';
import { AllCollectionsTab, CollectionTab } from './sources-tab';
import { fetchVideos } from '@/lib/study-media';
import { COLLECTIONS, fetchCounts, verseKeys } from '@/lib/study-library';
import { useSimpleMode } from '@/lib/simple-mode';
import { ReferencesTab } from './references-tab';
import { SimilarTab } from './similar-tab';
import { SummaryTab } from './summary-tab';
import { TextTab } from './text-tab';
import { counted, useLinkCounts, useTheologyCounts, type Counts } from './tab-counts';
import { BeliefsTab, QuizTab, WorksTab, WrittenTab } from './theology-tab';

/** The sources of the library, each with how many of its books cite the passage, so one knows where to look. */
function LibraryGroup({ books, passage, remember, open }: { books: BibleBook[]; passage: Passage; remember?: string; open?: OpenRequest }) {
  const [counts, setCounts] = useState<Counts>({});
  const keys = useMemo(() => verseKeys(versesOf(books, passage)), [books, passage]);
  useEffect(() => {
    let alive = true;
    void fetchCounts(keys).then((found) => alive && setCounts((prev) => ({ ...prev, ...found })));
    for (const [id, group] of [['yt', ''], ['social', 'social']]) {
      fetchVideos(keys, { window: 1, type: '', group, platform: '' }).then((d) => alive && setCounts((prev) => ({ ...prev, [id]: d.total || d.videos.length })), () => undefined);
    }
    return () => {
      alive = false;
    };
  }, [keys]);
  return (
    <Picker
      label="Fonte"
      remember={remember}
      open={open}
      tabs={[
        ...COLLECTIONS.map((spec) => ({ id: spec.id, label: counted(counts, spec.id, spec.label), content: <CollectionTab books={books} passage={passage} spec={spec} /> })),
        { id: 'yt', label: counted(counts, 'yt', 'Vídeos e áudios'), content: <MediaTab books={books} passage={passage} /> },
        { id: 'social', label: counted(counts, 'social', 'Redes sociais'), content: <MediaTab books={books} passage={passage} social /> },
        { id: 'lib', label: 'Todas as coleções', content: <AllCollectionsTab books={books} passage={passage} /> },
      ]}
    />
  );
}

type GroupProps = { books: BibleBook[]; passage: Passage; remember?: string; open?: OpenRequest };

/** Ligações, each tab with how much it has for the passage. */
function LinksGroup({ books, passage, remember, open }: GroupProps) {
  const counts = useLinkCounts(books, passage);
  return (
    <Tabs
      compact
      label="Ligações"
      remember={remember}
      open={open}
      tabs={[
        { id: 'tsk', label: counted(counts, 'tsk', 'Cruzadas (TSK)'), content: <ReferencesTab books={books} passage={passage} /> },
        { id: 'similar', label: counted(counts, 'similar', 'Parecidos'), content: <SimilarTab books={books} passage={passage} /> },
        { id: 'topics', label: counted(counts, 'topics', 'Temas'), content: <TopicsTab books={books} passage={passage} /> },
      ]}
    />
  );
}

/** Teologia, the same way. */
function TheologyGroup({ books, passage, remember, open }: GroupProps) {
  const counts = useTheologyCounts(books, passage);
  return (
    <Tabs
      compact
      label="Teologia"
      remember={remember}
      open={open}
      tabs={[
        { id: 'beliefs', label: counted(counts, 'beliefs', 'Crenças'), content: <BeliefsTab books={books} passage={passage} /> },
        { id: 'quiz', label: counted(counts, 'quiz', 'Quiz'), content: <QuizTab books={books} passage={passage} /> },
        { id: 'written', label: counted(counts, 'written', 'Escrever'), content: <WrittenTab books={books} passage={passage} /> },
        { id: 'works', label: counted(counts, 'works', 'Obras'), content: <WorksTab books={books} passage={passage} /> },
      ]}
    />
  );
}

/**
 * The study of one passage, a summary first, then four groups by what one wants to do: read it (Texto), relate it to other texts
 * (Ligações), see who speaks about it (Biblioteca) and study the doctrine (Teologia).
 */
export function PassageStudy({ books, passage, rememberTabs }: { books: BibleBook[]; passage: Passage; rememberTabs?: string }) {
  const [asked, setAsked] = useState<{ group: string; section: string; at: number }>();
  const root = useRef<HTMLDivElement>(null);
  // the scripts that find references, keep the memorisation list and look words up (the page may not have loaded them)
  const [simple] = useSimpleMode();
  const [ready, setReady] = useState(() => !!window.BibleRefs && !!window.BibleMemoList && !!window.ExtraDicts);
  useEffect(() => {
    if (ready) return;
    let alive = true;
    loadGroups(['refs', 'memoList', 'dataLoader', 'lookups']).then(() => alive && setReady(true), () => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, [ready]);
  if (!ready) return null;
  const go = (group: string, section: string) => {
    setAsked((prev) => ({ group, section, at: (prev?.at ?? 0) + 1 }));
    root.current?.scrollIntoView?.({ block: 'start' });
  };
  const request = (group: string) => (asked?.group === group ? { id: asked.section, at: asked.at } : undefined);
  const section = (id: string, label: string, tabs: TabSpec[]) => (
    <Tabs compact label={label} remember={rememberTabs && `${rememberTabs}:${id}`} tabs={tabs} open={request(id)} />
  );
  const groups: TabSpec[] = [
    {
      id: 'g-summary',
      label: 'Resumo',
      icon: <LayoutList aria-hidden className="size-4" />,
      content: <SummaryTab books={books} passage={passage} onOpen={go} />,
    },
    {
      id: 'g-text',
      label: 'Texto',
      icon: <BookOpen aria-hidden className="size-4" />,
      content: section('g-text', 'Texto', [
        { id: 'bible', label: 'Bíblia', content: <TextTab books={books} passage={passage} /> },
        { id: 'comm', label: 'Comentário', content: <CommentaryTab books={books} passage={passage} /> },
        { id: 'dicts', label: 'Dicionários', content: <DictionariesTab books={books} passage={passage} /> },
      ]),
    },
    {
      id: 'g-links',
      label: 'Ligações',
      icon: <Network aria-hidden className="size-4" />,
      content: <LinksGroup books={books} passage={passage} remember={rememberTabs && `${rememberTabs}:g-links`} open={request('g-links')} />,
    },
    {
      id: 'g-library',
      label: 'Biblioteca',
      icon: <Library aria-hidden className="size-4" />,
      content: (
        <LibraryGroup books={books} passage={passage} remember={rememberTabs && `${rememberTabs}:g-library`} open={request('g-library')} />
      ),
    },
    {
      id: 'g-theology',
      label: 'Teologia',
      icon: <GraduationCap aria-hidden className="size-4" />,
      content: <TheologyGroup books={books} passage={passage} remember={rememberTabs && `${rememberTabs}:g-theology`} open={request('g-theology')} />,
    },
  ];
  // the simple mode keeps the summary, the text and the links; the library and theology come back in the full one
  const shown = simple ? groups.filter((g) => ['g-summary', 'g-text', 'g-links'].includes(g.id)) : groups;
  const openGroup = asked && shown.some((g) => g.id === asked.group) ? { id: asked.group, at: asked.at } : undefined;
  return (
    <div ref={root}>
      <Tabs compact sticky variant="pill" label="Estudo da passagem" tabs={shown} remember={rememberTabs && `${rememberTabs}:group`} open={openGroup} />
    </div>
  );
}
