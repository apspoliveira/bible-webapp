import { describe, expect, it } from 'vitest';
import { ALL_ITEMS, COLLECTION_SLUGS, LEGACY_TO_ROUTE, NATIVE_ROUTES, groupOf, isCatalogueQuery, relatedFor, routeForLegacyHref, trailFor } from './routes';

describe('routeForLegacyHref', () => {
  it('maps a legacy page to its route, keeping query and hash', () => {
    expect(routeForLegacyHref('crossrefs.html?book=42&chapter=3#x')).toBe('/estudar/referencias?book=42&chapter=3#x');
    expect(routeForLegacyHref('/mark-bible.html')).toBe('/estudar/marcar');
  });

  it('sends a passage page to /estudar/passagem', () => {
    expect(routeForLegacyHref('biblia.html?book=42&chapter=3&verse=16&pagina=1')).toBe('/estudar/passagem?book=42&chapter=3&verse=16&pagina=1');
  });

  it('sends a library link with a book to the reader, and a bare one to the catalogue', () => {
    expect(routeForLegacyHref('study-library.html?book=abc')).toBe('/biblioteca/ler?book=abc');
    expect(routeForLegacyHref('study-library.html')).toBe('/biblioteca?collection=');
    expect(routeForLegacyHref('study-library.html?collection=prophecy')).toBe('/biblioteca?collection=prophecy');
  });

  it('ignores other origins and unknown files', () => {
    expect(routeForLegacyHref('https://example.com/crossrefs.html')).toBeNull();
    expect(routeForLegacyHref('nao-existe.html')).toBeNull();
  });
});

describe('route tables', () => {
  it('isCatalogueQuery accepts only collection and channel', () => {
    expect(isCatalogueQuery(new URLSearchParams('collection=a&channel=b'))).toBe(true);
    expect(isCatalogueQuery(new URLSearchParams('book=a'))).toBe(false);
  });

  it('every native route is the target of a legacy page or a menu item', () => {
    const targets = new Set([...Object.values(LEGACY_TO_ROUTE), ...ALL_ITEMS.map((i) => i.to.split('?')[0])]);
    const hidden = new Set(['/componentes-nyx']); // a development gallery, not in the menu
    for (const route of NATIVE_ROUTES) expect(hidden.has(route) || targets.has(route), route).toBe(true);
  });

  it('menu items have a title, a description and a unique address', () => {
    const seen = new Set<string>();
    for (const item of ALL_ITEMS) {
      expect(item.title.length).toBeGreaterThan(0);
      expect(item.description.length).toBeGreaterThan(0);
      expect(seen.has(item.to), item.to).toBe(false);
      seen.add(item.to);
    }
  });

  it('collection slugs point at distinct collections', () => {
    const ids = Object.values(COLLECTION_SLUGS);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('navigation helpers', () => {
  it('trailFor builds Início › area › page', () => {
    const trail = trailFor('/estudar/referencias', '', 'Explorar referências');
    expect(trail.map((c) => c.label)).toEqual(['Início', 'Ler e estudar', 'Explorar referências']);
    expect(trail[0].to).toBe('/');
    expect(trail[2].to).toBeUndefined();
  });

  it('trailFor puts the parent page between the area and a ranking', () => {
    const labels = trailFor('/estudar/comentario/mais-comentados', '', 'Versículos mais comentados').map((c) => c.label);
    expect(labels).toEqual(['Início', 'Ler e estudar', 'Comentário bíblico', 'Versículos mais comentados']);
  });

  it('groupOf finds the area of a page, and relatedFor never lists the page itself', () => {
    expect(groupOf('/praticar/maratona-tsk', '')?.label).toBe('Praticar');
    expect(groupOf('/teologia/quiz', '')?.label).toBe('Teologia');
    for (const item of ALL_ITEMS) expect(relatedFor(item.to).some((r) => r.to === item.to)).toBe(false);
  });
});
