import { shuffled, words } from '@/lib/memorize';

/** Same word for the purpose of typing: no case, accents or punctuation («Deus,» = «deus»). */
export const norm = (word: string) =>
  word
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '');

export const verseWords = (text: string) => words(text.replace(/\{[^}]*\}/g, ' ')).filter((w) => norm(w));

/** The words that carry the verse, for the rounds of emphasis: the longest ones (max `count`), in the order they appear. */
export function keyWords(list: string[], count = 4): number[] {
  const seen = new Set<string>();
  return list
    .map((w, i) => ({ i, n: norm(w) }))
    .filter(({ n }) => n.length >= 4 && !seen.has(n) && !!seen.add(n))
    .sort((a, b) => b.n.length - a.n.length || a.i - b.i)
    .slice(0, count)
    .map(({ i }) => i)
    .sort((a, b) => a - b);
}

/** The letters the next word shows after `hints` helps (0 → nothing). */
export const hintOf = (word: string, hints: number) => {
  const letters = [...word.replace(/^[^\p{L}\p{N}]+/u, '')];
  return letters.slice(0, Math.min(hints, letters.length)).join('');
};

export interface Meditation {
  at: string;
  rounds?: Round[];
  // meditations saved by the first version of this page also carry written notes
  paraphrase?: string;
  question?: string;
  answer?: string;
  prayer?: string;
  emphasis?: { word: string; note: string }[];
}

export const MEDITATION_KEY = 'verseMeditations.v1';
type Store = Record<string, Meditation[]>;

export function readMeditations(): Store {
  try {
    return JSON.parse(localStorage.getItem(MEDITATION_KEY) || '{}') || {};
  } catch {
    return {};
  }
}

export function saveMeditation(ref: string, entry: Meditation) {
  const all = readMeditations();
  all[ref] = [entry, ...(all[ref] ?? [])].slice(0, 20);
  try {
    localStorage.setItem(MEDITATION_KEY, JSON.stringify(all));
  } catch {
    /* private mode: the meditation is not kept */
  }
}

/** Indexes of the words to hide in a round: `percent` of them, chosen by a fixed shuffle (the same words stay hidden in a round). */
export function hiddenSet(count: number, seed: number, percent: number): Set<number> {
  return new Set(shuffled(Array.from({ length: count }, (_, i) => i), seed).slice(0, Math.round((count * percent) / 100)));
}

/** What a finished round of the meditation records. */
export interface Round {
  label: string;
  errors: number;
  hints: number;
}

/** The exercises of the meditation, one tab each. Every one ends with the verse typed on the keyboard. */
export type Kind = 'copiar' | 'enfase' | 'lacunas' | 'alternadas' | 'metades' | 'frases' | 'chave' | 'tabpalavras' | 'tabletras' | 'iniciais' | 'soiniciais' | 'inverso' | 'memoria' | 'parecidos' | 'resumo';

export const KINDS: { id: Kind; label: string; why: string }[] = [
  { id: 'copiar', label: 'Copiar', why: 'Escreva o versículo palavra a palavra, com o texto à vista: escrever obriga a ir devagar e a ver cada palavra.' },
  { id: 'enfase', label: 'Ênfase', why: 'Escreva o versículo com uma palavra em destaque. Escolha qual, e pense no que muda no sentido se for ela a pesar.' },
  { id: 'lacunas', label: 'Lacunas', why: 'Algumas palavras estão escondidas (pontos). Escreva todas, as visíveis e as escondidas. «Repetir» esconde outras.' },
  { id: 'alternadas', label: 'Alternadas', why: 'Uma palavra sim, outra não fica escondida. Escreva o versículo todo.' },
  { id: 'metades', label: 'Metades', why: 'Só vê uma parte do versículo: o princípio, o fim ou as pontas. A outra tem de vir da memória.' },
  { id: 'frases', label: 'Frases', why: 'Só vê a primeira palavra de cada frase (até à vírgula, ponto ou dois pontos). O resto tem de vir de si.' },
  { id: 'chave', label: 'Palavras-chave', why: 'As palavras longas (as que carregam o sentido) ficam escondidas; as curtas servem de apoio.' },
  { id: 'tabpalavras', label: 'Tab por palavras', why: 'Escreva, ou carregue em Tab para completar de uma vez as palavras seguintes. Mude quantas palavras por Tab.' },
  { id: 'tabletras', label: 'Tab por letras', why: 'Escreva, ou carregue em Tab para completar as letras seguintes da palavra. Mude quantas letras por Tab.' },
  { id: 'iniciais', label: 'Primeiras letras', why: 'Só vê a primeira letra de cada palavra; escreva as palavras inteiras.' },
  { id: 'soiniciais', label: 'Só iniciais', why: 'Escreva apenas a primeira letra de cada palavra, de memória: é o jeito mais rápido de percorrer o versículo inteiro.' },
  { id: 'inverso', label: 'Ao contrário', why: 'Escreva as palavras da última para a primeira. Obriga a ver cada palavra por si, fora do ritmo habitual.' },
  { id: 'memoria', label: 'De memória', why: 'Sem nada à vista. «Dica» mostra uma letra de cada vez.' },
  { id: 'parecidos', label: 'Parecidos', why: 'Versículos com palavras Strong e sinónimos em comum com este. Complete-os com Tab (várias palavras de cada vez) e escrevendo, com as primeiras letras à vista.' },
  { id: 'resumo', label: 'Resumo', why: 'O que fez em cada separador. Guarde a meditação: conta como uma revisão na lista de memorização.' },
];

