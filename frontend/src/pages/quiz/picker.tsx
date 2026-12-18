import { Check, Shuffle } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Section } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import type { Level, Result } from '@/lib/quiz';
import { cn } from '@/lib/utils';
import { formatNumber } from '@/lib/utils';

export const LEVEL_INFO: Record<Level, { label: string; blurb: string }> = {
  normal: { label: 'Normal', blurb: 'Perguntas simples sobre pessoas, lugares e ensinos de cada livro, em português, com uma nota do que aprender.' },
  hard: { label: 'Difícil', blurb: 'Pormenores do texto e das cartas, em português, mais exigentes.' },
  english: { label: 'Em inglês', blurb: 'Banco grande de várias fontes, com explicações. Cada ronda tem 20 perguntas ao acaso.' },
  course: { label: 'Da disciplina', blurb: 'Os quizzes do seu curso de Introdução ao Novo Testamento (Romanos e Atos), em inglês.' },
};

/** The books in the order readers know them, so a book is easy to find. */
const GROUPS: { testament: 'antigo' | 'novo'; title: string; books: string[] }[] = [
  { testament: 'antigo', title: 'Lei (Pentateuco)', books: ['Gênesis', 'Êxodo', 'Levítico', 'Números', 'Deuteronômio'] },
  { testament: 'antigo', title: 'Livros históricos', books: ['Josué', 'Juízes', 'Rute', '1 Samuel', '2 Samuel', '1 Reis', '2 Reis', '1 Crônicas', '2 Crônicas', 'Esdras', 'Neemias', 'Ester'] },
  { testament: 'antigo', title: 'Poesia e sabedoria', books: ['Jó', 'Salmos', 'Provérbios', 'Eclesiastes', 'Cânticos'] },
  { testament: 'antigo', title: 'Profetas', books: ['Isaías', 'Jeremias', 'Lamentações de Jeremias', 'Ezequiel', 'Daniel', 'Oséias', 'Joel', 'Amós', 'Obadias', 'Jonas', 'Miquéias', 'Naum', 'Habacuque', 'Sofonias', 'Ageu', 'Zacarias', 'Malaquias'] },
  { testament: 'novo', title: 'Evangelhos', books: ['Mateus', 'Marcos', 'Lucas', 'João'] },
  { testament: 'novo', title: 'História da igreja', books: ['Atos'] },
  { testament: 'novo', title: 'Cartas de Paulo', books: ['Romanos', '1 Coríntios', '2 Coríntios', 'Gálatas', 'Efésios', 'Filipenses', 'Colossenses', '1 Tessalonicenses', '2 Tessalonicenses', '1 Timóteo', '2 Timóteo', 'Tito', 'Filemom'] },
  { testament: 'novo', title: 'Cartas gerais', books: ['Hebreus', 'Tiago', '1 Pedro', '2 Pedro', '1 João', '2 João', '3 João', 'Judas'] },
  { testament: 'novo', title: 'Profecia', books: ['Apocalipse'] },
];

interface Props {
  level: Level;
  onLevel: (level: Level) => void;
  /** Number of questions per level, for the level cards. */
  totals: Record<Level, number>;
  books: { name: string; count: number }[];
  results: Record<string, Result>;
  slot: (name: string) => string;
  onPick: (book: string | null) => void;
  /** Level-specific notice (sources and licences). */
  children?: ReactNode;
}

