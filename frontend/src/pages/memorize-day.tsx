import { Check, Headphones, Pause, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Cluster, Loading, Notice, Page, PageHeader, Section, Stat } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/field';
import { countByStatus, STATUS_LABEL, STATUS_STYLE, statusOf } from '@/lib/memo-status';
import { Progress } from '@/components/ui/progress';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import {
  blocksOf, chunks, DAY_PLAN, grade, hiddenWords, initials, passageText, referenceOptions, seedOf, shuffled, words, type MemoItem,
} from '@/lib/memorize';
import { useAsync } from '@/lib/use-async';
import { cn } from '@/lib/utils';

type Tech = 'ouvir' | 'imagem' | 'letras' | 'lacunas' | 'ordem' | 'escrever' | 'referencia';

const TECHS: { value: Tech; label: string; why: string }[] = [
  { value: 'ouvir', label: '1 · Ouvir e dizer', why: 'Ouvir e dizer em voz alta usa dois sentidos ao mesmo tempo (efeito de produção): lembra-se melhor o que se disse.' },
  { value: 'imagem', label: '2 · Imagem', why: 'Uma imagem mental absurda ou vívida agarra-se à memória (método dos lugares e imagens-chave). Escreva a sua.' },
  { value: 'letras', label: '3 · Primeiras letras', why: 'Só a primeira letra de cada palavra: o cérebro tem de recuperar o resto, e é recuperar que fixa.' },
  { value: 'lacunas', label: '4 · Lacunas', why: 'Esconder cada vez mais palavras (cloze progressivo) passa do reconhecer para o lembrar.' },
  { value: 'ordem', label: '5 · Ordenar', why: 'Reconstruir a frase em blocos de 3 palavras fixa a sequência e o ritmo.' },
  { value: 'escrever', label: '6 · Escrever', why: 'Recordação livre (testar-se) é a técnica com melhor evidência: mostra o que realmente sabe.' },
  { value: 'referencia', label: '7 · Onde está?', why: 'Ligar o texto à referência: só assim o saberá citar e encontrar.' },
];

const KEY = 'bibleMemoDay.v1';
type Done = Record<string, Tech[]>;

const today = () => new Date().toISOString().slice(0, 10);
function readDone(): Done {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}') as { day?: string; done?: Done };
    return raw.day === today() && raw.done ? raw.done : {};
  } catch {
    return {};
  }
}

async function load() {
  await loadGroups(['bible', 'memoList']);
  return window.BIBLE_PT as BibleBook[];
}

function readItems(): MemoItem[] {
  return ((window.BibleMemoList?.getAll() ?? []) as MemoItem[]).slice().sort((a, b) => a.bookIdx - b.bookIdx || a.chapter - b.chapter || a.verseStart - b.verseStart);
}

export function MemorizeDayPage() {
  const state = useAsync(load);
  return (
    <Page>
      <PageHeader
        title="Decorar a lista num dia"
        description="Um plano com sete técnicas e recordação espaçada ao longo do dia. Cada versículo passa por várias formas de o recuperar da memória, em blocos pequenos e com ganhos visíveis."
      />
      {state.status === 'loading' && <Loading>A carregar…</Loading>}
      {state.status === 'error' && <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>}
      {state.status === 'ready' && <Session books={state.data} />}
    </Page>
  );
}

