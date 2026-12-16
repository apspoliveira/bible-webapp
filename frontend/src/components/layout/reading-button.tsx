import { ALargeSmall, X } from 'lucide-react';
import { Dialog as D } from 'radix-ui';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/field';
import { useReading } from '@/lib/reading';

export function ReadingButton({ collapsed }: { collapsed?: boolean }) {
  const [prefs, set] = useReading();
  return (
    <D.Root>
      <D.Trigger asChild>
        <Button variant="ghost" size={collapsed ? 'icon' : 'sm'} aria-label="Texto de leitura" title="Texto de leitura" className={collapsed ? undefined : 'w-full justify-start'}>
          <ALargeSmall />
          {!collapsed && 'Texto de leitura'}
        </Button>
      </D.Trigger>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-[#0b1020]/30" />
        <D.Content className="fixed left-1/2 top-[15vh] z-50 grid w-[min(92vw,26rem)] -translate-x-1/2 gap-4 rounded-2xl border border-border bg-surface p-5 shadow-2xl">
          <div className="flex items-center justify-between gap-3">
            <D.Title className="font-serif text-lg font-semibold">Texto de leitura</D.Title>
            <D.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Fechar">
                <X />
              </Button>
            </D.Close>
          </div>
          <D.Description className="text-sm text-muted">Vale na Bíblia, na Biblioteca, na lição, no comentário e na prática.</D.Description>
          <div className="grid gap-3 text-sm">
            <span className="font-medium">Tamanho da letra</span>
            <Segmented label="Tamanho da letra" value={prefs.size} onChange={(size) => set({ size })} options={[{ value: 'small', label: 'A−' }, { value: 'normal', label: 'A' }, { value: 'large', label: 'A+' }, { value: 'huge', label: 'A++' }]} />
            <span className="font-medium">Entrelinha</span>
            <Segmented label="Entrelinha" value={prefs.leading} onChange={(leading) => set({ leading })} options={[{ value: 'tight', label: 'Junta' }, { value: 'normal', label: 'Normal' }, { value: 'loose', label: 'Folgada' }]} />
            <span className="font-medium">Largura do texto</span>
            <Segmented label="Largura do texto" value={prefs.width} onChange={(width) => set({ width })} options={[{ value: 'narrow', label: 'Estreita' }, { value: 'normal', label: 'Normal' }, { value: 'wide', label: 'Larga' }]} />
          </div>
          <p className="reading-text rounded-xl bg-surface-2 p-3 font-serif">Lâmpada para os meus pés é tua palavra, e luz para o meu caminho.</p>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
