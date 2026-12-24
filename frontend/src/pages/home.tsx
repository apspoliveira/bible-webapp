import type { CSSProperties } from 'react';
import { ArrowRight, BookOpen, CalendarDays, Library, NotebookPen, Search, Sparkles } from 'lucide-react';
import { HomeToday as Today } from '@/components/home-today';
import { Link } from 'react-router';
import { usePalette } from '@/components/layout/command-palette';
import { Kbd } from '@/components/ui/kbd';
import { SimpleModeSwitch } from '@/components/layout/simple-switch';
import { AREA_KEY, COLLECTIONS, NAV_GROUPS } from '@/lib/routes';
import { useSimpleMode } from '@/lib/simple-mode';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 6) return 'Boa noite';
  if (hour < 13) return 'Bom dia';
  if (hour < 20) return 'Boa tarde';
  return 'Boa noite';
}

// each example opens the study of the passage at once (it used to open the search box with the text typed in: two more steps)
const EXAMPLES = [
  { label: 'João 3:16', to: '/estudar/biblia?book=42&chapter=3&verse=16' },
  { label: 'Salmos 23', to: '/estudar/biblia?book=18&chapter=23' },
  { label: 'Romanos 8:28', to: '/estudar/biblia?book=44&chapter=8&verse=28' },
  { label: 'Daniel 8:14', to: '/estudar/biblia?book=26&chapter=8&verse=14' },
];

const SHELF_SECTIONS = ['Ler', 'Ver e ouvir', 'Cantar'];

// the simple home: four big ways in and the search box, nothing else
const SIMPLE_TILES = [
  { to: '/estudar/licao', title: 'Lição desta semana', text: 'Estudo diário da Escola Sabatina', icon: CalendarDays },
  { to: '/estudar/biblia', title: 'Ler a Bíblia', text: 'Versículo a versículo, com comentário', icon: BookOpen },
  { to: '/praticar/memorizar', title: 'Memorizar', text: 'Escrever versículos de memória', icon: NotebookPen },
  { to: '/biblioteca', title: 'Biblioteca', text: 'Livros, revistas e Espírito de Profecia', icon: Library },
];

