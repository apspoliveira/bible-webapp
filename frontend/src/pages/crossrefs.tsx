import { Link } from 'react-router';
import { Loading, Notice, Page, PageHeader } from '@/components/page';
import { Button } from '@/components/ui/button';
import { useAsync } from '@/lib/use-async';
import { Explorer } from './crossrefs/explorer';
import { load } from './crossrefs/shared';

export function CrossrefsPage() {
  const state = useAsync(load);
  return (
    <Page>
      <PageHeader
        title="Explorar referências"
        description="Percorra as ligações do Treasury of Scripture Knowledge a partir de qualquer versículo."
        actions={
          <Button asChild size="sm">
            <Link to="/estudar/referencias/completas">Outras fontes (comentário, livros, YouTube…)</Link>
          </Button>
        }
      />
      {state.status === 'loading' && <Loading>A carregar os dados bíblicos…</Loading>}
      {state.status === 'error' && <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>}
      {state.status === 'ready' && <Explorer books={state.data} />}
    </Page>
  );
}
