import { Palette, X } from 'lucide-react';
import { Dialog as D } from 'radix-ui';
import { Button } from '@/components/ui/button';
import { Checkbox, Segmented } from '@/components/ui/field';
import { LOOKS, useTheme, type Look } from '@/lib/theme';
import { useReading } from '@/lib/reading';
import { useBibleStyle } from './appearance';

/** Everything that changes how the app looks, in one place: look, light/dark, «Estilo Bíblia» and the reading text. */
export function AppearanceButton({ collapsed }: { collapsed?: boolean }) {
  const [prefs, set] = useReading();
  const { theme, toggle, look, setLook } = useTheme();
  const [bible, setBible] = useBibleStyle();
  return (
    <D.Root>
      <D.Trigger asChild>
        <Button variant="ghost" size={collapsed ? 'icon' : 'sm'} aria-label="Aparência" title="Aparência" className={collapsed ? undefined : 'w-full justify-start'}>
          <Palette />
          {!collapsed && 'Aparência'}
        </Button>
      </D.Trigger>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-[#0b1020]/30" />
        <D.Content className="fixed left-1/2 top-[8vh] z-50 grid max-h-[84vh] w-[min(92vw,28rem)] -translate-x-1/2 gap-4 overflow-y-auto rounded-2xl border border-border bg-surface p-5 shadow-2xl">
          <div className="flex items-center justify-between gap-3">
            <D.Title className="font-serif text-lg font-semibold">Aparência</D.Title>
            <D.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Fechar">
                <X />
              </Button>
            </D.Close>
          </div>
          <D.Description className="text-sm text-muted">Vale em todas as páginas e fica guardado neste navegador.</D.Description>

          <fieldset className="grid gap-2 text-sm">
            <legend className="mb-1 font-medium">Aspeto</legend>
            <Segmented
              label="Aspeto"
              value={look}
              onChange={(value) => setLook(value as Look)}
              options={LOOKS.filter((l) => ['classico', 'pergaminho', 'ministerio'].includes(l.id)).map((l) => ({ value: l.id, label: l.label }))}
            />
            <select
              aria-label="Outros aspetos"
              value={look}
              onChange={(e) => setLook(e.target.value as Look)}
              className="min-h-10 w-full min-w-0 rounded-lg border border-border bg-surface px-2 text-sm text-foreground"
            >
              {LOOKS.map((l) => (
                <option key={l.id} value={l.id}>{l.label} — {l.hint}</option>
              ))}
            </select>
            <span className="font-medium">Modo</span>
            <Segmented
              label="Modo"
              value={theme}
              onChange={(value) => value !== theme && toggle()}
              options={[{ value: 'light', label: 'Claro' }, { value: 'dark', label: 'Escuro' }]}
            />
            <label className="mt-1 flex min-h-10 items-center gap-2">
              <Checkbox checked={bible} onChange={(e) => setBible(e.target.checked)} />
              <span>
                Estilo Bíblia <span className="text-muted">— fita, filete dourado e capitular</span>
              </span>
            </label>
          </fieldset>

          <fieldset className="grid gap-2 text-sm">
            <legend className="mb-1 font-medium">Texto de leitura</legend>
            <Segmented label="Tamanho da letra" value={prefs.size} onChange={(size) => set({ size })} options={[{ value: 'small', label: 'A−' }, { value: 'normal', label: 'A' }, { value: 'large', label: 'A+' }, { value: 'huge', label: 'A++' }]} />
            <span className="font-medium">Entrelinha</span>
            <Segmented label="Entrelinha" value={prefs.leading} onChange={(leading) => set({ leading })} options={[{ value: 'tight', label: 'Junta' }, { value: 'normal', label: 'Normal' }, { value: 'loose', label: 'Folgada' }]} />
            <span className="font-medium">Largura do texto</span>
            <Segmented label="Largura do texto" value={prefs.width} onChange={(width) => set({ width })} options={[{ value: 'narrow', label: 'Estreita' }, { value: 'normal', label: 'Normal' }, { value: 'wide', label: 'Larga' }]} />
            <p className="reading-text mt-1 rounded-xl bg-surface-2 p-3 font-serif">Lâmpada para os meus pés é tua palavra, e luz para o meu caminho.</p>
          </fieldset>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