function SimpleHome() {
  const palette = usePalette();
  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-16 pt-6 sm:px-6 lg:pt-12">
      <p className="text-base font-medium text-primary">{greeting()}</p>
      <h1 className="display mt-2 text-4xl sm:text-5xl">O que quer fazer hoje?</h1>
      <ul className="mt-8 grid gap-3 sm:grid-cols-2">
        {SIMPLE_TILES.map((t) => (
          <li key={t.to}>
            <Link to={t.to} className="group flex min-h-24 items-center gap-4 rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-primary/50 hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary">
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                <t.icon className="size-6" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xl font-semibold">{t.title}</span>
                <span className="block text-base text-muted">{t.text}</span>
              </span>
              <ArrowRight className="size-5 shrink-0 text-primary" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => palette.open()}
        className="mt-6 flex min-h-14 w-full items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-3 text-left transition-colors hover:border-primary/50"
      >
        <Search className="size-5 shrink-0 text-muted" aria-hidden />
        <span className="flex-1 text-base text-muted">Procurar uma passagem, tema ou livro</span>
      </button>
      <div className="mt-8">
        <Today />
      </div>
      <div className="mt-8 max-w-xs">
        <SimpleModeSwitch />
      </div>
    </div>
  );
}

export function HomePage() {
  const [simple] = useSimpleMode();
  if (simple) return <SimpleHome />;
  return <FullHome />;
}

function FullHome() {
  const palette = usePalette();
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-16 pt-5 sm:px-6 lg:px-10 lg:pt-10">
      <section aria-labelledby="home-title" className="home-hero relative overflow-hidden rounded-[1.75rem] border border-border p-6 sm:p-9 lg:p-12">
        <div className="relative z-10 max-w-3xl">
          <p className="reveal flex items-center gap-2 text-sm font-medium text-primary">
            <Sparkles className="size-4" aria-hidden /> {greeting()}
          </p>
          <h1 id="home-title" className="display reveal mt-3 text-4xl sm:text-5xl" style={{ '--i': 1 } as CSSProperties}>
            O que vai <span className="ink-underline">estudar</span> hoje?
          </h1>
          <p className="reveal mt-4 max-w-xl text-sm leading-relaxed text-muted sm:text-base" style={{ '--i': 2 } as CSSProperties}>
            Cada versículo com comentário, referências cruzadas, vídeos e livros. Escreva uma passagem ou continue onde ficou.
          </p>
          <button
            type="button"
            onClick={() => palette.open()}
            className="reveal group mt-7 flex min-h-14 w-full items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-3 text-left shadow-[0_12px_32px_-20px_rgb(24_33_58/0.4)] transition-colors hover:border-primary/50 sm:px-5"
          >
            <Search className="size-5 shrink-0 text-muted group-hover:text-primary" aria-hidden />
            <span className="flex-1 text-sm text-muted sm:text-base">Pesquisar passagem ou ferramenta</span>
            <span className="hidden gap-0.5 sm:flex">
              <Kbd>Ctrl</Kbd>
              <Kbd>K</Kbd>
            </span>
          </button>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-muted">
            <span>Abrir já:</span>
            {EXAMPLES.map((ex) => (
              <Link
                key={ex.label}
                to={ex.to}
                className="inline-flex min-h-11 items-center rounded-full border border-border bg-surface px-4 py-1.5 font-medium sm:min-h-9 text-foreground transition-colors hover:border-primary/40 hover:text-primary"
              >
                {ex.label}
              </Link>
            ))}
          </div>
        </div>
        <BookOpen className="pointer-events-none absolute -right-4 -top-5 hidden size-56 rotate-12 text-primary/5 md:block lg:size-72" strokeWidth={0.75} aria-hidden />
      </section>

      <Today />

      <section aria-label="Áreas da aplicação" className="mt-5 sm:mt-6">
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {NAV_GROUPS.filter((g) => !g.secondary).map((group, n) => (
            <li key={group.label} className="reveal" style={{ '--i': n + 3 } as CSSProperties}>
              <Link
                to={group.to}
                className="hub-tile group flex h-full flex-col gap-3 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5"
                data-area={AREA_KEY[group.label]}
                data-n={["I", "II", "III", "IV"][n]}
              >
                <span className="hub-icon grid size-11 place-items-center rounded-xl shadow-sm">
                  <group.icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="display flex items-center gap-1 text-xl group-hover:text-[var(--area-text)]">
                    {group.label}
                    <ArrowRight className="size-4 -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" aria-hidden />
                  </span>
                  <span className="mt-1 block text-sm leading-snug text-muted">{group.summary}</span>
                </span>
                {/* the pages inside, so the way in is visible before opening the area */}
                <span className="mt-auto grid min-h-[6.25rem] content-start gap-0.5 border-t border-border pt-3 text-sm text-muted max-sm:hidden">
                  {group.items.filter((i) => !i.section || i.section === 'Ler').slice(0, 3).map((i) => (
                    <span key={i.to} className="truncate">{i.title}</span>
                  ))}
                  {group.items.length > 3 && <span className="font-medium text-primary">+{group.items.length - 3} mais</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="weekly-lesson-title" className="reveal mt-5 sm:mt-6" style={{ '--i': 7 } as CSSProperties}>
        <Link
          to="/estudar/licao"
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
            <span className="eyebrow">Escola Sabatina</span>
            <h2 id="weekly-lesson-title" className="display mt-1.5 text-xl sm:text-2xl">
              Lição desta semana
            </h2>
            <span className="mt-1 block text-sm leading-relaxed text-muted">
              Estudo diário com textos bíblicos, notas e progresso.
            </span>
          </div>
          <ArrowRight className="size-5 shrink-0 text-primary transition-transform group-hover:translate-x-1" aria-hidden />
        </Link>
      </section>

      <section aria-labelledby="collections-title" className="reveal mt-10 sm:mt-14" style={{ '--i': 8 } as CSSProperties}>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="eyebrow">Explore ao seu ritmo</p>
            <h2 id="collections-title" className="display mt-2 text-3xl">Biblioteca</h2>
          </div>
          <p className="text-sm text-muted">Escolha uma coleção para começar a ler.</p>
        </div>
        <div className="mt-5 grid gap-6 lg:grid-cols-[1.4fr_1fr_1fr]">
          {SHELF_SECTIONS.map((section) => (
            <div key={section}>
              <h3 className="mb-2 text-sm font-semibold text-muted">{section}</h3>
              <ul className="grid gap-2">
                {COLLECTIONS.filter((c) => c.section === section && !c.to.endsWith('collection=sabbath')).map((c) => (
                  <li key={c.to}>
                    <Link
                      to={c.to}
                      className="group flex items-center gap-3 rounded-2xl border border-border bg-surface p-3 transition-colors hover:border-primary/40 hover:bg-primary-soft sm:p-3.5"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                        <c.icon className="size-[18px]" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium group-hover:text-primary">{c.title}</span>
                        <span className="block truncate text-sm text-muted">{c.description}</span>
                      </span>
                      <ArrowRight className="hidden size-4 shrink-0 text-primary opacity-0 transition-opacity group-hover:opacity-100 sm:block" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

    </div>
  );
}
