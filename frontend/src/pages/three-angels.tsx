import { useEffect } from 'react';
import { Loading, Notice, Page, PageHeader } from '@/components/page';
import { TopicsView } from '@/components/theology/topics-view';
import { THREE_ANGELS } from '@/data/tres-anjos';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { useAsync } from '@/lib/use-async';

async function load() {
  await loadGroups(['bible']);
  return window.BIBLE_PT as BibleBook[];
}

/** The three angels' messages of Revelation 14: outline, key texts and the works of the library for each topic. */
export function ThreeAngelsPage() {
  const state = useAsync(load);
  useEffect(() => {
    document.title = 'Mensagens dos três anjos · Estudo bíblico';
  }, []);
  return (
    <Page>
      <PageHeader title="Mensagens dos três anjos" description="Apocalipse 14:6-12: o evangelho eterno, a queda de Babilónia e o aviso contra a besta, como os adventistas os leem, com os textos e as obras da biblioteca." />
      {state.status === 'loading' && <Loading>A carregar a Bíblia…</Loading>}
      {state.status === 'error' && <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>}
      {state.status === 'ready' && <TopicsView books={state.data} data={THREE_ANGELS} />}
    </Page>
  );
}