function Session({ books }: { books: BibleBook[] }) {
  const [items, setItems] = useState(readItems);
  const [done, setDone] = useState<Done>(readDone);
  const [blockSize, setBlockSize] = useState(5);
  const [block, setBlock] = useState(0);
  const [index, setIndex] = useState(0);
  const [tech, setTech] = useState<Tech>('ouvir');
  const [show, setShow] = useState<'pending' | 'all' | 'new' | 'learning' | 'mastered'>('pending');

  useEffect(() => {
    const refresh = () => setItems(readItems());
    window.addEventListener('memolistchange', refresh);
    return () => window.removeEventListener('memolistchange', refresh);
  }, []);

  const shownItems = useMemo(() => items.filter((i) => (show === 'all' ? true : show === 'pending' ? !i.mastered : statusOf(i) === show)), [items, show]);
  const blocks = useMemo(() => blocksOf(shownItems, blockSize), [shownItems, blockSize]);
  const current = blocks[Math.min(block, blocks.length - 1)] ?? [];
  const item = current[Math.min(index, current.length - 1)];
  const text = item ? passageText(books, item) : '';

  const mark = useCallback((key: string, t: Tech) => {
    setDone((d) => {
      if (d[key]?.includes(t)) return d;
      const next = { ...d, [key]: [...(d[key] ?? []), t] };
      // the fifth technique of the day counts as one review of the verse (so it stops being «novo»)
      if (next[key].length === 5) window.BibleMemoList?.recordReviewByKey?.(key);
      localStorage.setItem(KEY, JSON.stringify({ day: today(), done: next }));
      return next;
    });
  }, []);

  if (!items.length) {
    return <Notice>A lista de memorização está vazia. Na prática livre, clique na referência de um versículo para o adicionar, ou use «Memorizar» noutras páginas.</Notice>;
  }

  const counts = countByStatus(items);
  const total = items.length * TECHS.length;
  const count = items.reduce((n, i) => n + (done[i.key]?.length ?? 0), 0);
  const learned = items.filter((i) => (done[i.key]?.length ?? 0) >= 5).length;
  const techInfo = TECHS.find((t) => t.value === tech)!;
  const go = (d: number) => {
    const n = index + d;
    if (n >= 0 && n < current.length) setIndex(n);
    else if (n >= current.length && block < blocks.length - 1) {
      setBlock(block + 1);
      setIndex(0);
      toast.success(`Bloco ${block + 1} concluído. Respire e continue!`);
    } else if (n < 0 && block > 0) {
      setBlock(block - 1);
      setIndex(blocks[block - 1].length - 1);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <Section className="flex flex-col gap-4 p-5">
        <Cluster className="gap-8">
          <Stat value={items.length} label="versículos na lista" />
          <Stat value={`${learned}/${items.length}`} label="com 5 técnicas feitas hoje" emphasis />
          <Stat value={`${Math.round((count / total) * 100)}%`} label="do plano de hoje" />
        </Cluster>
        <Progress value={(count / total) * 100} label="Progresso do dia" tone="success" />
        <label className="flex items-center gap-2 text-sm">
          Versículos por bloco
          <select
            className="h-9 rounded-lg border border-[var(--control-border)] bg-surface px-2"
            value={blockSize}
            onChange={(e) => {
              setBlockSize(Number(e.target.value));
              setBlock(0);
              setIndex(0);
            }}
          >
            {[3, 4, 5, 6, 7].map((n) => <option key={n}>{n}</option>)}
          </select>
          <span className="text-muted">A memória de trabalho segura 4 a 7 itens: blocos pequenos dão pequenas vitórias.</span>
        </label>
      </Section>

      <Section className="flex flex-col gap-4 p-5">
        <Cluster label="Estado dos versículos">
          {(['new', 'learning', 'mastered'] as const).map((st) => (
            <span key={st} className={cn('rounded-full px-3 py-1 text-sm font-semibold', STATUS_STYLE[st])}>{counts[st]} {STATUS_LABEL[st].toLowerCase()}{counts[st] === 1 ? '' : 's'}</span>
          ))}
          <label className="ml-auto flex items-center gap-2 text-sm">
            Mostrar
            <select
              className="h-9 rounded-lg border border-[var(--control-border)] bg-surface px-2"
              value={show}
              onChange={(e) => { setShow(e.target.value as typeof show); setBlock(0); setIndex(0); }}
            >
              <option value="pending">Por gravar</option>
              <option value="all">Todos</option>
              <option value="new">Novos</option>
              <option value="learning">A aprender</option>
              <option value="mastered">Gravados</option>
            </select>
          </label>
        </Cluster>
        {!current.length && <p className="text-muted">Nenhum versículo neste estado. Escolha «Todos» ou outro estado em «Mostrar».</p>}
        <h2 className="font-serif text-xl font-semibold">Bloco {Math.min(block, Math.max(blocks.length, 1) - 1) + 1} de {Math.max(blocks.length, 1)}</h2>
        <Cluster label="Versículos do bloco">
          {current.map((i, n) => (
            <button
              key={i.key}
              type="button"
              onClick={() => setIndex(n)}
              aria-pressed={n === index}
              className={cn(
                'min-h-11 cursor-pointer rounded-full border px-3 text-sm',
                n === index ? 'border-primary bg-primary-soft font-semibold text-primary' : 'border-border bg-surface',
              )}
            >
              {(done[i.key]?.length ?? 0) >= 5 && <Check className="mr-1 inline size-3.5 text-success" aria-hidden />}
              {i.reference} <span className="text-muted">{done[i.key]?.length ?? 0}/{TECHS.length}</span>
              <span className={cn('ml-1.5 rounded-full px-1.5 text-xs font-semibold', STATUS_STYLE[statusOf(i)])}>{STATUS_LABEL[statusOf(i)]}</span>
            </button>
          ))}
        </Cluster>
        <Segmented label="Técnica" value={tech} onChange={setTech} options={TECHS.map((t) => ({ value: t.value, label: t.label }))} />
        <p className="text-sm text-muted">{techInfo.why}</p>

        {item && (
          <div className="rounded-xl border border-border p-4" key={`${item.key}-${tech}`}>
            <h3 className="mb-3 font-serif text-lg font-semibold text-primary">{item.reference}</h3>
            {tech === 'ouvir' && <Listen text={text} onDone={() => mark(item.key, 'ouvir')} />}
            {tech === 'imagem' && <Image item={item} text={text} onDone={() => mark(item.key, 'imagem')} />}
            {tech === 'letras' && <Letters text={text} onDone={() => mark(item.key, 'letras')} />}
            {tech === 'lacunas' && <Cloze text={text} onDone={() => mark(item.key, 'lacunas')} />}
            {tech === 'ordem' && <Order text={text} onDone={() => mark(item.key, 'ordem')} />}
            {tech === 'escrever' && <Write text={text} onDone={() => mark(item.key, 'escrever')} />}
            {tech === 'referencia' && <Where items={items} item={item} text={text} onDone={() => mark(item.key, 'referencia')} />}
          </div>
        )}
        <Cluster>
          <Button onClick={() => go(-1)} disabled={block === 0 && index === 0}>Anterior</Button>
          <Button variant="primary" onClick={() => go(1)}>Próximo versículo</Button>
          {item && (
            <Button variant="soft" onClick={() => { window.BibleMemoList?.toggleMastered(item.key); setItems(readItems()); }}>
              {item.mastered ? 'Desmarcar «gravado na mente»' : 'Já sei: marcar «gravado na mente»'}
            </Button>
          )}
        </Cluster>
      </Section>

      <Section className="flex flex-col gap-3 p-5">
        <h2 className="font-serif text-xl font-semibold">Como distribuir o dia</h2>
        <p className="text-sm text-muted">
          Reler muito seguido engana: parece que se sabe. Voltar a testar-se com intervalos crescentes (recordação espaçada) é o que
          passa o texto para a memória longa. Repita as técnicas 2 a 6 em cada hora abaixo, só nos versículos que falharem.
        </p>
        <ol className="flex flex-col gap-2">
          {DAY_PLAN.map((s) => (
            <li key={s.title} className="rounded-lg bg-surface-2 px-3 py-2 text-sm">
              <strong>{s.title}.</strong> {s.what}
            </li>
          ))}
        </ol>
        <h3 className="mt-2 font-semibold">Para o prazer e a eficácia</h3>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li><strong>Palácio da memória:</strong> associe cada versículo a um lugar da sua casa, pela ordem em que caminha (porta, sala, cozinha…). Ao recitar, passeie mentalmente.</li>
          <li><strong>Sentido primeiro:</strong> diga o versículo por palavras suas antes de o decorar. O que se compreende fixa-se mais depressa.</li>
          <li><strong>Cante ou dê ritmo:</strong> a melodia e o ritmo seguram a ordem das palavras. Experimente batucar o compasso.</li>
          <li><strong>Gestos:</strong> um gesto por ideia (apontar ao céu, mão no peito) cria uma segunda pista de recuperação.</li>
          <li><strong>Pausas e movimento:</strong> 25 minutos de foco, 5 de pausa, de preferência a caminhar. Recitar a andar é agradável e funciona.</li>
          <li><strong>Ensinar:</strong> recite a alguém ou grave a sua voz. Explicar a outra pessoa mostra o que falta.</li>
          <li><strong>Orar o versículo:</strong> transforme-o numa oração curta. Decorar para viver é mais profundo do que decorar para passar.</li>
          <li><strong>Sono:</strong> a última revisão antes de dormir e uma breve ao acordar consolidam o dia.</li>
        </ul>
        <Button variant="danger" className="w-fit" onClick={() => { localStorage.removeItem(KEY); setDone({}); toast.info('Progresso de hoje reposto.'); }}>
          <RotateCcw /> Recomeçar o dia
        </Button>
      </Section>
    </div>
  );
}

/* ---------- techniques ---------- */

function Listen({ text, onDone }: { text: string; onDone: () => void }) {
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(0.85);
  const [times, setTimes] = useState(0);
  const supported = typeof speechSynthesis !== 'undefined';
  useEffect(() => () => { if (supported) speechSynthesis.cancel(); }, [supported]);
  const play = () => {
    speechSynthesis.cancel();
    setPlaying(true);
    let left = 3;
    const say = () => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'pt-PT';
      u.rate = rate;
      u.onend = () => {
        left--;
        setTimes((t) => t + 1);
        if (left > 0) say();
        else { setPlaying(false); onDone(); }
      };
      u.onerror = () => setPlaying(false);
      speechSynthesis.speak(u);
    };
    say();
  };
  return (
    <div className="flex flex-col gap-3">
      <p className="font-serif text-lg leading-relaxed">{text}</p>
      <Cluster>
        {supported ? (
          <Button variant="primary" onClick={playing ? () => { speechSynthesis.cancel(); setPlaying(false); } : play}>
            {playing ? <><Pause /> Parar</> : <><Headphones /> Ouvir 3 vezes</>}
          </Button>
        ) : <span className="text-sm text-muted">Este navegador não tem voz. Leia em voz alta.</span>}
        <label className="flex items-center gap-2 text-sm">Velocidade
          <input type="range" min={0.6} max={1.2} step={0.05} value={rate} onChange={(e) => setRate(Number(e.target.value))} />
        </label>
        <span className="text-sm text-muted">Ouvido {times}×</span>
        <Button onClick={onDone}>Li e disse em voz alta 3 vezes</Button>
      </Cluster>
    </div>
  );
}

