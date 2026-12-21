import { Download, FileUp, NotebookPen, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router';
import { Notice, Page, PageHeader, Section } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import { parseReference } from '@/lib/bible-nav';
import { loadGroups, type BibleBook, type MessageIdea } from '@/lib/legacy';
import { bookHref } from '@/lib/study-library';
import { transcriptHref } from '@/lib/study-media';

function sourceHref(idea: MessageIdea) {
  return idea.source.collection === 'youtube'
    ? transcriptHref(idea.source.id)
    : bookHref(idea.source.collection, idea.source.id, idea.source.line);
}

function message(error: unknown) {
  return error instanceof Error ? error.message : 'Ocorreu um erro ao aceder às ideias guardadas.';
}

export function MessageIdeasPage() {
  const [ideas, setIdeas] = useState<MessageIdea[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [books, setBooks] = useState<BibleBook[]>([]);
  const [book, setBook] = useState('');
  const [chapter, setChapter] = useState('');
  const [verse, setVerse] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    loadGroups(['messageIdeasStore', 'bible']).then(() => {
      if (!alive) return;
      setIdeas(window.MessageIdeasStore!.list());
      setBooks(window.BIBLE_PT!);
      setReady(true);
    }).catch((reason: unknown) => {
      if (!alive) return;
      setError(message(reason));
    });
    return () => { alive = false; };
  }, []);

  const indexed = useMemo(() => ideas.map((idea) => {
    const ref = parseReference(books, idea.reference);
    return { idea, ref: ref && ref.from > 0 ? ref : null };
  }), [ideas, books]);
  const availableBooks = [...new Set(indexed.flatMap(({ ref }) => ref ? [ref.book] : []))].sort((a, b) => a - b);
  const availableChapters = [...new Set(indexed.flatMap(({ ref }) => ref && String(ref.book) === book ? [ref.chapter] : []))].sort((a, b) => a - b);
  const availableVerses = [...new Set(indexed.flatMap(({ ref }) => {
    if (!ref || String(ref.book) !== book || String(ref.chapter) !== chapter) return [];
    return Array.from({ length: ref.to - ref.from + 1 }, (_, index) => ref.from + index);
  }))].sort((a, b) => a - b);
  const shown = indexed.filter(({ ref }) => {
    if (book === 'unknown') return !ref;
    if (!book) return true;
    return ref && String(ref.book) === book && (!chapter || String(ref.chapter) === chapter) &&
      (!verse || (Number(verse) >= ref.from && Number(verse) <= ref.to));
  });

  function updateIdea(id: string, changes: { title?: string; notes?: string }) {
    try {
      const updated = window.MessageIdeasStore!.update(id, changes);
      setIdeas((current) => current.map((idea) => idea.id === id ? updated : idea));
      setError('');
      setStatus('Alterações guardadas neste navegador.');
    } catch (reason) {
      setError(message(reason));
      setStatus('');
    }
  }

  function removeIdea(idea: MessageIdea) {
    if (!window.confirm(`Apagar «${idea.title}»? Esta ação não pode ser desfeita.`)) return;
    try {
      window.MessageIdeasStore!.remove(idea.id);
      setIdeas((current) => current.filter((item) => item.id !== idea.id));
      setStatus('Ideia apagada.');
      setError('');
    } catch (reason) {
      setError(message(reason));
    }
  }

  function exportIdeas() {
    try {
      const blob = new Blob([window.MessageIdeasStore!.exportBackup()], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `ideias-de-mensagens-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      setStatus('Cópia de segurança descarregada.');
      setError('');
    } catch (reason) {
      setError(message(reason));
    }
  }

  async function importIdeas(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('A cópia de segurança excede 2 MB.');
      return;
    }
    if (!window.confirm('Importar esta cópia substitui as ideias guardadas neste navegador. Continuar?')) return;
    try {
      const imported = window.MessageIdeasStore!.importBackup(await file.text());
      setIdeas(imported);
      setStatus(`${imported.length} ${imported.length === 1 ? 'ideia importada' : 'ideias importadas'}.`);
      setError('');
    } catch (reason) {
      setError(message(reason));
    }
  }

  return (
    <Page>
      <PageHeader
        title="Ideias de mensagens"
        description="Reúna as fontes que encontra na biblioteca, acrescente as suas notas e desenvolva mensagens próprias."
        actions={(
          <>
            <Button variant="soft" onClick={exportIdeas} disabled={!ready || ideas.length === 0}>
              <Download aria-hidden /> Exportar cópia
            </Button>
            <Button variant="secondary" onClick={() => fileInput.current?.click()} disabled={!ready}>
              <FileUp aria-hidden /> Importar cópia
            </Button>
            <input ref={fileInput} type="file" accept="application/json,.json" className="sr-only" onChange={importIdeas} />
          </>
        )}
      />
      <div className="mb-5 grid gap-2">
        <p className="text-sm leading-relaxed text-muted">
          As ideias ficam apenas neste navegador. A cópia de segurança é manual.
        </p>
        {error && <Notice tone="error">{error}</Notice>}
        {status && <p role="status" className="text-sm text-muted">{status}</p>}
      </div>
      {ready && ideas.length === 0 && (
        <Section className="grid justify-items-start gap-3 p-6">
          <NotebookPen className="size-8 text-primary" aria-hidden />
          <h2 className="font-serif text-xl font-semibold">O caderno está vazio</h2>
          <p className="max-w-xl text-sm leading-relaxed text-muted">
            Na Prática livre, abra o contexto de um documento e escolha «Guardar ideia de mensagem». A fonte e a referência aparecem aqui, prontas para as suas notas.
          </p>
          <Button asChild variant="soft"><Link to="/teologia/biblioteca">Explorar a biblioteca teológica</Link></Button>
        </Section>
      )}
      {ready && ideas.length > 0 && (
        <section aria-label="Filtrar ideias por referência bíblica" className="mb-5 grid gap-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Livro bíblico" htmlFor="idea-book">
              <Select id="idea-book" value={book} onChange={(event) => { setBook(event.target.value); setChapter(''); setVerse(''); }}>
                <option value="">Todos os livros</option>
                {availableBooks.map((index) => <option key={index} value={index}>{books[index].name}</option>)}
                {indexed.some(({ ref }) => !ref) && <option value="unknown">Referências não reconhecidas</option>}
              </Select>
            </Field>
            <Field label="Capítulo" htmlFor="idea-chapter">
              <Select id="idea-chapter" value={chapter} disabled={!book || book === 'unknown'} onChange={(event) => { setChapter(event.target.value); setVerse(''); }}>
                <option value="">Todos os capítulos</option>
                {availableChapters.map((number) => <option key={number} value={number}>{number}</option>)}
              </Select>
            </Field>
            <Field label="Versículo" htmlFor="idea-verse">
              <Select id="idea-verse" value={verse} disabled={!chapter} onChange={(event) => setVerse(event.target.value)}>
                <option value="">Todos os versículos</option>
                {availableVerses.map((number) => <option key={number} value={number}>{number}</option>)}
              </Select>
            </Field>
          </div>
          <p role="status" className="text-sm text-muted">{shown.length} {shown.length === 1 ? 'ideia' : 'ideias'}</p>
        </section>
      )}
      <div className="grid gap-4">
        {shown.map(({ idea }) => (
          <Section key={idea.id} className="overflow-hidden">
            <article className="grid gap-4 border-l-4 border-accent p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="grid min-w-0 flex-1 gap-2">
                  <label className="text-sm font-semibold" htmlFor={`idea-title-${idea.id}`}>Título da mensagem</label>
                  <Input
                    id={`idea-title-${idea.id}`}
                    value={idea.title}
                    maxLength={300}
                    onChange={(event) => updateIdea(idea.id, { title: event.target.value })}
                  />
                </div>
                <Button variant="ghost" size="sm" aria-label={`Apagar ${idea.title}`} title="Apagar ideia" onClick={() => removeIdea(idea)}>
                  <Trash2 aria-hidden />
                </Button>
              </div>
              <div className="rounded-xl bg-primary-soft p-3 text-sm">
                <p className="font-semibold text-primary">{idea.reference}</p>
                <Link className="mt-1 inline-flex items-center gap-1 text-primary underline underline-offset-2" to={sourceHref(idea)}>
                  Fonte: {idea.source.title} · abrir no documento
                </Link>
              </div>
              {idea.summary ? (
                <section className="grid gap-1">
                  <h3 className="font-serif font-semibold">Síntese opcional do Gemini</h3>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed">{idea.summary}</p>
                </section>
              ) : (
                <p className="text-sm text-muted">Sem síntese Gemini. Consulte a fonte para voltar aos parágrafos originais.</p>
              )}
              <div className="grid gap-2">
                <label className="font-serif font-semibold" htmlFor={`idea-notes-${idea.id}`}>As minhas notas</label>
                <textarea
                  id={`idea-notes-${idea.id}`}
                  value={idea.notes}
                  maxLength={12000}
                  onChange={(event) => updateIdea(idea.id, { notes: event.target.value })}
                  placeholder="Escreva aqui a sua reflexão, estrutura ou mensagem…"
                  className="min-h-36 w-full resize-y rounded-xl border border-border bg-background px-3 py-2 text-sm leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-primary"
                />
                <p className="text-xs text-muted">Guardado automaticamente neste navegador · {idea.notes.length}/12000</p>
              </div>
            </article>
          </Section>
        ))}
      </div>
    </Page>
  );
}
