import { sanitizeHtml } from '@/lib/sanitize';
import { QuickTools } from '@/components/bible/quick-tools';
import { VerseLinks } from '@/components/verse-links';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Loading, Notice, Page, PageHeader, Section } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Field, Select } from '@/components/ui/field';
import { COMMENTARY_DOCS } from '@/lib/commentary-docs';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { routeForLegacyHref } from '@/lib/routes';
import { useAsync } from '@/lib/use-async';

interface Entry {
  page: number;
  source_note?: string;
  paragraphs: string[];
}
interface CommentaryDoc {
  version: number;
  index: { pages: number; chapters: Record<string, number> };
  entries: Record<string, Record<string, Entry[]>>;
  pages: string[];
}

const NO_TEXT = (andrews: boolean) =>
  andrews ? 'O texto desta página ainda não foi revisto e não está disponível.' : 'Esta página não contém texto extraível; imagens não foram incluídas.';

async function load() {
  await loadGroups(['memoList', 'bible', 'refs', 'commentaryBooks', 'commentaryRefs']);
  return { books: window.BIBLE_PT as BibleBook[], ids: window.COMMENTARY_BOOK_IDS as string[] };
}

export function CommentaryPage() {
  const state = useAsync(load);
  return (
    <Page>
      <PageHeader
        title="Comentário bíblico"
        description="Comentário Bíblico Adventista (SDA) e Andrews Bible Commentary, lidos dos ficheiros locais. As referências bíblicas reconhecidas aparecem com o texto em português."
        actions={
          <>
            <Button asChild size="sm">
              <Link to="/estudar/comentario/mais-comentados">Versículos com mais comentário</Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/temas/cadeia-thompson">Cadeia Thompson</Link>
            </Button>
          </>
        }
      />
      {state.status === 'loading' && <Loading>A carregar…</Loading>}
      {state.status === 'error' && <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>}
      {state.status === 'ready' && <Reader {...state.data} />}
    </Page>
  );
}

