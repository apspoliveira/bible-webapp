import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import type { Weights } from '@/lib/crossrefs';
import { DEFAULT_WEIGHTS } from './shared';

export function WeightsPanel({ weights, setWeights }: { weights: Weights; setWeights: (w: Weights) => void }) {
  const wInput = (k: keyof Weights, label: string) => (
    <Field label={label} htmlFor={`w-${k}`}>
      <Input id={`w-${k}`} type="number" min={0} max={50} step={0.5} value={weights[k]} onChange={(e) => setWeights({ ...weights, [k]: Number(e.target.value) })} />
    </Field>
  );
  return (
  <details className="rounded-xl border border-border bg-surface p-3">
    <summary className="cursor-pointer text-sm font-medium">Pesos das valorizações</summary>
    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-6">
      {wInput('coloredWord', 'Palavras coloridas')}
      {wInput('divineTerm', 'Termos divinos')}
      {wInput('synonym', 'Sinónimos')}
      {wInput('strong', "Códigos Strong's")}
      {wInput('incoming', 'Ligações na rede')}
      <div className="flex items-end">
        <Button type="button" size="sm" className="w-full" onClick={() => setWeights(DEFAULT_WEIGHTS)}>
          Repor padrões
        </Button>
      </div>
    </div>
    <p className="mt-2 text-sm text-muted">Define o peso de cada critério na ordenação. Um peso 0 desliga o critério (com Strong's a 0 os léxicos nem são carregados).</p>
  </details>
  );
}
