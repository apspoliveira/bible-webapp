import { Layers, ListChecks, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export function ModeSwitch({ mode, onChange }: { mode: 'catalog' | 'cards'; onChange: (m: 'catalog' | 'cards') => void }) {
  const options = [
    { id: 'catalog' as const, label: 'Catálogo', icon: ListChecks },
    { id: 'cards' as const, label: 'Cartões', icon: Layers },
  ];
  return (
    <div role="group" aria-label="Modo de estudo" className="inline-flex rounded-xl bg-surface-2 p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={mode === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            'flex h-11 items-center gap-2 rounded-lg px-3.5 text-sm font-medium transition-colors sm:h-8',
            mode === o.id ? 'bg-surface text-foreground shadow-sm' : 'text-muted hover:text-foreground',
          )}
        >
          <o.icon className="size-4" aria-hidden />
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ResetDialog({ disabled, onConfirm }: { disabled: boolean; onConfirm: () => void }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" variant="danger" disabled={disabled}>
          <RotateCcw /> Apagar progresso
        </Button>
      </DialogTrigger>
      <DialogContent
        title="Apagar todo o progresso?"
        description="As passagens marcadas como memorizadas neste navegador voltam a ficar por memorizar. Não é possível desfazer."
      >
        <div className="mt-6 flex justify-end gap-2">
          <DialogClose asChild>
            <Button>Manter progresso</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button
              variant="primary"
              className="bg-danger hover:brightness-90 dark:text-background"
              onClick={() => {
                onConfirm();
                toast.success('Progresso apagado.');
              }}
            >
              Apagar progresso
            </Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
