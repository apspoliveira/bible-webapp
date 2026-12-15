import { ArrowRight, BookOpen, Search, Sparkles, Zap } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';
import { usePalette } from '@/components/layout/command-palette';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { COLLECTIONS, NAV_GROUPS } from '@/lib/routes';
import { formatNumber } from '@/lib/utils';
import { TSK_STORAGE_KEY } from '@/lib/legacy';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 6) return 'Boa noite';
  if (hour < 13) return 'Bom dia';
  if (hour < 20) return 'Boa tarde';
  return 'Boa noite';
}

function marathonProgress(): number {
  try {
    const parsed = JSON.parse(localStorage.getItem(TSK_STORAGE_KEY) || 'null') as { mastered?: unknown } | null;
    return Array.isArray(parsed?.mastered) ? parsed.mastered.length : 0;
  } catch {
    return 0;
  }
}

const EXAMPLES = ['João 3:16', 'Salmos 23', 'Romanos 8:28', 'Daniel 8:14'];

export function HomePage() {
  const palette = usePalette();
  const mastered = useMemo(marathonProgress, []);
  const tools = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => i.to !== '/escola-sabatina' && i.to !== '/maratona-tsk' && !COLLECTIONS.includes(i)),
  })).filter((g) => g.items.length);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-16 pt-5 sm:px-6 lg:px-10 lg:pt-10">
      <section aria-labelledby="home-title" className="home-hero relative overflow-hidden rounded-[1.75rem] border border-border p-6 sm:p-9 lg:p-12">
        <div className="relative z-10 max-w-3xl">
          <p className="flex items-center gap-2 text-sm font-medium text-primary">
            <Sparkles className="size-4" aria-hidden /> {greeting()} · Um espaço para estudar
          </p>
          <h1 id="home-title" className="mt-3 font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
            O que vai estudar hoje?
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
            Encontre uma passagem, explore referências ou continue a sua leitura.
          </p>
          <button
            type="button"
            onClick={() => palette.open()}
            className="group mt-7 flex min-h-14 w-full items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-3 text-left shadow-[0_12px_32px_-20px_rgb(24_33_58/0.4)] transition-colors hover:border-primary/50 sm:px-5"
          >
            <Search className="size-5 shrink-0 text-muted group-hover:text-primary" aria-hidden />
            <span className="flex-1 text-sm text-muted sm:text-[15px]">Pesquisar passagem ou ferramenta</span>
            <span className="hidden gap-0.5 sm:flex">
              <Kbd>Ctrl</Kbd>
              <Kbd>K</Kbd>
            </span>
          </button>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted">
            <span>Experimente:</span>
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => palette.open(ex)}
                className="min-h-11 rounded-full border border-border bg-surface/70 px-4 py-1.5 font-medium sm:min-h-9 text-foreground transition-colors hover:border-primary/40 hover:text-primary"
              >
                {ex}
              </button>
            ))}
          </div>
        </div>
        <BookOpen className="pointer-events-none absolute -right-4 -top-5 hidden size-56 rotate-12 text-primary/5 md:block lg:size-72" strokeWidth={0.75} aria-hidden />
      </section>

      <section aria-label="Áreas da aplicação" className="mt-5 sm:mt-6">
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {NAV_GROUPS.map((group, index) => (
            <li key={group.label}>
              <Link
                to={group.to}
                className="hub-tile group flex h-full flex-col gap-3 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5"
                data-tone={index}
              >
                <span className="hub-icon grid size-11 place-items-center rounded-xl text-white shadow-sm">
                  <group.icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-1 font-serif text-lg font-semibold group-hover:text-primary">
                    {group.label}
                    <ArrowRight className="size-4 -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" aria-hidden />
                  </span>
                  <span className="mt-1 block text-[13px] leading-snug text-muted">{group.summary}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="weekly-lesson-title" className="mt-5 sm:mt-6">
        <Link
          to="/escola-sabatina"
          className="group flex items-center gap-4 rounded-2xl border border-border bg-surface p-4 shadow-sm transition-colors hover:border-primary/40 hover:bg-primary-soft sm:p-5"
        >
          <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-white p-2 shadow-sm sm:size-16">
            <img
              src="https://sabbath-school.adventech.io/assets/logo.png"
              alt=""
              width={48}
              height={48}
              className="size-full object-contain"
            />
          </span>
          <div className="min-w-0 flex-1">
            <span className="block text-xs font-semibold uppercase tracking-[0.12em] text-primary">Escola Sabatina</span>
            <h2 id="weekly-lesson-title" className="mt-1 font-serif text-lg font-semibold sm:text-xl">
              Lição desta semana
            </h2>
            <span className="mt-1 block text-sm leading-relaxed text-muted">
              Estudo diário com textos bíblicos, notas e progresso.
            </span>
          </div>
          <ArrowRight className="size-5 shrink-0 text-primary transition-transform group-hover:translate-x-1" aria-hidden />
        </Link>
      </section>

      <section aria-labelledby="collections-title" className="mt-10 sm:mt-12">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Explore ao seu ritmo</p>
            <h2 id="collections-title" className="mt-1 font-serif text-2xl font-semibold">Biblioteca</h2>
          </div>
          <p className="text-sm text-muted">Escolha uma coleção para começar a ler.</p>
        </div>
        <ul className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
          {COLLECTIONS.filter((c) => c.to !== '/escola-sabatina' && !c.to.endsWith('collection=sabbath')).map((c) => (
            <li key={c.to}>
              <Link
                to={c.to}
                className="group flex h-full min-h-16 items-center gap-3 rounded-2xl border border-border bg-surface p-3 text-sm font-medium transition-colors hover:border-primary/40 hover:bg-primary-soft hover:text-primary sm:p-4"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                  <c.icon className="size-[18px]" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">{c.title}</span>
                <ArrowRight className="hidden size-4 shrink-0 text-primary opacity-0 transition-opacity group-hover:opacity-100 sm:block" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-10 grid gap-10 sm:mt-12 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section aria-labelledby="tools-title" className="order-2 lg:order-1">
          <details className="group/tools">
            <summary className="flex min-h-11 cursor-pointer list-none items-end justify-between gap-3 [&::-webkit-details-marker]:hidden">
              <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Referências, dicionários e comentários</p>
          <h2 id="tools-title" className="mt-1 font-serif text-2xl font-semibold">
            Ferramentas de estudo
          </h2>
              </div>
              <span className="text-sm font-medium text-primary group-open/tools:hidden">Mostrar</span>
              <span className="hidden text-sm font-medium text-primary group-open/tools:inline">Esconder</span>
            </summary>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {tools.map((group) => (
              <div key={group.label} className="rounded-2xl border border-border bg-surface p-4">
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">{group.label}</h3>
                <ul className="flex flex-col">
                  {group.items.map((item) => (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        className="group -mx-2 flex items-start gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-surface-2"
                      >
                        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
                          <item.icon className="size-4" aria-hidden />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[15px] font-medium group-hover:text-primary">{item.title}</span>
                          <span className="block text-[13px] leading-snug text-muted">{item.description}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          </details>
        </section>

        <aside aria-labelledby="continue-title" className="order-1 flex flex-col gap-4 lg:order-2">
          <h2 id="continue-title" className="font-serif text-2xl font-semibold">
            Continuar
          </h2>
          <div className="rounded-2xl border border-border bg-surface p-5">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Zap className="size-4 text-accent" aria-hidden /> Maratona TSK
            </div>
            {mastered > 0 ? (
              <div className="stats mt-2 w-full bg-transparent">
                <div className="stat px-0 py-1">
                  <div className="stat-title text-muted">Passagens memorizadas</div>
                  <div className="stat-value tabular font-serif text-3xl">{formatNumber(mastered)}</div>
                  <div className="stat-desc text-muted">guardadas neste navegador</div>
                </div>
              </div>
            ) : (
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Memorize as referências cruzadas de cada versículo com cartões, ao seu ritmo.
              </p>
            )}
            <Button asChild variant="soft" size="sm" className="mt-4">
              <Link to="/maratona-tsk">{mastered > 0 ? 'Continuar a maratona' : 'Começar a maratona'}</Link>
            </Button>
          </div>
          <div className="rounded-2xl border border-dashed border-border p-5 text-sm text-muted">
            <p className="font-medium text-foreground">Atalhos</p>
            <ul className="mt-3 flex flex-col gap-2">
              <li className="flex items-center justify-between gap-3">
                Pesquisar em qualquer página
                <span className="flex gap-0.5">
                  <Kbd>Ctrl</Kbd>
                  <Kbd>K</Kbd>
                </span>
              </li>
              <li className="flex items-center justify-between gap-3">
                Mostrar referências no cartão
                <Kbd>Espaço</Kbd>
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
