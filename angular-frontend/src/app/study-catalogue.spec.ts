import { legacyCollectionForId, loadCatalogue } from './study-catalogue';

describe('Catálogos da biblioteca', () => {
  afterEach(() => vi.restoreAllMocks());

  it('combines poetry hymnals and the music catalogue without including other poetry', async () => {
    vi.spyOn(window, 'fetch').mockImplementation(async (url) => {
      if (String(url).endsWith('/poetry')) return new Response(JSON.stringify([
        { id: 'poetry-practicapoetica-sda-church-hymnal', title: 'Hinário', language: 'eng' },
        { id: 'poetry-another-book', title: 'Poesia', language: 'eng' },
      ]));
      return new Response(JSON.stringify({ version: 1, books: [
        { id: 'music-hymn', title: 'Música', language: 'eng' },
      ] }));
    });
    const books = await loadCatalogue('music', []);
    expect(books.map((item) => item.title)).toEqual(['Hinário', 'Música']);
    expect(legacyCollectionForId(books[0].id)).toBe('music');
  });

  it('rejects malformed or unavailable catalogues rather than returning an empty list', async () => {
    const fetchMock = vi.spyOn(window, 'fetch').mockResolvedValue(new Response('', { status: 503 }));
    await expect(loadCatalogue('youtube', [])).rejects.toThrow('HTTP 503');
    fetchMock.mockResolvedValue(new Response(JSON.stringify([
      { id: 'youtube-test', title: 'Vídeo', language: 'por' },
    ])));
    await expect(loadCatalogue('youtube', [])).rejects.toThrow('inválido');
  });
});
