import { TestBed } from '@angular/core/testing';
import { Home } from './home';
import { rootUrl } from './shared-data';

describe('Página inicial', () => {
  afterEach(() => {
    delete document.documentElement.dataset['theme'];
    document.documentElement.style.removeProperty('color-scheme');
  });

  it('keeps every tool destination and its migration label', async () => {
    await TestBed.configureTestingModule({ imports: [Home] }).compileComponents();
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    const cards = Array.from(fixture.nativeElement.querySelectorAll('.links a')) as HTMLAnchorElement[];
    const expected = [
      ['Prática de memorização', new URL('index.html', rootUrl).href, 'Versão atual'],
      ['Maratona TSK', '?view=maratona', 'Pré-visualização Angular'],
      ['Explorar referências', new URL('crossrefs.html', rootUrl).href, 'Versão atual'],
      ['Cadeia Thompson', new URL('tcr-chain.html', rootUrl).href, 'Versão atual'],
      ['Comentário adventista', '?view=comentario', 'Versão atual'],
      ['Andrews Bible Commentary', '?view=comentario-angular&source=andrews', 'Pré-visualização Angular'],
      ['Versículos mais comentados', '?view=comentarios', 'Pré-visualização Angular'],
      ['Livros de estudo', '?collection=study', 'Leitura Angular parcial'],
      ['Escola Sabatina', '?collection=sabbath', 'Leitura Angular parcial'],
      ['Espírito de Profecia', 'index.html', 'Pré-visualização Angular'],
      ['Revistas', '?collection=magazine', 'Leitura Angular parcial'],
      ['Dissertações', '?collection=dissertation', 'Leitura Angular parcial'],
      ['YouTube', '?collection=youtube', 'Leitura Angular parcial'],
      ['Poesia', '?collection=poetry', 'Leitura Angular parcial'],
      ['Letras de músicas', '?collection=music', 'Leitura Angular parcial'],
      ['Gemini Notebook', new URL('gemini-notebook.html', rootUrl).href, 'Versão atual'],
      ['Marcar palavras', new URL('mark-bible.html', rootUrl).href, 'Versão atual'],
      ['Ranking de palavras destacadas', '?view=palavras', 'Pré-visualização Angular'],
    ];
    expect(cards.map(card => [
      card.querySelector('.card-title')?.textContent?.replace('→', '').trim(),
      card.getAttribute('href'),
      card.querySelector('small')?.textContent?.trim(),
    ])).toEqual(expected);
    expect(fixture.nativeElement.querySelector('.migration-note').textContent).toContain('não significa paridade completa');
    fixture.destroy();
  });

  it('provides skip and category links to named sections', async () => {
    await TestBed.configureTestingModule({ imports: [Home] }).compileComponents();
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('.skip-link')?.getAttribute('href')).toBe('?view=inicio#ferramentas');
    expect(root.querySelector('#ferramentas')?.getAttribute('tabindex')).toBe('-1');
    const links = Array.from(root.querySelectorAll('.category-nav a'));
    expect(links.map(link => link.textContent?.trim())).toEqual(['Memorizar', 'Referências', 'Comentários', 'Biblioteca', 'Palavras']);
    for (const link of links) {
      const target = root.querySelector(new URL(link.getAttribute('href')!, document.baseURI).hash);
      expect(target?.tagName).toBe('H2');
      expect(target?.textContent?.trim()).toBe(link.textContent?.trim());
      expect(target?.closest('section')?.getAttribute('aria-labelledby')).toBe(target?.id);
    }
    fixture.destroy();
  });
});
