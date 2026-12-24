import { Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSimpleMode } from '@/lib/simple-mode';

/** «Modo simples» ⇄ «Modo completo»: the full app is one click away, and so is the way back. */
export function SimpleModeSwitch({ collapsed }: { collapsed?: boolean }) {
  const [simple, setSimple] = useSimpleMode();
  const label = simple ? 'Mostrar todas as ferramentas' : 'Voltar ao modo simples';
  return (
    <Button variant="ghost" size={collapsed ? 'icon' : 'sm'} onClick={() => setSimple(!simple)} aria-pressed={!simple} aria-label={label} title={label} className={collapsed ? undefined : 'w-full justify-start'}>
      {simple ? <Eye /> : <EyeOff />}
      {!collapsed && label}
    </Button>
  );
}