function Image({ item, text, onDone }: { item: MemoItem; text: string; onDone: () => void }) {
  const [note, setNote] = useState(item.note ?? '');
  return (
    <div className="flex flex-col gap-3">
      <p className="font-serif text-lg leading-relaxed">{text}</p>
      <p className="text-sm text-muted">Feche os olhos: que cena vê? Use cores, movimento e algo exagerado. Escolha uma palavra-âncora e um lugar da sua casa.</p>
      <textarea
        className="min-h-24 rounded-lg border border-[var(--control-border)] bg-surface p-3"
        aria-label="A minha imagem ou lugar"
        placeholder="Ex.: Na porta de casa, um mundo enorme abraçado por um Pai…"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <Button className="w-fit" variant="primary" onClick={() => { window.BibleMemoList?.updateNote(item.key, note); onDone(); toast.success('Imagem guardada na nota do versículo.'); }}>
        Guardar imagem
      </Button>
    </div>
  );
}

function Letters({ text, onDone }: { text: string; onDone: () => void }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <p className="font-serif text-2xl leading-relaxed tracking-wide" aria-label="Primeiras letras">{initials(text)}</p>
      <p className="text-sm text-muted">Diga o versículo em voz alta guiado pelas letras. Depois confira.</p>
      {shown && <p className="rounded-lg bg-surface-2 p-3 leading-relaxed">{text}</p>}
      <Cluster>
        <Button onClick={() => setShown((s) => !s)}>{shown ? 'Esconder' : 'Conferir'}</Button>
        <Button variant="primary" onClick={onDone}>Disse-o de cor</Button>
      </Cluster>
    </div>
  );
}

