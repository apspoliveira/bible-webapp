/** data/study-books/magazine-index.json, built by scripts/build_magazine_index.py. */
export type Article = [issue: number, line: number, title: string, author: string, year: number, themes: number[]];
export interface MagazineIndex {
  themes: string[];
  magazines: { name: string; issues: number; articles: number; from: number; to: number }[];
  issues: [id: string, title: string, magazine: number, year: number][];
  articles: Article[];
}

const plain = (text: string) => text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Title and author of each article without accents or capitals, to search in. */
export function searchable(index: MagazineIndex): string[] {
  return index.articles.map((a) => plain(`${a[2]} ${a[3]}`));
}

/** Every word typed must be in the title or author; magazine -1 and year 0 mean any. */
export function matches(index: MagazineIndex, article: Article, text: string, { query, magazine, year }: { query: string; magazine: number; year: number }): boolean {
  if (magazine >= 0 && index.issues[article[0]][2] !== magazine) return false;
  if (year && article[4] !== year) return false;
  return plain(query).split(/\s+/).every((word) => text.includes(word));
}
