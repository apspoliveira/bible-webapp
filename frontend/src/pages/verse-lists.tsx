import { ClipboardCopy, Download, Plus, Zap } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Cluster, Loading, Notice, Page, PageHeader, ResultsHeader, Section } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Checkbox, Chip, Field, Input, Select } from '@/components/ui/field';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { useAsync } from '@/lib/use-async';
import { downloadText } from '@/lib/utils';


async function load() {
  await loadGroups(['bible', 'verseList']);
  return window.BIBLE_PT as BibleBook[];
}

const EXAMPLES: [string, string, string][] = [
  ['Um versículo', 'João 3:16', 'Gera: João 3:16'],
  ['Intervalo de versículos', 'João 3:16-18', 'Gera: João 3:16, João 3:17, João 3:18'],
  ['Capítulo inteiro', 'Salmos 23', 'Gera um versículo por linha, até ao fim do capítulo'],
  ['Múltiplos intervalos', 'João 3:16; Romanos 8:28-30', 'Gera uma lista combinada de ambos'],
  ['Intervalos de capítulos', 'Génesis 1-3', 'Gera todos os versículos de Génesis 1, 2 e 3'],
];

export function VerseListsPage() {
  const state = useAsync(load);
  return (
    <Page>
      <PageHeader
        title="Gerador de listas de versículos"
        description="Crie listas de referências bíblicas (uma por linha) a partir de capítulos ou intervalos de versículos."
        actions={
          <Button asChild size="sm">
            <Link to="/estudar/referencias">Referências cruzadas</Link>
          </Button>
        }
      />
      {state.status === 'loading' && <Loading>A carregar…</Loading>}
      {state.status === 'error' && <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>}
      {state.status === 'ready' && <Generator books={state.data} />}
    </Page>
  );
}

