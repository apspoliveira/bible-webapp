import { Newspaper } from 'lucide-react';
import { Link } from 'react-router';
import { Loading, Notice, Section } from '@/components/page';
import { bookHref } from '@/lib/study-library';
import { useAsync } from '@/lib/use-async';

/** Journals of the magazines collection that carry theology: scholarly journals and the church's own periodicals. */
const JOURNALS: { magazine: string; title: string; blurb: string; lang: string }[] = [
  { magazine: 'Andrews University Seminary Studies', title: 'Andrews University Seminary Studies (AUSS)', blurb: 'Revista académica do Seminário Teológico da Universidade Andrews: exegese, teologia sistemática, história e arqueologia bíblica.', lang: 'en' },
  { magazine: 'JATS', title: 'Journal of the Adventist Theological Society (JATS)', blurb: 'Artigos de teologia adventista sobre as crenças fundamentais, o santuário, o sábado e a Bíblia.', lang: 'en' },
  { magazine: 'JAAS', title: 'Journal of Asia Adventist Seminary Studies (JAAS)', blurb: 'Revista académica do AIIAS (Filipinas): estudos bíblicos, teologia e missão.', lang: 'en' },
  { magazine: 'Perspective Digest', title: 'Perspective Digest', blurb: 'Teologia adventista em linguagem acessível, por temas.', lang: 'en' },
  { magazine: 'Ministry', title: 'Ministry', blurb: 'Revista para pastores: pregação, estudo da Bíblia e doutrina.', lang: 'en' },
  { magazine: 'Kerygma', title: 'Kerygma', blurb: 'Revista de teologia do Unasp (Brasil), em português.', lang: 'pt' },
  { magazine: 'DavarLogos', title: 'DavarLogos', blurb: 'Revista de teologia da Universidad Adventista del Plata, em espanhol.', lang: 'es' },
];

interface Issue {
  id: string;
  title: string;
  magazine: string;
  articles?: number;
}

async function loadIssues(): Promise<Issue[]> {
  const response = await fetch('/data/study-books/magazines.json');
  if (!response.ok) throw new Error('magazines.json ' + response.status);
  const data = (await response.json()) as { issues?: Issue[] };
  return Array.isArray(data.issues) ? data.issues : [];
}

/** The theology journals of the library, with how many issues and articles are there and a way into each. */
export function Journals() {
  const state = useAsync(loadIssues);
  if (state.status === 'loading') return <Loading>A carregar as revistas…</Loading>;
  if (state.status === 'error') return <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>;
  const rows = JOURNALS.map((j) => {
    const issues = state.data.filter((i) => i.magazine === j.magazine);
    return { ...j, issues, articles: issues.reduce((n, i) => n + (i.articles ?? 0), 0) };
  }).filter((r) => r.issues.length);
  if (!rows.length) return <Notice>A coleção de revistas não está neste computador.</Notice>;
  return (
    <section aria-label="Revistas de teologia" className="grid gap-3">
      <div>
        <h2 className="font-serif text-xl font-semibold">Revistas e periódicos de teologia</h2>
        <p className="text-sm text-muted">
          Artigos académicos e pastorais, também na biblioteca. Não estão ligados a uma crença em particular: abra um número e procure os versículos citados, ou
          comece por <Link className="underline" to="/teologia/crencas">uma crença</Link> e use os textos dela para encontrar os artigos que os citam.
        </p>
      </div>
      <ul className="grid gap-2">
        {rows.map((r) => (
          <li key={r.magazine}>
            <Section className="flex flex-wrap items-start justify-between gap-2 p-3">
              <div className="min-w-0">
                <Link className="inline-flex min-w-0 items-start gap-2 text-primary underline-offset-2 hover:underline" to={bookHref('magazine', r.issues[r.issues.length - 1].id, 1)}>
                  <Newspaper className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span lang={r.lang}>{r.title}</span>
                </Link>
                <p className="text-sm text-muted">{r.blurb}</p>
              </div>
              <span className="text-sm whitespace-nowrap text-muted">
                {r.issues.length} números · {r.articles.toLocaleString('pt-PT')} artigos{r.lang === 'en' ? ' · inglês' : r.lang === 'es' ? ' · espanhol' : ' · português'}
              </span>
            </Section>
          </li>
        ))}
      </ul>
      <Link className="inline-flex min-h-6 items-center text-sm text-primary underline" to="/biblioteca?collection=magazine">Ver todas as revistas da biblioteca</Link>
    </section>
  );
}
