import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ExternalLink, Library } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Loading, Notice } from '@/components/page';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { formatPassage, versesOf, type Passage } from '@/lib/passage';
import { bookHref, bySubstance, fetchLibraryVerses, plural, hitSubstance, refRanges, searchHref, verseKeys, type CollectionSpec, type LibraryBook, type LibraryVerses } from '@/lib/study-library';
import { PracticeButton } from './practice';
import { RefText, StudyLink, TranslatedText } from './ref-text';

const PAGE = 10;

function Book({ spec, book, books }: { spec: CollectionSpec; book: LibraryBook; books: BibleBook[] }) {
  const english = book.language === 'eng';
  return (
    <section className="grid min-w-0 gap-1.5 rounded-xl border border-border bg-surface p-3 [overflow-wrap:anywhere]">
      <h4 className="text-base font-semibold">{english ? <TranslatedText text={book.title} /> : book.title}</h4>
      <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
        {book.group && <span>{book.group}</span>}
        <span>{plural(book.lineCount, 'parágrafo', 'parágrafos')}{book.lineCount > book.hits.length ? ` (${book.hits.length} aqui)` : ''}</span>
        {english && <span title="Em inglês, traduzido automaticamente" className="rounded bg-surface-2 px-1.5 font-semibold">EN</span>}
        {book.language === 'spa' && <span title="Em espanhol" className="rounded bg-surface-2 px-1.5 font-semibold">ES</span>}
      </p>
      <PracticeButton
        quiet
        passages={refRanges(book.hits.flatMap((h) => h.allRefs ?? []))}
        label={`Praticar de memória os textos ${spec.self}`}
        origin={{ collection: spec.collection, id: book.id }}
      />
      <details open>
        <summary className="cursor-pointer text-sm font-medium">Ler {plural(book.hits.length, 'parágrafo', 'parágrafos')}</summary>
        <ul className="mt-2 grid gap-3">
          {book.hits.map((h) => (
            <li key={h.line} className="grid gap-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {h.section && <span className="text-sm font-semibold text-muted">{h.section}</span>}
                {refRanges(h.allRefs ?? [])
                  .filter((r) => books[r.bookIdx])
                  .map((r) => (
                    <StudyLink key={`${r.bookIdx}.${r.chapter}.${r.verseStart}`} to={`${r.bookIdx}.${r.chapter}.${r.verseStart}.${r.verseEnd}`} className="rounded-full border border-border px-2 text-sm text-primary hover:bg-surface-2">
                      {formatPassage(r, books)}
                    </StudyLink>
                  ))}
              </div>
              <blockquote className="border-l-2 border-accent pl-3 text-sm">{english ? <TranslatedText text={h.text} /> : <RefText text={h.text} />}</blockquote>
              <Link className="inline-flex items-center gap-1 text-sm text-primary underline" to={bookHref(spec.collection, book.id, h.line)}>
                <ExternalLink aria-hidden className="size-3.5" /> Abrir no livro
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

/** One collection of the library: the books that cite this passage, with the paragraphs that do. */
export function CollectionTab({ books, passage: p, spec }: { books: BibleBook[]; passage: Passage; spec: CollectionSpec }) {
  const [data, setData] = useState<LibraryVerses | 'loading' | 'error'>('loading');
  const [shown, setShown] = useState(PAGE);
  const verse: Passage = { ...p, chapterEnd: p.chapter, verseEnd: p.verseStart };
  const keys = useMemo(() => verseKeys(versesOf(books, p)), [books, p]);
  useEffect(() => {
    let alive = true;
    loadGroups(['lexiconCode', 'kjv']).catch(() => undefined); // for the automatic translation of English books
    fetchLibraryVerses(spec.collection, keys).then(
      (d) => alive && setData(d),
      () => alive && setData('error'),
    );
    return () => {
      alive = false;
    };
  }, [spec.collection, keys]);

  const footer = (
    <Link className="inline-flex items-center gap-1 text-sm text-primary underline" to={searchHref(spec.collection, p)}>
      <Library aria-hidden className="size-4" /> Procurar {formatPassage(verse, books)} na biblioteca completa
    </Link>
  );
  if (data === 'loading') return <Loading>A procurar em {spec.what}…</Loading>;
  if (data === 'error') return <div className="grid gap-2"><Notice tone="info">Não foi possível procurar nesta coleção (o servidor local serve.py está a correr?).</Notice>{footer}</div>;
  if (!data.imported) {
    return <div className="grid gap-2"><Notice tone="info">Esta coleção ({spec.label}) não está instalada neste computador. Onde estiver, os parágrafos que citam o texto aparecem aqui.</Notice>{footer}</div>;
  }
  if (!data.books.length) {
    return (
      <div className="grid gap-2">
        <h3 className="font-serif text-lg font-semibold">Nenhum dos {plural(data.imported, spec.one, spec.many)} cita este texto</h3>
        <p className="text-sm text-muted">Experimente um versículo vizinho, ou procure na biblioteca completa.</p>
        {footer}
      </div>
    );
  }
  const title = data.total > data.books.length
    ? `${plural(data.total, `${spec.one} cita`, `${spec.many} citam`)} este texto (${data.books.length} em destaque)`
    : `${plural(data.books.length, `${spec.one} cita`, `${spec.many} citam`)} este texto`;
  return (
    <div className="grid gap-3">
      <h3 aria-live="polite" className="font-serif text-lg font-semibold">{title}</h3>
      <p className="text-sm text-muted">Parágrafos de {spec.what} da biblioteca que citam este texto. «Abrir no livro» mostra o parágrafo no seu contexto. Os textos em inglês são traduzidos automaticamente.</p>
      <PracticeButton passages={refRanges(data.books.flatMap((b) => b.hits.flatMap((h) => h.allRefs ?? [])))} label="Prática livre com todos os textos citados nesta aba" />
      {bySubstance(data.books, (hit) => hitSubstance(books, p, hit)).slice(0, shown).map((b) => <Book key={b.id} spec={spec} book={b} books={books} />)}
      {shown < data.books.length && (
        <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => setShown((n) => n + PAGE)}>
          Mostrar mais {Math.min(PAGE, data.books.length - shown)} ({data.books.length - shown} por ver)
        </Button>
      )}
      {footer}
    </div>
  );
}

const MORE: { collection: string; label: string }[] = [
  { collection: 'prophecy', label: 'Espírito de Profecia (Ellen G. White)' },
  { collection: 'study', label: 'Livros de estudo' },
  { collection: 'magazine', label: 'Revistas' },
  { collection: 'dissertation', label: 'Dissertações' },
  { collection: 'literature', label: 'Literatura cristã' },
  { collection: 'youtube', label: 'Vídeos e áudios (transcrições do YouTube, AudioVerse, 3ABN, Amara, podcasts e Internet Archive)' },
  { collection: 'poetry', label: 'Poesia e hinos' },
  { collection: 'music', label: 'Letras de músicas' },
];

/** «Todas as coleções»: the verse searched in each collection of the reader, and the other tools of the app. */
export function AllCollectionsTab({ books, passage: p }: { books: BibleBook[]; passage: Passage }) {
  const one: Passage = { ...p, chapterEnd: p.chapter, verseEnd: p.verseStart };
  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted">Procura {formatPassage(one, books)} em todos os livros de cada coleção da biblioteca.</p>
      <ul className="grid gap-1.5">
        {MORE.map((x) => (
          <li key={x.collection}>
            <Link className="flex min-h-10 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm hover:bg-surface-2" to={searchHref(x.collection, p)}>
              <Library aria-hidden className="size-4 text-primary" /> {x.label}
            </Link>
          </li>
        ))}
      </ul>
      <h4 className="text-base font-semibold">Outras ferramentas</h4>
      <div className="flex flex-wrap gap-2">
        <Button asChild size="sm"><Link to={`/estudar/referencias?book=${p.bookIdx}&chapter=${p.chapter}&verse=${p.verseStart}`}>Explorador (todas as fontes)</Link></Button>
        <Button asChild size="sm" variant="soft"><Link to="/estudar/comentario">Comentário adventista</Link></Button>
        <Button asChild size="sm" variant="soft"><Link to="/temas/cadeia-thompson">Cadeia Thompson</Link></Button>
        <Button asChild size="sm" variant="soft"><Link to="/estudar/marcar">Marcar palavras</Link></Button>
        <Button asChild size="sm" variant="soft"><Link to="/praticar/memorizar">Praticar de memória</Link></Button>
      </div>
    </div>
  );
}