export interface Param {
  name: string;
  min: number;
  max: number;
  step: number;
  def: number;
  show: (v: number) => string;
}

/** The number that changes an exercise (words per Tab, share of hidden words…), if it has one. */
export function paramOf(id: Kind, list: string[]): Param | undefined {
  const longest = Math.max(...list.map((w) => norm(w).length), 1);
  switch (id) {
    case 'enfase':
      return { name: 'Palavra em destaque', min: 0, max: list.length - 1, step: 1, def: keyWords(list, 1)[0] ?? 0, show: (v) => `«${list[v] ?? ''}»` };
    case 'lacunas':
      return { name: 'Palavras escondidas', min: 10, max: 90, step: 10, def: 30, show: (v) => `${v} %` };
    case 'alternadas':
      return { name: 'Escondidas', min: 0, max: 1, step: 1, def: 0, show: (v) => (v ? 'as de ordem ímpar (1.ª, 3.ª…)' : 'as de ordem par (2.ª, 4.ª…)') };
    case 'metades':
      return { name: 'Escondido', min: 0, max: 2, step: 1, def: 0, show: (v) => ['o fim', 'o princípio', 'o meio'][v] };
    case 'chave':
      return { name: 'Esconder palavras com', min: 3, max: Math.max(3, Math.min(longest, 12)), step: 1, def: 5, show: (v) => `${v} ou mais letras` };
    case 'tabpalavras':
      return { name: 'Palavras por Tab', min: 1, max: Math.max(1, list.length), step: 1, def: 1, show: (v) => String(v) };
    case 'tabletras':
      return { name: 'Letras por Tab', min: 1, max: longest, step: 1, def: 1, show: (v) => String(v) };
    case 'parecidos':
      return { name: 'Palavras por Tab', min: 1, max: 16, step: 1, def: 2, show: (v) => String(v) };
    case 'inverso':
      return { name: 'À vista', min: 0, max: 2, step: 1, def: 1, show: (v) => ['as palavras todas', 'as primeiras letras', 'nada'][v] };
    default:
      return undefined;
  }
}

/** What the typing field shows and expects in one exercise. */
export interface Plan {
  words: string[];
  mode: 'copy' | 'initials' | 'memory' | 'cloze';
  hidden?: Set<number>;
  emphasis?: number;
  tabWords?: number;
  tabLetters?: number;
  initialsOnly?: boolean;
}

export function planOf(id: Kind, v: number, list: string[], seed: number): Plan {
  const n = list.length;
  const pick = (test: (i: number) => boolean) => new Set(Array.from({ length: n }, (_, i) => i).filter(test));
  switch (id) {
    case 'enfase':
      return { words: list, mode: 'copy', emphasis: v };
    case 'lacunas':
      return { words: list, mode: 'cloze', hidden: hiddenSet(n, seed, v) };
    case 'alternadas':
      return { words: list, mode: 'cloze', hidden: pick((i) => i % 2 === (v ? 0 : 1)) };
    case 'metades': {
      const half = Math.ceil(n / 2);
      const quarter = Math.floor(n / 4);
      return { words: list, mode: 'cloze', hidden: pick(v === 0 ? (i) => i >= half : v === 1 ? (i) => i < half : (i) => i >= quarter && i < n - quarter) };
    }
    case 'frases': {
      const starts = new Set([0]);
      list.forEach((w, i) => /[,;:.!?…]["”’»)]*$/.test(w) && i + 1 < n && starts.add(i + 1));
      return { words: list, mode: 'cloze', hidden: pick((i) => !starts.has(i)) };
    }
    case 'chave':
      return { words: list, mode: 'cloze', hidden: pick((i) => norm(list[i]).length >= v) };
    case 'tabpalavras':
      return { words: list, mode: 'memory', tabWords: v };
    case 'tabletras':
      return { words: list, mode: 'memory', tabLetters: v };
    case 'iniciais':
      return { words: list, mode: 'initials' };
    case 'soiniciais':
      return { words: list, mode: 'memory', initialsOnly: true };
    case 'inverso':
      return { words: [...list].reverse(), mode: (['copy', 'initials', 'memory'] as const)[v] };
    case 'memoria':
      return { words: list, mode: 'memory' };
    default:
      return { words: list, mode: 'copy' };
  }
}
