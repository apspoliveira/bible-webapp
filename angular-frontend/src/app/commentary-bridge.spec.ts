import { commentaryUrl } from './commentary-bridge';

describe('Ligação ao comentário existente', () => {
  it('passes the selected verse without forwarding unrelated parameters', () => {
    const url = new URL(commentaryUrl('?view=comentario&book=daniel&chapter=7&verse=25&redirect=https%3A%2F%2Fexample.com'));
    expect(url.pathname.endsWith('/commentary.html')).toBe(true);
    expect([...url.searchParams.entries()]).toEqual([['book', 'daniel'], ['chapter', '7'], ['verse', '25']]);
  });
});