function Generator({ books }: { books: BibleBook[] }) {
  const [quick, setQuick] = useState('');
  const [book, setBook] = useState(0);
  const [chapter, setChapter] = useState(0);
  const [verse, setVerse] = useState(0);
  const [endChapter, setEndChapter] = useState(0);
  const [endVerse, setEndVerse] = useState(0);
  const [whole, setWhole] = useState(false);
  const [ranges, setRanges] = useState<string[]>([]);
  const [output, setOutput] = useState('');
  const [count, setCount] = useState(0);

  const chapters = books[book].chapters;

  const fromForm = () => {
    const name = books[book].name;
    if (whole) return `${name} ${chapter + 1}${endChapter === chapter ? '' : `-${endChapter + 1}`}`;
    if (endChapter === chapter) return `${name} ${chapter + 1}:${verse + 1}${endVerse > verse ? `–${endVerse + 1}` : ''}`;
    return `${name} ${chapter + 1}:${verse + 1}-${endChapter + 1}:${endVerse + 1}`;
  };

  const add = () => {
    const ref = fromForm();
    try {
      window.VerseList!.generate(ref, books);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error));
      return;
    }
    if (!ranges.includes(ref)) {
      setRanges([...ranges, ref]);
      toast.success('Intervalo adicionado. Clique em Gerar.');
    }
  };

  const generate = () => {
    const list = [...ranges, ...(quick.trim() ? [quick.trim()] : [])];
    if (!list.length) {
      toast.warning('Nenhuma referência para gerar.');
      return;
    }
    try {
      const out = window.VerseList!.generate(list.join(';'), books);
      setOutput(out);
      setCount(list.length);
      toast.success('Lista gerada com sucesso!');
    } catch (error) {
      setOutput('');
      toast.error(`Erro ao gerar a lista: ${error instanceof Error ? error.message : error}`);
    }
  };

  const endVerses = (chapters[endChapter] ?? []).map((_, i) => i).filter((i) => endChapter > chapter || i >= verse);

  return (
    <div className="grid gap-6">
      <Section className="p-5">
        <h2 className="font-serif text-lg font-semibold">Entrada de referência</h2>
        <p className="mb-4 mt-1 text-sm text-muted">
          Formato: <code>Livro Capítulo:Versículo</code>, <code>Livro Capítulo:Versículo-Versículo</code> ou <code>Livro Capítulo-Capítulo</code>. Separe vários intervalos com «;».
        </p>
        <div className="grid gap-4">
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Referência rápida ou múltiplos intervalos" htmlFor="v-quick" className="min-w-64 flex-1">
              <Input
                id="v-quick" 
                value={quick}
                autoComplete="off"
                onChange={(e) => setQuick(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && generate()}
                placeholder="Ex.: João 3:16-18; Romanos 8:28-30; Salmos 23 ou Génesis 1:1-3"
              />
            </Field>
            <Button variant="primary" onClick={generate} disabled={!quick.trim() && !ranges.length}>
              <Zap aria-hidden /> Gerar
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-5">
            <Field label="Livro" htmlFor="v-book">
              <Select
                id="v-book"
                value={book}
                onChange={(e) => {
                  setBook(Number(e.target.value));
                  setChapter(0);
                  setVerse(0);
                  setEndChapter(0);
                  setEndVerse(0);
                }}
              >
                {books.map((b, i) => (
                  <option key={b.name} value={i}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Capítulo inicial" htmlFor="v-chapter">
              <Select
                id="v-chapter"
                value={chapter}
                onChange={(e) => {
                  const c = Number(e.target.value);
                  setChapter(c);
                  setVerse(0);
                  setEndChapter(c);
                  setEndVerse(0);
                }}
              >
                {chapters.map((_, i) => (
                  <option key={i} value={i}>
                    {i + 1}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Versículo inicial" htmlFor="v-verse">
              <Select
                id="v-verse"
                value={verse}
                disabled={whole}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVerse(v);
                  if (endChapter === chapter && endVerse < v) setEndVerse(v);
                }}
              >
                {chapters[chapter].map((_, i) => (
                  <option key={i} value={i}>
                    {i + 1}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Capítulo final" htmlFor="v-end-chapter">
              <Select
                id="v-end-chapter"
                value={endChapter}
                onChange={(e) => {
                  const c = Number(e.target.value);
                  setEndChapter(c);
                  setEndVerse(c > chapter ? chapters[c].length - 1 : verse);
                }}
              >
                {chapters.map((_, i) => i).filter((i) => i >= chapter).map((i) => (
                  <option key={i} value={i}>
                    {i + 1}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Versículo final" htmlFor="v-end-verse">
              <Select id="v-end-verse" value={endVerse} disabled={whole} onChange={(e) => setEndVerse(Number(e.target.value))}>
                {endVerses.map((i) => (
                  <option key={i} value={i}>
                    {i + 1}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={whole} onChange={(e) => setWhole(e.target.checked)} />
              Capítulo inteiro
            </label>
            <Button size="sm" onClick={add}>
              <Plus aria-hidden /> Adicionar à lista
            </Button>
            {ranges.length > 0 && (
              <Button size="sm" variant="ghost" onClick={() => setRanges([])}>
                Limpar lista
              </Button>
            )}
          </div>
          {ranges.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {ranges.map((r) => (
                <Chip key={r} onRemove={() => setRanges(ranges.filter((x) => x !== r))} removeLabel={`Remover ${r}`}>{r}</Chip>
              ))}
            </div>
          )}
        </div>
      </Section>

      {output && (
        <Section className="p-5" aria-labelledby="v-result">
          <ResultsHeader id="v-result" title="Resultado" summary={`${count} intervalo(s) → ${output.split('\n').length} versículos`}>
            <Cluster label="Copiar ou descarregar">
              <Button
                size="sm"
                onClick={() =>
                  navigator.clipboard?.writeText(output).then(
                    () => toast.success('Lista copiada para a área de transferência!'),
                    () => toast.error('Não foi possível copiar. Descarregue o ficheiro .txt.'),
                  )
                }
              >
                <ClipboardCopy aria-hidden /> Copiar
              </Button>
              <Button size="sm" onClick={() => downloadText('versiculos.txt', output)}>
                <Download aria-hidden /> Descarregar
              </Button>
            </Cluster>
          </ResultsHeader>
          <div className="h-3" />
          <pre className="whitespace-pre-wrap break-words rounded-xl bg-surface-2 p-4 font-mono text-sm">{output}</pre>
        </Section>
      )}

      <Section className="p-5">
        <h2 className="mb-3 font-serif text-lg font-semibold">Exemplos de utilização</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {EXAMPLES.map(([title, code, text]) => (
            <button key={title} type="button" onClick={() => setQuick(code)} className="rounded-xl border border-border p-3 text-left hover:bg-surface-2">
              <div className="text-sm font-medium">{title}</div>
              <code className="my-1 block text-sm text-muted">{code}</code>
              <div className="text-sm">{text}</div>
            </button>
          ))}
        </div>
      </Section>
    </div>
  );
}
