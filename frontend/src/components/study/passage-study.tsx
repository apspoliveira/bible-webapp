import { useEffect, useState } from 'react';
import { BookOpen, GraduationCap, Library, MessageSquareText, Network, PlaySquare } from 'lucide-react';
import { Tabs, type TabSpec } from '@/components/ui/tabs';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import type { Passage } from '@/lib/passage';
import { CommentaryTab, DictionariesTab, TopicsTab } from './explain-tabs';
import { MediaTab } from './media-tab';
import { AllCollectionsTab, CollectionTab } from './sources-tab';
import { COLLECTIONS } from '@/lib/study-library';
import { ReferencesTab } from './references-tab';
import { SimilarTab } from './similar-tab';
import { TextTab } from './text-tab';
import { BeliefsTab, QuizTab, WorksTab, WrittenTab } from './theology-tab';

/**
 * The study of one passage: what src/js/sabbath-school-study.js renderPassage builds, one tab at a time.
 * Six groups (Bíblia, Explicar, Referências, Fontes, Vídeos, Teologia); a group shows only when it has a tab.
 * Migrated so far: Bíblia (Texto, Original) Explicar (Comentário, Dicionários, Temas) Referências (TSK), Fontes (collections) and Vídeos (videos, audios, social posts).
 */
export function PassageStudy({ books, passage, rememberTabs, startAt }: { books: BibleBook[]; passage: Passage; rememberTabs?: string; startAt?: { group: string; sub: Record<string, string> } }) {
  // the scripts that find references, keep the memorisation list and look words up (the page may not have loaded them)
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
  const groups: TabSpec[] = [
    {
      id: 'g-bible',
      label: 'Bíblia',
      icon: <BookOpen aria-hidden className="size-4" />,
      content: <TextTab books={books} passage={passage} />,
    },
    {
      id: 'g-explain',
      label: 'Explicar',
      icon: <MessageSquareText aria-hidden className="size-4" />,
      content: (
        <Tabs compact
          label="Explicar"
          remember={rememberTabs && `${rememberTabs}:g-explain`}
          defaultId={startAt?.sub['g-explain']}
          tabs={[
            { id: 'comm', label: 'Comentário', content: <CommentaryTab books={books} passage={passage} /> },
            { id: 'dicts', label: 'Dicionários', content: <DictionariesTab books={books} passage={passage} /> },
            { id: 'topics', label: 'Temas', content: <TopicsTab books={books} passage={passage} /> },
          ]}
        />
      ),
    },
    {
      id: 'g-refs',
      label: 'Referências',
      icon: <Network aria-hidden className="size-4" />,
      content: (
        <Tabs compact
          label="Referências"
          remember={rememberTabs && `${rememberTabs}:g-refs`}
          defaultId={startAt?.sub['g-refs']}
          tabs={[
            { id: 'tsk', label: 'Cruzadas (TSK)', content: <ReferencesTab books={books} passage={passage} /> },
            { id: 'similar', label: 'Parecidos', content: <SimilarTab books={books} passage={passage} /> },
          ]}
        />
      ),
    },
    {
      id: 'g-sources',
      label: 'Fontes',
      icon: <Library aria-hidden className="size-4" />,
      content: (
        <Tabs compact
          label="Fontes"
          remember={rememberTabs && `${rememberTabs}:g-sources`}
          defaultId={startAt?.sub['g-sources']}
          tabs={[
            ...COLLECTIONS.map((spec) => ({ id: spec.id, label: spec.label, content: <CollectionTab books={books} passage={passage} spec={spec} /> })),
            { id: 'lib', label: 'Todas as coleções', content: <AllCollectionsTab books={books} passage={passage} /> },
          ]}
        />
      ),
    },
    {
      id: 'g-media',
      label: 'Vídeos',
      icon: <PlaySquare aria-hidden className="size-4" />,
      content: (
        <Tabs compact
          label="Vídeos"
          remember={rememberTabs && `${rememberTabs}:g-media`}
          defaultId={startAt?.sub['g-media']}
          tabs={[
            { id: 'yt', label: 'Vídeos e áudios', content: <MediaTab books={books} passage={passage} /> },
            { id: 'social', label: 'Redes sociais', content: <MediaTab books={books} passage={passage} social /> },
          ]}
        />
      ),
    },
    {
      id: 'g-theology',
      label: 'Teologia',
      icon: <GraduationCap aria-hidden className="size-4" />,
      content: (
        <Tabs compact
          label="Teologia"
          remember={rememberTabs && `${rememberTabs}:g-theology`}
          defaultId={startAt?.sub['g-theology']}
          tabs={[
            { id: 'beliefs', label: 'Crenças', content: <BeliefsTab books={books} passage={passage} /> },
            { id: 'quiz', label: 'Quiz', content: <QuizTab books={books} passage={passage} /> },
            { id: 'written', label: 'Escrever', content: <WrittenTab books={books} passage={passage} /> },
            { id: 'works', label: 'Obras', content: <WorksTab books={books} passage={passage} /> },
          ]}
        />
      ),
    },
  ];
  // A single group needs no tab row.
  if (groups.length === 1) return <>{groups[0].content}</>;
  return <Tabs compact variant="pill" label="Estudo da passagem" tabs={groups} remember={rememberTabs && `${rememberTabs}:group`} defaultId={startAt?.group} />;
}