const cache = new Map<string, Promise<CommentaryDoc>>();
function fetchDoc(source: string, id: string) {
  const key = `${source}:${id}`;
  let p = cache.get(key);
  if (!p) {
    const folder = source === 'andrews' ? '/data/commentary-andrews/' : '/data/commentary/';
    p = fetch(`${folder}${encodeURIComponent(id)}.json`, { cache: 'no-cache' })
      .then((r) => {
        if (!r.ok) {
          if (source === 'andrews' && r.status === 404) throw new Error(`O livro "${id}" ainda não foi importado para o Comentário Andrews (apenas Antigo Testamento disponível).`);
          throw new Error(`Não foi possível carregar os dados de ${id} (HTTP ${r.status}).`);
        }
        return r.json() as Promise<CommentaryDoc>;
      })
      .then((d) => {
        if (d.version !== 1 || !d.index?.chapters || !d.entries || !Array.isArray(d.pages) || d.pages.length !== d.index.pages) throw new Error(`Os dados do comentário de ${id} são inválidos.`);
        return d;
      });
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return p;
}

interface Cited {
  key: string;
  bookIdx: number;
  chapter: number;
  verse: number;
}

function Reader({ books, ids }: { books: BibleBook[]; ids: string[] }) {
  const [params, setParams] = useSearchParams();
  const source = params.get('source') === 'andrews' ? 'andrews' : 'sda';
  const bookId = COMMENTARY_DOCS.some(([v]) => v === params.get('book')) ? params.get('book')! : 'genesis';
  const bookIdx = ids.indexOf(bookId);
  const isIntro = bookIdx < 0;
  const chapterCount = isIntro ? 0 : books[bookIdx].chapters.length;
  const chapter = isIntro ? 1 : Math.min(Math.max(Number(params.get('chapter')) || 1, 1), chapterCount);
  const verseCount = isIntro ? 0 : books[bookIdx].chapters[chapter - 1].length;
  const verse = isIntro ? 1 : Math.min(Math.max(Number(params.get('verse')) || 1, 1), verseCount);

  const [doc, setDoc] = useState<CommentaryDoc | null>(null);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [srcPage, setSrcPage] = useState(1);
  const [srcOpen, setSrcOpen] = useState(false);
  const sourceRef = useRef<HTMLDetailsElement>(null);

  const set = (next: Record<string, string | null>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v === null) p.delete(k);
      else p.set(k, v);
    }
    setParams(p);
  };

  useEffect(() => {
    let alive = true;
    setDoc(null);
    setError('');
    setSrcOpen(false);
    fetchDoc(source, bookId).then(
      (d) => {
        if (!alive) return;
        setDoc(d);
        const entries = isIntro ? [] : d.entries[chapter]?.[verse] ?? [];
        setPage(1);
        setSrcPage(entries.length ? entries[0].page : d.index.chapters[chapter] || 1);
      },
      (e: unknown) => alive && setError(e instanceof Error ? e.message : String(e)),
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, bookId, chapter, verse]);

  const entries: Entry[] = !isIntro && doc ? doc.entries[chapter]?.[verse] ?? [] : [];
  const chapterMissing = !isIntro && doc && (!doc.index.chapters[chapter] || !doc.entries[chapter]) && !(source === 'andrews' && !doc.index.chapters[chapter] && !doc.entries[chapter]);

  // Paragraphs with the cited verses turned into links to the list below.
  const rendered = useMemo(() => {
    const cited: Cited[] = [];
    const seen = new Set<string>();
    const blocks = entries.map((entry) =>
      entry.paragraphs.map((paragraph) => {
        const box = document.createElement('div');
        box.innerHTML = window.CommentaryReferences!.linkifyContext(paragraph, bookIdx, chapter);
        box.querySelectorAll<HTMLAnchorElement>('a.ref').forEach((a) => {
          const [b, c, vs, ve] = (a.dataset.ref ?? '').split('.').map(Number);
          const cb = books[b];
          const cc = cb?.chapters[c - 1];
          if (!cc) return;
          let first = '';
          for (let n = vs; n <= Math.min(ve, cc.length); n++) {
            const key = `${b}-${c}-${n}`;
            if (!first) first = `cited-${key}`;
            if (seen.has(key)) continue;
            seen.add(key);
            cited.push({ key, bookIdx: b, chapter: c, verse: n });
          }
          if (first) {
            a.classList.remove('ref');
            a.setAttribute('href', `#${first}`);
          }
        });
        return sanitizeHtml(box.innerHTML);
      }),
    );
    return { blocks, cited };
  }, [entries, bookIdx, chapter, books]);

  const status = error
    ? { tone: 'error' as const, text: error }
    : !doc
      ? { tone: 'info' as const, text: isIntro ? 'A carregar a introdução…' : 'A carregar o comentário…' }
      : chapterMissing
        ? { tone: 'error' as const, text: 'Capítulo não encontrado nos dados do comentário.' }
        : !isIntro && !entries.length
          ? { tone: 'info' as const, text: source === 'andrews' ? 'Ainda não há comentário revisto disponível para este versículo.' : 'Não foi encontrado um comentário numerado para este versículo. Consulte o texto da página do capítulo.' }
          : null;

  const pageSelect = (value: number, onChange: (n: number) => void, id: string) => (
    <div className="flex flex-wrap items-end gap-2">
      <Field label="Página original" htmlFor={id}>
        <Select id={id} value={value} onChange={(e) => onChange(Number(e.target.value))}>
          {Array.from({ length: doc!.index.pages }, (_, i) => (
            <option key={i} value={i + 1}>
              {i + 1}
            </option>
          ))}
        </Select>
      </Field>
      <Button type="button" disabled={value <= 1} onClick={() => onChange(value - 1)}>
        Página anterior
      </Button>
      <Button type="button" disabled={value >= doc!.index.pages} onClick={() => onChange(value + 1)}>
        Página seguinte
      </Button>
    </div>
  );

  return (
    <div className="grid gap-5">
      <Section className="p-5">
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="Comentário" htmlFor="c-source">
            <Select id="c-source" value={source} onChange={(e) => set({ source: e.target.value === 'andrews' ? 'andrews' : null })}>
              <option value="sda">Comentário Bíblico Adventista (SDA)</option>
              <option value="andrews">Andrews Bible Commentary (AT)</option>
            </Select>
          </Field>
          <Field label="Documento" htmlFor="c-book" className="sm:col-span-1">
            <Select id="c-book" value={bookId} onChange={(e) => set({ book: e.target.value, chapter: null, verse: null })}>
              {COMMENTARY_DOCS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Capítulo" htmlFor="c-chapter">
            <Select id="c-chapter" value={chapter} disabled={isIntro} onChange={(e) => set({ chapter: e.target.value, verse: null })}>
              {Array.from({ length: chapterCount }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Versículo" htmlFor="c-verse">
            <Select id="c-verse" value={verse} disabled={isIntro} onChange={(e) => set({ verse: e.target.value })}>
              {Array.from({ length: verseCount }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <p className="mt-3 text-sm text-muted">
          Os comentários em inglês são lidos dos ficheiros locais extraídos. A tradução automática local e a marcação de palavras continuam na{' '}
          <Link className="text-primary underline" to={`/estudar/comentario/completo?${params.toString()}`}>
            versão anterior
          </Link>
          .
        </p>
      </Section>

      {status && <Notice tone={status.tone}>{status.text}</Notice>}

      {isIntro && doc && (
        <Section className="p-5">
          <h2 className="mb-3 font-serif text-lg font-semibold">
            {COMMENTARY_DOCS.find(([v]) => v === bookId)?.[1]} <span className="text-sm font-normal text-muted">(inglês)</span>
          </h2>
          {pageSelect(page, setPage, 'c-intro-page')}
          <div className="reading-text mt-4 whitespace-pre-wrap text-base leading-relaxed">{doc.pages[page - 1] || NO_TEXT(source === 'andrews')}</div>
        </Section>
      )}

      {!isIntro && (
        <Section className="p-5">
          <h2 className="font-serif text-lg font-semibold">
            {books[bookIdx].name} {chapter}:{verse} (ACF)
          </h2>
          <p className="reading-text mt-2 text-base leading-relaxed">{books[bookIdx].chapters[chapter - 1][verse - 1]}</p>
          <div className="mt-3">
            <QuickTools books={books} passage={{ bookIdx, chapter, verseStart: verse, chapterEnd: chapter, verseEnd: verse }} commentaryLink={false} origin={{ source: 'comentario', context: 'Comentário bíblico' }} />
          </div>
          <Link className="mt-2 inline-block text-sm text-primary underline" to={routeForLegacyHref(`study-library.html?bibleBook=${bookIdx}&chapter=${chapter}&verse=${verse}`) ?? '/biblioteca'}>
            Procurar este versículo nos livros de estudo
          </Link>
        </Section>
      )}

      {entries.length > 0 && (
        <Section className="p-5">
          <h2 className="mb-3 font-serif text-lg font-semibold">
            Comentário do versículo <span className="text-sm font-normal text-muted">(inglês)</span>
          </h2>
          {entries.map((entry, i) => (
            <div key={i} className="mb-4">
              <button
                type="button"
                className="text-sm text-primary underline"
                onClick={() => {
                  setSrcOpen(true);
                  setSrcPage(entry.page);
                  setTimeout(() => sourceRef.current?.scrollIntoView(), 30);
                }}
              >
                Ver texto da página {entry.page}
              </button>
              {entry.source_note && <p className="mt-1 text-sm text-muted">{entry.source_note}</p>}
              {rendered.blocks[i].map((html, j) => (
                <p key={j} className="reading-text mt-3 text-base leading-relaxed [&_a]:text-primary [&_a]:underline" dangerouslySetInnerHTML={{ __html: html }} />
              ))}
            </div>
          ))}
        </Section>
      )}

      {rendered.cited.length > 0 && (
        <Section className="p-5">
          <h2 className="mb-3 font-serif text-lg font-semibold">
            Versículos citados reconhecidos <span className="text-sm font-normal text-muted">(ACF)</span>
          </h2>
          <div className="grid gap-4">
            {rendered.cited.map((c) => (
              <div key={c.key} id={`cited-${c.key}`} className="scroll-mt-4">
                <strong className="font-serif">
                  {books[c.bookIdx].name} {c.chapter}:{c.verse}
                </strong>
                <p className="text-base leading-relaxed">{books[c.bookIdx].chapters[c.chapter - 1][c.verse - 1]}</p>
                <div className="my-2 flex flex-wrap gap-2">
                  <VerseLinks book={c.bookIdx} chapter={c.chapter} verse={c.verse} />
                </div>
                {c.bookIdx < ids.length ? (
                  <Link className="text-sm text-primary underline" to={`/estudar/comentario?book=${ids[c.bookIdx]}&chapter=${c.chapter}&verse=${c.verse}${source === 'andrews' ? '&source=andrews' : ''}`}>
                    Ver comentário
                  </Link>
                ) : (
                  <Link className="text-sm text-primary underline" to={routeForLegacyHref(`index.html?book=${c.bookIdx}&chapter=${c.chapter}&verse=${c.verse}`) ?? '/'}>
                    Praticar versículo
                  </Link>
                )}
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted">A identificação automática pode não reconhecer todas as abreviaturas ou referências implícitas. Consulte o texto original em caso de dúvida.</p>
        </Section>
      )}

      {!isIntro && doc && (
        <details ref={sourceRef} open={srcOpen} onToggle={(e) => setSrcOpen(e.currentTarget.open)} className="rounded-2xl border border-border bg-surface p-5">
          <summary className="cursor-pointer font-medium">Consultar texto das páginas originais</summary>
          <div className="mt-4">
            {pageSelect(srcPage, setSrcPage, 'c-src-page')}
            <div className="mt-4 whitespace-pre-wrap text-sm leading-relaxed">{doc.pages[srcPage - 1] || NO_TEXT(source === 'andrews')}</div>
          </div>
        </details>
      )}
    </div>
  );
}
