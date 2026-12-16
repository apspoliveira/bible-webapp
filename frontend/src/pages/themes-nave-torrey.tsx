import { ThemeBrowserPage } from '@/pages/theme-browser';
import { NAVE, TORREY } from '@/lib/theme-sources';

export function ThemesNaveTorreyPage() {
  return (
    <ThemeBrowserPage
      title="Temas Nave e Torrey"
      description="Escolha temas e subtemas de dois dos grandes índices temáticos da Bíblia e veja os versículos de cada um."
      sources={[NAVE, TORREY]}
    />
  );
}
