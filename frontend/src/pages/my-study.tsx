import { Download, NotebookPen, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { Loading, Notice, Page, PageHeader, Section } from '@/components/page';
import { AddToStudyForm } from '@/components/study/add-to-study';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import { bibleQuery, parseReference } from '@/lib/bible-nav';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { addItem, addTopic, removeItem, removeTopic, toMarkdown, updateItem, updateTopic, useTopics, type Item, type Topic } from '@/lib/my-study';
import { formatPassage, type Passage } from '@/lib/passage';
import { useAsync } from '@/lib/use-async';

const area = 'w-full rounded-lg border border-border bg-surface p-3 text-base leading-relaxed focus-visible:outline-2 focus-visible:outline-primary';

const verseText = (books: BibleBook[], p: Passage) =>
  (books[p.bookIdx]?.chapters[p.chapter - 1] ?? []).slice(p.verseStart - 1, p.chapterEnd === p.chapter ? p.verseEnd : undefined).join(' ');

/** Runs a change and says so when the browser refuses to store it. */
function safely(change: () => void) {
  try {
    change();
  } catch {
    toast.error('Não foi possível guardar neste navegador (armazenamento cheio ou bloqueado).');
  }
}

async function load() {
  await loadGroups(['bible', 'memoList']);
  return window.BIBLE_PT as BibleBook[];
}

export function MyStudyPage() {
  const books = useAsync(load);
  const topics = useTopics();
  const [params, setParams] = useSearchParams();
  const [name, setName] = useState('');
  const topic = topics.find((t) => t.id === params.get('tema')) ?? topics[0];
  // a source sent from a page outside this app's screens (the book reader): ?juntar=<name>&link=<address>
  const incoming = params.get('juntar');

  const create = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    safely(() => setParams({ tema: addTopic(name).id }));
    setName('');
  };

  return (
    <Page>
      <PageHeader title="O meu estudo" description="Os seus temas: versículos, notas, sermões e livros, com resumo e notas de rodapé. Fica neste navegador; a cópia de segurança leva-o." />
      {incoming && (
        <Section className="mb-4 max-w-md p-4">
          <h2 className="font-serif text-lg font-semibold">Juntar a que tema?</h2>
          <AddToStudyForm item={{ kind: 'source', title: incoming, href: params.get('link') ?? undefined }} onDone={() => setParams({}, { replace: true })} />
        </Section>
      )}
      <form onSubmit={create} className="mb-4 flex flex-wrap items-end gap-2">
        {topics.length > 0 && (
          <Field label="Tema" htmlFor="my-topic" className="min-w-52">
            <Select id="my-topic" value={topic.id} onChange={(e) => setParams({ tema: e.target.value })}>
              {topics.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.items.length})</option>)}
            </Select>
          </Field>
        )}
        <Field label="Novo tema" htmlFor="my-new" className="min-w-52">
          <Input id="my-new" value={name} onChange={(e) => setName(e.target.value)} placeholder="ex.: Sábado, Oração…" autoComplete="off" />
        </Field>
        <Button type="submit" disabled={!name.trim()}><Plus aria-hidden /> Criar</Button>
      </form>
      {books.status === 'loading' && <Loading>A carregar…</Loading>}
      {books.status === 'error' && <Notice tone="error" onRetry={books.retry}>{books.error}</Notice>}
      {books.status === 'ready' && (topic ? <TopicView key={topic.id} topic={topic} books={books.data} /> : (
        <Notice>
          Comece por criar um tema. Depois pode juntar-lhe coisas aqui, ou com o botão «Juntar ao meu estudo» que aparece junto de cada versículo, vídeo e áudio.
        </Notice>
      ))}
    </Page>
  );
}