export function Picker({ level, onLevel, totals, books, results, slot, onPick, children }: Props) {
  const shown = new Map(books.map((b) => [b.name, b.count]));
  const done = books.filter((b) => (results[slot(b.name)]?.best ?? -1) >= (results[slot(b.name)]?.total ?? Infinity)).length;
  const played = books.filter((b) => results[slot(b.name)]);
  const average = played.length ? Math.round((played.reduce((n, b) => n + results[slot(b.name)].best / results[slot(b.name)].total, 0) / played.length) * 100) : null;
  const mixed = results[slot('Todos os livros')];
  const [testament, setTestament] = useState<'antigo' | 'novo'>('novo');
  const inTestament = (name: string) => GROUPS.some((g) => g.testament === testament && g.books.includes(name));
  const countOf = (t: 'antigo' | 'novo') => GROUPS.filter((g) => g.testament === t).flatMap((g) => g.books).reduce((n, name) => n + (shown.get(name) ?? 0), 0);

  return (
    <div className="grid gap-8">
      <section aria-labelledby="quiz-levels" className="grid gap-3">
        <h2 id="quiz-levels" className="font-serif text-lg font-semibold">
          1. Escolha o nível
        </h2>
        <div role="group" aria-labelledby="quiz-levels" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(Object.keys(LEVEL_INFO) as Level[]).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={level === value}
              onClick={() => onLevel(value)}
              className={cn(
                'grid cursor-pointer content-start gap-1 rounded-xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-primary',
                level === value ? 'border-primary bg-primary-soft' : 'border-border bg-surface hover:bg-surface-2',
              )}
            >
              <span className="font-serif text-lg font-semibold">{LEVEL_INFO[value].label}</span>
              <span className="text-sm text-muted">{formatNumber(totals[value])} perguntas</span>
            </button>
          ))}
        </div>
        <p className="text-muted">{LEVEL_INFO[level].blurb}</p>
        {children}
      </section>

      <section aria-labelledby="quiz-start" className="grid gap-3">
        <h2 id="quiz-start" className="font-serif text-lg font-semibold">
          2. Comece
        </h2>
        <Section className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <p className="font-serif text-lg font-semibold">Dez perguntas ao acaso</p>
            <p className="text-sm text-muted">De todos os livros{mixed ? ` · melhor resultado: ${mixed.best} de ${mixed.total}` : ''}</p>
          </div>
          <Button variant="primary" onClick={() => onPick(null)}>
            <Shuffle aria-hidden /> Começar
          </Button>
        </Section>
        <p className="text-sm text-muted" aria-live="polite">
          {played.length
            ? `Fez ${played.length} de ${books.length} livros neste nível · ${done} com tudo certo · média dos melhores resultados: ${average}%`
            : 'Ainda não fez nenhum livro neste nível. Escolha um abaixo, ou use as dez perguntas ao acaso.'}
        </p>
      </section>

      <div role="group" aria-label="Testamento" className="flex flex-wrap gap-2">
        {(['antigo', 'novo'] as const).map((t) => (
          <Button key={t} variant={testament === t ? 'primary' : 'secondary'} aria-pressed={testament === t} onClick={() => setTestament(t)}>
            {t === 'antigo' ? 'Antigo Testamento' : 'Novo Testamento'} · {formatNumber(countOf(t))}
          </Button>
        ))}
      </div>
      {!books.some((b) => inTestament(b.name)) && (
        <p className="text-muted">Este nível ainda não tem perguntas do {testament === 'antigo' ? 'Antigo' : 'Novo'} Testamento. Escolha outro nível ou o outro testamento.</p>
      )}

      {GROUPS.filter((g) => g.testament === testament).map((group) => {
        const list = group.books.filter((name) => shown.has(name));
        if (!list.length) return null;
        return (
          <section key={group.title} aria-labelledby={`g-${group.title}`} className="grid gap-3">
            <h2 id={`g-${group.title}`} className="font-serif text-lg font-semibold">
              {group.title}
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((name) => {
                const r = results[slot(name)];
                const perfect = r && r.best >= r.total;
                return (
                  <li key={name}>
                    <button
                      type="button"
                      onClick={() => onPick(name)}
                      className="grid h-full min-h-28 w-full cursor-pointer content-between gap-3 rounded-xl border border-border bg-surface p-4 text-left transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      <span className="flex items-start justify-between gap-2">
                        <span className="font-serif text-lg font-semibold">{name}</span>
                        {perfect && <Check className="size-5 shrink-0 text-success" aria-label="Tudo certo" />}
                      </span>
                      <span className="grid gap-1.5">
                        <Progress value={r ? (r.best / r.total) * 100 : 0} decorative size="sm" tone={perfect ? 'success' : 'primary'} />
                        <span className="text-sm text-muted">
                          {formatNumber(shown.get(name) ?? 0)} perguntas · {r ? `melhor: ${r.best} de ${r.total}` : 'por fazer'}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