function Cloze({ text, onDone }: { text: string; onDone: () => void }) {
  const [level, setLevel] = useState(25);
  const [open, setOpen] = useState<Set<number>>(new Set());
  const hidden = useMemo(() => hiddenWords(text, level), [text, level]);
  const ws = words(text);
  return (
    <div className="flex flex-col gap-3">
      <Cluster label="Percentagem escondida">
        {[25, 50, 75, 100].map((p) => (
          <Button key={p} variant={level === p ? 'primary' : 'secondary'} onClick={() => { setLevel(p); setOpen(new Set()); if (p === 100) onDone(); }}>{p}%</Button>
        ))}
      </Cluster>
      <p className="font-serif text-lg leading-loose">
        {ws.map((w, i) =>
          hidden.has(i) && !open.has(i) ? (
            <button
              key={i}
              type="button"
              aria-label="Palavra escondida: toque para ver"
              onClick={() => setOpen(new Set(open).add(i))}
              className="mx-0.5 inline-block min-w-8 cursor-pointer rounded border-b-2 border-primary bg-primary-soft px-1 align-baseline text-transparent"
            >
              {'_'.repeat(Math.max(2, Math.min(w.length, 8)))}
            </button>
          ) : (
            <span key={i}>{w} </span>
          ),
        )}
      </p>
      <p className="text-sm text-muted">Tente dizer a palavra antes de a revelar. Chegue aos 100% para completar a técnica.</p>
    </div>
  );
}

