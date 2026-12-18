import { Clipboard, PencilLine } from 'lucide-react';
import { useState } from 'react';
import { PracticeButton } from '@/components/study/practice';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/field';
import { Loading } from '@/components/page';
import { type Passage } from '@/lib/passage';
import { linesOf } from '@/lib/free-practice';
import { type ListId, ORDER, Card } from './deep-study-shared';

export function PracticeSection({ lists, ready }: { lists: Partial<Record<ListId, { label: string; passages: Passage[]; checked: boolean }>>; ready: boolean }) {
  const [off, setOff] = useState<Set<string>>(new Set());
  const [onExtra, setOnExtra] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);
  const isOn = (id: ListId) => (lists[id]!.checked ? !off.has(id) : onExtra.has(id));
  const toggle = (id: ListId) => {
    const set = new Set(lists[id]!.checked ? off : onExtra);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    (lists[id]!.checked ? setOff : setOnExtra)(set);
  };
  const selected = ORDER.flatMap((id) => (lists[id] && isOn(id) ? lists[id]!.passages : []));
  const lines = linesOf(selected);
  return (
    <Card
      title="Prática livre — versículos um por linha"
      icon={<PencilLine className="size-5" />}
      subtitle="Os versículos deste estudo, um por linha, para escrever de memória na prática livre da app: cada referência fica numa linha e o versículo escreve-se à frente, com as sugestões de palavras. Escolha que textos incluir."
    >
      <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1">
        {ORDER.filter((id) => lists[id]).map((id) => (
          <label key={id} className="inline-flex min-h-8 items-center gap-2 text-sm">
            <Checkbox checked={isOn(id)} onChange={() => toggle(id)} /> {lists[id]!.label} ({linesOf(lists[id]!.passages).length})
          </label>
        ))}
      </div>
      {!ready && <Loading>A juntar os textos encontrados para cada parágrafo…</Loading>}
      <p className="mb-1 text-sm font-semibold">{lines.length} {lines.length === 1 ? 'versículo' : 'versículos'}</p>
      <textarea readOnly rows={10} value={lines.join('\n')} aria-label="Versículos para a prática livre, um por linha" className="w-full rounded-lg border border-[var(--control-border)] bg-surface p-2 font-mono text-sm" />
      <div className="mt-2 flex flex-wrap items-start gap-2">
        <PracticeButton passages={selected} label="Praticar estes versículos" />
        <Button
          size="sm"
          variant="soft"
          disabled={!lines.length}
          onClick={() => navigator.clipboard?.writeText(lines.join('\n')).then(() => (setCopied(true), setTimeout(() => setCopied(false), 1500)))}
        >
          <Clipboard aria-hidden /> {copied ? 'Copiada' : 'Copiar lista'}
        </Button>
      </div>
    </Card>
  );
}

// ---------- the whole lesson text read against the Bible ----------