function TopicView({ topic, books }: { topic: Topic; books: BibleBook[] }) {
  const of = (kind: Item['kind']) => topic.items.filter((i) => i.kind === kind);
  let n = 0;
  const numbers = new Map((['verse', 'note', 'source'] as const).flatMap(of).filter((i) => i.footnote.trim()).map((i) => [i.id, ++n]));

  const download = () => {
    const url = URL.createObjectURL(new Blob([toMarkdown(topic, (p) => verseText(books, p), location.origin)], { type: 'text/markdown;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${topic.name.replace(/[^\p{L}\p{N}]+/gu, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const list = (kind: Item['kind'], title: string) =>
    of(kind).length > 0 && (
      <section aria-label={title}>
        <h2 className="eyebrow mb-2">{title}</h2>
        <ul className="grid gap-3">
          {of(kind).map((item) => <ItemCard key={item.id} topic={topic} item={item} books={books} mark={numbers.get(item.id)} />)}
        </ul>
      </section>
    );

  return (
    <div className="grid gap-6">
      <Section className="grid gap-3 p-4">
        <Field label="Nome do tema" htmlFor="my-name">
          <Input id="my-name" defaultValue={topic.name} onBlur={(e) => e.target.value.trim() && safely(() => updateTopic(topic.id, { name: e.target.value.trim() }))} />
        </Field>
        <label className="grid gap-1.5 text-sm font-medium text-muted">
          Resumo
          <textarea className={area} rows={3} defaultValue={topic.summary} placeholder="O essencial deste tema, por palavras suas…" onChange={(e) => safely(() => updateTopic(topic.id, { summary: e.target.value }))} />
        </label>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={download}><Download aria-hidden /> Exportar (Markdown)</Button>
          <Button size="sm" variant="danger" onClick={() => window.confirm(`Apagar o tema «${topic.name}» e tudo o que tem? Não se pode desfazer.`) && safely(() => removeTopic(topic.id))}>
            <Trash2 aria-hidden /> Apagar tema
          </Button>
        </div>
      </Section>

      <Adders topic={topic} books={books} />
      {list('verse', 'Versículos')}
      {list('note', 'Notas')}
      {list('source', 'Sermões, livros e outras fontes')}

      {numbers.size > 0 && (
        <section aria-label="Notas de rodapé">
          <h2 className="eyebrow mb-2">Notas de rodapé</h2>
          <ol className="list-decimal pl-5 text-sm leading-relaxed">
            {(['verse', 'note', 'source'] as const).flatMap(of).filter((i) => numbers.has(i.id)).map((i) => <li key={i.id}>{i.footnote}</li>)}
          </ol>
        </section>
      )}
    </div>
  );
}

function Adders({ topic, books }: { topic: Topic; books: BibleBook[] }) {
  const [ref, setRef] = useState('');
  const [title, setTitle] = useState('');
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const verse = (event: FormEvent) => {
    event.preventDefault();
    const found = parseReference(books, ref);
    if (!found) return setError('Não encontrei essa passagem. Escreva, por exemplo, «João 3:16».');
    const from = found.from || 1;
    const passage = { bookIdx: found.book, chapter: found.chapter, verseStart: from, chapterEnd: found.chapter, verseEnd: found.from ? found.to || from : books[found.book].chapters[found.chapter - 1].length };
    safely(() => addItem(topic.id, { kind: 'verse', title: formatPassage(passage, books), passage }));
    setRef('');
    setError('');
  };
  const source = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    safely(() => addItem(topic.id, { kind: 'source', title: title.trim(), href: link }));
    setTitle('');
    setLink('');
  };
  return (
    <Section className="grid gap-3 p-4">
      <form onSubmit={verse} className="flex flex-wrap items-end gap-2">
        <Field label="Juntar um versículo" htmlFor="my-ref" className="min-w-52 flex-1">
          <Input id="my-ref" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="ex.: Êxodo 20:8-11" autoComplete="off" />
        </Field>
        <Button type="submit" disabled={!ref.trim()}>Juntar</Button>
      </form>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <form onSubmit={source} className="flex flex-wrap items-end gap-2">
        <Field label="Sermão, livro ou outra fonte" htmlFor="my-title" className="min-w-52 flex-1">
          <Input id="my-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="ex.: Sermão do pastor…, sábado passado" autoComplete="off" />
        </Field>
        <Field label="Ligação (opcional)" htmlFor="my-link" className="min-w-52 flex-1">
          <Input id="my-link" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…" autoComplete="off" />
        </Field>
        <Button type="submit" disabled={!title.trim()}>Juntar</Button>
      </form>
      <div>
        <Button size="sm" onClick={() => safely(() => addItem(topic.id, { kind: 'note', title: '' }))}><NotebookPen aria-hidden /> Nova nota</Button>
      </div>
    </Section>
  );
}

function ItemCard({ topic, item, books, mark }: { topic: Topic; item: Item; books: BibleBook[]; mark?: number }) {
  const [footnote, setFootnote] = useState(!!item.footnote);
  const p = item.passage;
  const name = item.title || 'nota';
  return (
    <li className="rounded-2xl border border-border bg-surface p-4">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-serif text-lg font-semibold">
          {item.href?.startsWith('/') ? <Link className="text-primary underline" to={item.href}>{item.title}</Link>
            : item.href ? <a className="text-primary underline" href={item.href} target="_blank" rel="noopener noreferrer">{item.title}</a>
            : item.title}
          {mark && <sup className="ml-1 text-sm text-primary">{mark}</sup>}
        </h3>
        <Button size="icon" variant="ghost" className="shrink-0" aria-label={`Retirar ${name} do tema`} onClick={() => window.confirm(`Retirar «${name}» deste tema?`) && safely(() => removeItem(topic.id, item.id))}>
          <Trash2 />
        </Button>
      </div>
      {p && (
        <>
          <p className="reading-text mt-1 text-base leading-relaxed">{verseText(books, p)}</p>
          <p className="mt-2 flex flex-wrap gap-x-4 text-sm">
            <Link className="text-primary underline" to={`/estudar/biblia${bibleQuery(p.bookIdx, p.chapter, { from: p.verseStart, to: p.verseEnd })}`}>Estudar</Link>
            <Link className="text-primary underline" to={`/estudar/referencias?book=${p.bookIdx}&chapter=${p.chapter}&verse=${p.verseStart}`}>Referências cruzadas</Link>
          </p>
        </>
      )}
      <textarea className={`${area} mt-3`} rows={item.kind === 'note' ? 4 : 2} defaultValue={item.text} aria-label={`Notas sobre ${name}`} placeholder={item.kind === 'note' ? 'Escreva aqui…' : 'As suas notas…'} onChange={(e) => safely(() => updateItem(topic.id, item.id, { text: e.target.value }))} />
      {footnote ? (
        <Input className="mt-2" defaultValue={item.footnote} aria-label={`Nota de rodapé de ${name}`} placeholder="Nota de rodapé…" onChange={(e) => safely(() => updateItem(topic.id, item.id, { footnote: e.target.value }))} />
      ) : (
        <Button size="sm" variant="ghost" className="mt-1" onClick={() => setFootnote(true)}><Plus aria-hidden /> Nota de rodapé</Button>
      )}
    </li>
  );
}
