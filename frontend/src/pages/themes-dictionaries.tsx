import { ThemeBrowserPage } from '@/pages/theme-browser';
import { EASTON, EASTON_PT, ISBE, SMITH } from '@/lib/theme-sources';

export function ThemesDictionariesPage() {
  return (
    <ThemeBrowserPage
      title="Temas dos dicionários"
      description="Cada entrada de um dicionário bíblico é um tema: escolha entradas e veja os versículos que o texto cita."
      sources={[EASTON_PT, EASTON, SMITH, ISBE]}
    />
  );
}
