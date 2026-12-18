import { useSearchParams } from 'react-router';
import { Loading, Notice, Page, PageHeader } from '@/components/page';
import { PassageStudy } from '@/components/study/passage-study';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { formatPassage, passageFromKey, passageFromRef } from '@/lib/passage';
import { useAsync } from '@/lib/use-async';

async function load() {
  await loadGroups(['bible']);
  return window.BIBLE_PT as BibleBook[];
}

/** Work in progress: the passage study rewritten in React (/estudar/estudo?ref=42.3.16 or ?passagem=42.3.16.3.16). */
export function PassageStudyPage() {
  const [params] = useSearchParams();
  const state = useAsync(load);
  const passage = passageFromKey(params.get('passagem')) ?? passageFromRef(params.get('ref')) ?? passageFromRef('42.3.16');
  return (
    <Page>
      <PageHeader title={state.status === 'ready' && passage ? formatPassage(passage, state.data) : 'Estudo da passagem'} description="Versão em React, em migração separador a separador." />
      {state.status === 'loading' && <Loading>A carregar a Bíblia…</Loading>}
      {state.status === 'error' && <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>}
      {state.status === 'ready' && passage && <PassageStudy books={state.data} passage={passage} />}
    </Page>
  );
}
