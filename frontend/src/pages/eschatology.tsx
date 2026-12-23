import { useEffect } from 'react';
import { useSearchParams } from 'react-router';
import { Loading, Notice, Page, PageHeader } from '@/components/page';
import { TopicsView } from '@/components/theology/topics-view';
import { Segmented } from '@/components/ui/field';
import { ESCHATOLOGY } from '@/data/escatologia';
import { THREE_ANGELS } from '@/data/tres-anjos';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { useAsync } from '@/lib/use-async';

async function load() {
  await loadGroups(['bible']);
  return window.BIBLE_PT as BibleBook[];
}

/**
 * The doctrine of the last things in Adventist theology, and the three angels' messages of Revelation 14 (?ver=tres-anjos):
 * outline, key texts and the works of the library that deal with each topic.
 */
export function EschatologyPage() {
  const state = useAsync(load);
  const [params, setParams] = useSearchParams();
  const angels = params.get('ver') === 'tres-anjos';
  useEffect(() => {
    document.title = `${angels ? 'Mensagens dos três anjos' : 'Escatologia adventista'} · Estudo bíblico`;
  }, [angels]);
  return (
    <Page>
      <PageHeader title="Escatologia adventista" description="As últimas coisas segundo a teologia adventista, das profecias de Daniel à nova terra, e as mensagens dos três anjos de Apocalipse 14, com os textos e as obras da biblioteca." />
      <Segmented label="O que ver" value={angels ? 'tres-anjos' : 'temas'} onChange={(v) => setParams(v === 'temas' ? {} : { ver: v }, { replace: true })} options={[{ value: 'temas', label: 'As últimas coisas' }, { value: 'tres-anjos', label: 'Os três anjos' }]} />
      <div className="mt-4">
        {state.status === 'loading' && <Loading>A carregar a Bíblia…</Loading>}
        {state.status === 'error' && <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>}
        {state.status === 'ready' && <TopicsView key={angels ? 'anjos' : 'temas'} books={state.data} data={angels ? THREE_ANGELS : ESCHATOLOGY} />}
      </div>
    </Page>
  );
}