function Order({ text, onDone }: { text: string; onDone: () => void }) {
  const parts = useMemo(() => chunks(text), [text]);
  const pool = useMemo(() => shuffled(parts.map((p, i) => ({ p, i })), seedOf(text) + 3), [parts, text]);
  const [picked, setPicked] = useState<number[]>([]);
  const [wrong, setWrong] = useState(false);
  const pick = (i: number) => {
    if (i === picked.length) {
      const next = [...picked, i];
      setPicked(next);
      setWrong(false);
      if (next.length === parts.length) { onDone(); toast.success('Frase reconstruída!'); }
    } else setWrong(true);
  };
  return (
    <div className="flex flex-col gap-3">
      <p className="min-h-12 rounded-lg bg-surface-2 p-3 font-serif text-lg">{picked.map((i) => parts[i]).join(' ') || 'Toque nos blocos pela ordem certa…'}</p>
      {wrong && <p role="alert" className="text-sm text-danger">Esse bloco não é o próximo. Tente outra vez.</p>}
      <Cluster>
        {pool.map(({ p, i }) => (
          <Button key={i} disabled={picked.includes(i)} onClick={() => pick(i)}>{p}</Button>
        ))}
      </Cluster>
      <Button className="w-fit" onClick={() => { setPicked([]); setWrong(false); }}>Recomeçar</Button>
    </div>
  );
}

function Write({ text, onDone }: { text: string; onDone: () => void }) {
  const [typed, setTyped] = useState('');
  const [result, setResult] = useState<ReturnType<typeof grade> | null>(null);
  const ws = words(text);
  return (
    <div className="flex flex-col gap-3">
      <textarea
        className="min-h-28 rounded-lg border border-[var(--control-border)] bg-surface p-3"
        aria-label="Escreva o versículo de memória"
        placeholder="Escreva o versículo sem olhar…"
        value={typed}
        onChange={(e) => { setTyped(e.target.value); setResult(null); }}
      />
      <Button className="w-fit" variant="primary" onClick={() => {
        const g = grade(text, typed);
        setResult(g);
        if (g.percent >= 90) { onDone(); toast.success(`${g.percent}%. Muito bem!`); }
      }}>Verificar</Button>
      {result && (
        <div className="flex flex-col gap-2">
          <p className="text-sm">{result.correct} de {result.total} palavras ({result.percent}%){result.percent < 90 && '. Repita: o que falha volta à fila.'}</p>
          <p className="font-serif text-lg leading-relaxed">
            {ws.map((w, i) => <span key={i} className={result.marks[i] === 'ok' ? 'text-success' : 'text-danger underline'}>{w} </span>)}
          </p>
        </div>
      )}
    </div>
  );
}

function Where({ items, item, text, onDone }: { items: MemoItem[]; item: MemoItem; text: string; onDone: () => void }) {
  const options = useMemo(() => referenceOptions(items, item.key, seedOf(item.key)), [items, item]);
  const [answer, setAnswer] = useState<string | null>(null);
  if (items.length < 2) return <p className="text-sm text-muted">Precisa de pelo menos 2 versículos na lista para esta técnica.</p>;
  return (
    <div className="flex flex-col gap-3">
      <p className="font-serif text-lg leading-relaxed">{text}</p>
      <Cluster label="Qual é a referência?">
        {options.map((o) => {
          const right = answer && o.key === item.key;
          const bad = answer === o.key && o.key !== item.key;
          return (
            <Button
              key={o.key}
              variant={right ? 'success' : bad ? 'danger' : 'secondary'}
              disabled={!!answer && !right && !bad}
              onClick={() => { setAnswer(o.key); if (o.key === item.key) onDone(); }}
            >
              {o.reference}
            </Button>
          );
        })}
      </Cluster>
      {answer && <Button className="w-fit" onClick={() => setAnswer(null)}>Tentar outra vez</Button>}
    </div>
  );
}
