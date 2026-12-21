import { useEffect } from 'react';
import { Loading, Notice, Page, PageHeader } from '@/components/page';
import { TopicsView } from '@/components/theology/topics-view';
import { ESCHATOLOGY } from '@/data/escatologia';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { useAsync } from '@/lib/use-async';

async function load() {
  await loadGroups(['bible']);
  return window.BIBLE_PT as BibleBook[];
}

/** The doctrine of the last things in Adventist theology: outline, key texts and the works of the library that deal with each topic. */
export function EschatologyPage() {
  const state = useAsync(load);
  useEffect(() => {
    document.title = 'Escatologia adventista · Estudo bíblico';
  }, []);
  return (
    <Page>
      <PageHeader title="Escatologia adventista" description="As últimas coisas segundo a teologia adventista: método, Daniel, juízo, segunda vinda, milénio e nova terra, com os textos e as obras da biblioteca." />
      {state.status === 'loading' && <Loading>A carregar a Bíblia…</Loading>}
      {state.status === 'error' && <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>}
      {state.status === 'ready' && <TopicsView books={state.data} data={ESCHATOLOGY} />}
    </Page>
  );
}
