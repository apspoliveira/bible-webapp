import { Component } from '@angular/core';
import { rootUrl } from './shared-data';
import { ThemeToggle } from './theme-toggle';

interface ToolLink {
  title: string;
  description: string;
  href: string;
  migrated: boolean;
  partial?: boolean;
}

@Component({
  selector: 'app-home',
  imports: [ThemeToggle],
  templateUrl: './home.html',
  styleUrls: ['./commentary-ranking.css', './home.css'],
})
export class Home {
  private readonly isNative = Boolean(window.Capacitor?.isNativePlatform?.());
  private readonly legacy = (path: string): string => new URL(path, rootUrl).href;
  protected readonly groups: { title: string; links: ToolLink[] }[] = [
    { title: 'Memorizar', links: [
      { title: 'Prática de memorização', description: 'Versículos, ficheiros e prática livre', href: this.legacy('index.html'), migrated: false },
      { title: 'Maratona TSK', description: 'Catálogo e cartões de referências cruzadas', href: '?view=maratona', migrated: true },
    ] },
    { title: 'Referências', links: [
      { title: 'Explorar referências', description: 'Rede de referências cruzadas', href: this.legacy('crossrefs.html'), migrated: false },
      { title: 'Cadeia Thompson', description: 'Seguir tópicos em profundidade', href: this.legacy('tcr-chain.html'), migrated: false },
    ] },
    { title: 'Comentários', links: [
      { title: 'Comentário adventista', description: 'Comentário bíblico por versículo', href: '?view=comentario', migrated: false },
      { title: 'Andrews Bible Commentary', description: 'Comentário bíblico Andrews por versículo', href: '?view=comentario-angular&source=andrews', migrated: true },
      { title: 'Versículos mais comentados', description: 'Ranking por volume de comentário', href: '?view=comentarios', migrated: true },
    ] },
    { title: 'Biblioteca', links: [
      { title: 'Livros de estudo', description: 'Livros e guias de estudo', href: '?collection=study', migrated: false, partial: true },
      { title: 'Escola Sabatina', description: 'Lições e guias de estudo (1996–2026)', href: '?collection=sabbath', migrated: false, partial: true },
      { title: 'Espírito de Profecia', description: 'Leitura das obras de Ellen G. White', href: 'index.html', migrated: true },
      { title: 'Revistas', description: 'Revistas e periódicos', href: '?collection=magazine', migrated: false, partial: true },
      { title: 'Dissertações', description: 'Teses e trabalhos académicos', href: '?collection=dissertation', migrated: false, partial: true },
      { title: 'YouTube', description: 'Vídeos e transcrições', href: '?collection=youtube', migrated: false, partial: true },
      { title: 'Poesia', description: 'Poemas e hinos', href: '?collection=poetry', migrated: false, partial: true },
      { title: 'Letras de músicas', description: 'Letras e referências', href: '?collection=music', migrated: false, partial: true },
      ...(this.isNative ? [] : [{ title: 'Gemini Notebook', description: 'Cadernos com fontes públicas', href: this.legacy('gemini-notebook.html'), migrated: false }]),
    ] },
    { title: 'Palavras', links: [
      { title: 'Marcar palavras', description: 'Marcações por cor na Bíblia', href: this.legacy('mark-bible.html'), migrated: false },
      { title: 'Ranking de palavras destacadas', description: 'Versículos ordenados pelas palavras coloridas', href: '?view=palavras', migrated: true },
    ] },
  ];

  constructor() {
    document.title = 'Estudo bíblico · Pré-visualização Angular';
  }
}
