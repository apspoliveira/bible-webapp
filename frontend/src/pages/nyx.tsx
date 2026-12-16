import { Component, Suspense, lazy, useMemo, useState, type ComponentType, type ReactNode } from 'react';
import { Loading, Page, PageHeader } from '@/components/page';
import { Button } from '@/components/ui/button';

/**
 * Galeria dos componentes do Nyx UI (https://nyxui.com, código aberto), em src/components/nyx/.
 * Cada demonstração só é carregada quando a escolhe: várias usam three.js, canvas ou seguem o rato.
 */
const DEMOS = import.meta.glob<Record<string, unknown>>('../components/nyx/demos/*-demo.tsx');

function nameOf(path: string) {
  return path.split('/').pop()!.replace(/-demo\.tsx$/, '');
}
function titleOf(slug: string) {
  return slug.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
}

class Guard extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(error: Error) {
    return { error: error.message };
  }
  render() {
    return this.state.error ? <p className="text-sm text-danger">Esta demonstração falhou: {this.state.error}</p> : this.props.children;
  }
}

export function NyxPage() {
  const slugs = useMemo(() => Object.keys(DEMOS).map(nameOf).sort(), []);
  const [slug, setSlug] = useState<string | null>(null);
  const Demo = useMemo(() => {
    if (!slug) return null;
    const path = Object.keys(DEMOS).find((p) => nameOf(p) === slug)!;
    return lazy(async () => {
      const module = await DEMOS[path]();
      const exported = Object.values(module).find((value) => typeof value === 'function') as ComponentType;
      return { default: exported };
    });
  }, [slug]);

  return (
    <Page>
      <PageHeader
        title="Componentes Nyx UI"
        description={
          <>
            Os {slugs.length} componentes animados de{' '}
            <a className="underline" href="https://nyxui.com" target="_blank" rel="noreferrer">
              nyxui.com
            </a>{' '}
            já estão no projeto (<code>src/components/nyx/</code>). Escolha um para o ver a funcionar; só é carregado nessa altura.
          </>
        }
      />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Componentes">
        {slugs.map((s) => (
          <Button key={s} size="sm" variant={s === slug ? 'primary' : 'secondary'} aria-pressed={s === slug} onClick={() => setSlug(s === slug ? null : s)}>
            {titleOf(s)}
          </Button>
        ))}
      </div>
      <section className="mt-6 overflow-hidden rounded-2xl border border-border bg-surface p-4 sm:p-8" aria-live="polite">
        {Demo ? (
          <Guard key={slug}>
            <Suspense fallback={<Loading>A abrir…</Loading>}>
              <Demo />
            </Suspense>
          </Guard>
        ) : (
          <p className="text-muted">Escolha um componente acima.</p>
        )}
      </section>
    </Page>
  );
}
