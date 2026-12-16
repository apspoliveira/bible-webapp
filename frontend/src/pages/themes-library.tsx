import { ThemeBrowserPage } from '@/pages/theme-browser';
import { LIBRARY_OPTIONS } from '@/lib/theme-sources';

export function ThemesLibraryPage() {
  return (
    <ThemeBrowserPage
      title="Temas da biblioteca"
      description="Temas-chave extraídos do texto de cada parte da biblioteca. Escolha temas e veja os versículos citados junto às passagens que falam deles."
      sources={LIBRARY_OPTIONS}
    />
  );
}
