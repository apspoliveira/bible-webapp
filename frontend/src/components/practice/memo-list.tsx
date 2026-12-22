import { CircleCheck, PencilLine, Play, Shuffle, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { dueToday, nextReviewLabel } from '@/lib/spaced';
import { Section } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Input, SearchInput, Select } from '@/components/ui/field';
import { countByStatus, STATUS_LABEL, STATUS_STYLE, statusOf } from '@/lib/memo-status';
import { bibleFor, type Lang } from '@/lib/practice';
import { cn } from '@/lib/utils';

export interface MemoItem {
  key: string;
  bookIdx: number;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  reference: string;
  source: string;
  context?: string;
  note?: string;
  lastReviewedAt: number | null;
  reviewCount: number;
  mastered: boolean;
}

const SOURCES: Record<string, string> = { tcr: 'Cadeia Thompson', crossrefs: 'Referências cruzadas', 'study-books': 'Livros de estudo' };

export function MemoList({ items, lang, onPractice, onStartReview }: { items: MemoItem[]; lang: Lang; onPractice: (item: MemoItem) => void; onStartReview: () => void }) {
  const due = dueToday(items);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');

  const textOf = (item: MemoItem) => {
    const chapter = (bibleFor(lang)[item.bookIdx] ?? window.BIBLE_PT![item.bookIdx])?.chapters[item.chapter - 1] ?? [];
    const range = item.verseEnd > item.verseStart;
    const parts: string[] = [];
    for (let v = item.verseStart; v <= item.verseEnd; v++) if (chapter[v - 1]) parts.push(range ? `${v}. ${chapter[v - 1]}` : chapter[v - 1]);
    return parts.join(' ');
  };

  const needle = query.trim().toLowerCase();
  const shown = items.filter(
    (item) =>
      (filter === 'all' || (filter === 'pending' ? !item.mastered : statusOf(item) === filter)) &&
      (!needle || [item.reference, item.note, item.context, textOf(item)].some((s) => s?.toLowerCase().includes(needle))),
  );
  const counts = countByStatus(items);

  const review = (random: boolean) => {
    const pool = shown.length ? shown : items;
    const next = random
      ? pool[Math.floor(Math.random() * pool.length)]
      : [...pool].sort((a, b) => Number(a.mastered) - Number(b.mastered) || (a.lastReviewedAt || 0) - (b.lastReviewedAt || 0))[0];
    if (next) onPractice(next);
  };

  return (
    <div className="grid gap-4">
      <Section className="flex flex-wrap items-center justify-between gap-3 border-primary/40 p-4">
        <div>
          <h2 className="font-semibold">Revisão de hoje</h2>
          <p className="text-sm text-muted">
            {due.length
              ? `${due.length} versículo(s) para rever hoje. Cada revisão feita adia o versículo: 1, 3, 7, 14, 30, 60 e 120 dias.`
              : items.length
                ? 'Nada para rever hoje. Volte amanhã, ou pratique à vontade.'
                : 'Guarde versículos para a revisão aparecer aqui.'}
          </p>
        </div>
        <Button variant="primary" disabled={!due.length} onClick={onStartReview}>
          <Play /> Começar a revisão de hoje
        </Button>
      </Section>

      <Section className="@container p-4">
        <div className="grid gap-3 @2xl:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_auto] @2xl:items-center">
        <SearchInput value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Filtrar a lista" placeholder="Referência, texto ou nota…" />
        <Select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filtrar estado">
          <option value="all">Todos os versículos</option>
          <option value="pending">Por gravar (novos e a aprender)</option>
          <option value="new">Novos</option>
          <option value="learning">A aprender</option>
          <option value="mastered">Gravados na mente</option>
        </Select>
        <div className="flex gap-2">
          <Button variant="primary" disabled={!items.length} onClick={() => review(false)}>
            <Play /> Rever próximo
          </Button>
          <Button disabled={!items.length} onClick={() => review(true)}>
            <Shuffle /> Aleatório
          </Button>
          <Button asChild variant="practice" title="Sete técnicas e um plano de revisões para saber a lista toda num dia">
            <Link to="/praticar/dia">Decorar num dia</Link>
          </Button>
        </div>
        </div>
      </Section>

      <p className="text-sm text-muted">
        {items.length
          ? `${items.length} versículo(s) · ${counts.new} novo(s) · ${counts.learning} a aprender · ${counts.mastered} gravado(s) na mente`
          : 'Ainda não guardou versículos para memorização.'}
      </p>

      {!items.length && (
        <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted">
          Use <strong>Memorizar</strong> no verso único, ou explore a <Link className="text-primary underline" to="/temas/cadeia-thompson">Cadeia Thompson</Link> e as{' '}
          <Link className="text-primary underline" to="/estudar/referencias">Referências cruzadas</Link> para enviar versículos para aqui.
        </p>
      )}
      {!!items.length && !shown.length && <p className="text-sm text-muted">Nenhum versículo corresponde ao filtro atual.</p>}

      <ul className="grid gap-3">
        {shown.map((item) => (
          <li key={item.key} className={cn('min-w-0 rounded-2xl border bg-surface p-4', item.mastered ? 'border-success' : 'border-border')}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="font-serif text-primary">{item.reference}</strong>
                <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', STATUS_STYLE[statusOf(item)])}>{STATUS_LABEL[statusOf(item)]}</span>
                <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted">{SOURCES[item.source] ?? 'Prática bíblica'}</span>
                {item.context && <span className="text-sm text-muted">{item.context}</span>}
              </div>
              <div className="flex gap-1.5">
                <Button size="sm" variant="primary" onClick={() => onPractice(item)}>
                  <PencilLine /> Praticar
                </Button>
                <Button size="sm" variant={item.mastered ? 'success' : 'secondary'} aria-pressed={item.mastered} onClick={() => window.BibleMemoList!.toggleMastered(item.key)}>
                  <CircleCheck /> {item.mastered ? 'Gravado' : 'Marcar gravado'}
                </Button>
                <Button size="sm" variant="danger" aria-label={`Remover ${item.reference}`} title="Remover da lista" onClick={() => window.BibleMemoList!.remove(item.key)}>
                  <Trash2 />
                </Button>
              </div>
            </div>
            <p className="my-2 font-serif leading-relaxed">{textOf(item) || 'Texto indisponível nesta tradução.'}</p>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                className="min-w-0 flex-1"
                defaultValue={item.note ?? ''}
                aria-label={`Nota sobre ${item.reference}`}
                placeholder="Nota de prazer / sentido do versículo…"
                onBlur={(e) => e.target.value !== (item.note ?? '') && window.BibleMemoList!.updateNote(item.key, e.target.value)}
              />
              <span className="text-sm whitespace-nowrap text-muted">
                {item.reviewCount === 1 ? 'Revisto 1 vez' : `Revisto ${item.reviewCount || 0} vezes`}
                {item.lastReviewedAt ? ` · último: ${new Date(item.lastReviewedAt).toLocaleDateString('pt-PT')}` : ''}
                {nextReviewLabel(item) ? ` · ${nextReviewLabel(item)}` : ''}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
