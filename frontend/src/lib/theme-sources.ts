import { loadGroups } from '@/lib/legacy';

/** A verse range (book index is 0-based, like the rest of the app). */
export interface ThemeRef {
  bookIdx: number;
  chapter: number;
  verseStart: number;
  verseEnd: number;
}
export interface ThemeSection {
  name: string;
  depth: number;
  refs: ThemeRef[];
  extra?: string;
}
export interface ThemeRow {
  id: string;
  name: string;
  /** Optional second line (language, kind, …). */
  hint?: string;
}
/** One browsable collection of themes: each row has an optional list of sub-themes. */
export interface ThemeSource {
  id: string;
  label: string;
  description: string;
  load(): Promise<void>;
  rows(): ThemeRow[];
  sections(id: string): ThemeSection[];
  refs(id: string): ThemeRef[];
  /** What a row is called in the interface ("tema", "entrada", "fonte"). */
  noun: [string, string];
  rowsLabel?: string;
}

export function countVerses(refs: ThemeRef[]) {
  const seen = new Set<string>();
  for (const r of refs) for (let v = r.verseStart; v <= r.verseEnd; v++) seen.add(`${r.bookIdx}.${r.chapter}.${v}`);
  return seen.size;
}

const REF = /data-ref="(\d+)\.(\d+)\.(\d+)\.(\d+)"/g;
/** Finds every Bible reference written in free text ("Ex 4:14; 5:20", "Gen. 1:1") via the app's own linker. */
export function refsInText(text: string): ThemeRef[] {
  const html = window.BibleRefs!.linkify(text);
  const out: ThemeRef[] = [];
  for (const m of html.matchAll(REF)) out.push({ bookIdx: +m[1], chapter: +m[2], verseStart: +m[3], verseEnd: +m[4] });
  return out;
}
const NAVE_REF = /\[\[(\d+)\.(\d+)\.(\d+)\.(\d+)\|/g;
function naveRefs(text: string): ThemeRef[] {
  const out: ThemeRef[] = [];
  for (const m of text.matchAll(NAVE_REF)) out.push({ bookIdx: +m[1], chapter: +m[2], verseStart: +m[3], verseEnd: +m[4] });
  return out;
}

const titleCase = (s: string) => s.toLocaleLowerCase('en').replace(/(^|[\s(-])(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase('en'));

// ---------- Nave's Topical Bible / Torrey's New Topical Textbook ----------
function naveSections(text: string): ThemeSection[] {
  const sections: ThemeSection[] = [];
  for (const line of text.split('\n')) {
    if (!line.startsWith('→')) continue;
    const body = line.slice(1).trim();
    if (/^See\b/i.test(body)) continue;
    const refs = naveRefs(body);
    const name = body.replace(/\[\[[^\]]*\]\][;,\s]*/g, '').replace(/[;,\s]+$/, '').trim();
    if (refs.length) sections.push({ name: name || 'Referências gerais', depth: 1, refs });
  }
  return sections;
}
function torreySections(text: string): ThemeSection[] {
  const sections: ThemeSection[] = [];
  let current: ThemeSection | null = null;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('- ') || line.startsWith('. ')) {
      current = { name: line.slice(2).trim(), depth: line.startsWith('- ') ? 1 : 2, refs: [] };
      sections.push(current);
    } else if (current) {
      current.refs.push(...refsInText(line));
    }
  }
  return sections.filter((s) => s.refs.length);
}

function topicBook(
  id: string,
  label: string,
  description: string,
  group: 'nave' | 'torrey',
): ThemeSource {
  const topics = () => (group === 'nave' ? window.NAVE_TOPICS : window.TORREY_TOPICS) ?? [];
  const cache = new Map<number, ThemeSection[]>();
  const sections = (rowId: string) => {
    const n = Number(rowId);
    let s = cache.get(n);
    if (!s) {
      const text = topics()[n]?.[1] ?? '';
      s = group === 'nave' ? naveSections(text) : torreySections(text);
      cache.set(n, s);
    }
    return s;
  };
  return {
    id,
    label,
    description,
    noun: ['tema', 'temas'],
    load: () => loadGroups(['bible', 'refs', group]),
    rows: () => topics().map((t, i) => ({ id: String(i), name: group === 'torrey' ? t[0] : t[0] })),
    sections,
    refs: (rowId) => sections(rowId).flatMap((s) => s.refs),
  };
}

export const NAVE = topicBook('nave', "Nave's Topical Bible", 'Cerca de 5 300 temas com subtemas e as suas referências, de Orville J. Nave.', 'nave');
export const TORREY = topicBook('torrey', "Torrey's New Topical Textbook", 'Cerca de 600 temas doutrinários de R. A. Torrey, com subtemas por ideias.', 'torrey');

// ---------- Dictionaries: every entry is a theme; its verses are the passages cited in its text ----------
function dictionary(
  id: string,
  label: string,
  description: string,
  group: 'easton' | 'eastonPt' | 'smith' | 'isbe',
  global: 'EASTON_DICTIONARY' | 'EASTON_DICTIONARY_PT' | 'SMITH_DICTIONARY' | 'ISBE_DICTIONARY',
): ThemeSource {
  const data = () => window[global] ?? {};
  let keys: string[] = [];
  const cache = new Map<string, ThemeSection[]>();
  const sections = (rowId: string) => {
    let s = cache.get(rowId);
    if (!s) {
      const text = data()[rowId]?.text ?? '';
      // Sub-themes: one per paragraph/sentence group that cites verses (kept short).
      const refs = refsInText(text);
      s = refs.length ? [{ name: 'Passagens citadas no texto', depth: 1, refs }] : [];
      cache.set(rowId, s);
    }
    return s;
  };
  return {
    id,
    label,
    description,
    noun: ['entrada', 'entradas'],
    load: () => loadGroups(['bible', 'refs', group]),
    rows: () => {
      keys = Object.keys(data());
      return keys.map((k) => ({ id: k, name: data()[k].name || titleCase(k) }));
    },
    sections: () => [],
    refs: (rowId) => sections(rowId).flatMap((s) => s.refs),
  };
}
export const EASTON = dictionary('easton', "Easton's Bible Dictionary", 'Dicionário bíblico de M. G. Easton (inglês).', 'easton', 'EASTON_DICTIONARY');
export const EASTON_PT = dictionary('easton-pt', 'Dicionário Easton (português)', 'Dicionário bíblico de Easton traduzido para português.', 'eastonPt', 'EASTON_DICTIONARY_PT');
export const SMITH = dictionary('smith', "Smith's Bible Dictionary", 'Dicionário bíblico de William Smith (inglês).', 'smith', 'SMITH_DICTIONARY');
export const ISBE = dictionary('isbe', 'International Standard Bible Encyclopedia', 'Enciclopédia ISBE; é um ficheiro grande (cerca de 25 MB), pode demorar a abrir.', 'isbe', 'ISBE_DICTIONARY');

// ---------- Library: key themes found in the text of every library option ----------
// data/library-themes/<option>.json is built by scripts/build_library_themes.py (TF-IDF over each work's
// text + a lexicon of Bible topics); each theme lists the sources where it is a key theme and the verses
// cited near the passages that talk about it.
interface LibraryThemeFile {
  themes: { name: string; lang: string; items: number; groups: { name: string; items: number; verses: string[] }[] }[];
}
const LANG_NAME: Record<string, string> = { eng: 'inglês', por: 'português', spa: 'espanhol' };

function verseRefs(ids: string[]): ThemeRef[] {
  return ids.map((id) => {
    const [b, c, v] = id.split('.').map(Number);
    return { bookIdx: b, chapter: c, verseStart: v, verseEnd: v };
  });
}
const jsonCache = new Map<string, Promise<unknown>>();
function getJson<T>(url: string): Promise<T> {
  let p = jsonCache.get(url);
  if (!p) {
    p = fetch(url).then((r) => {
      if (!r.ok) throw new Error(`Não foi possível carregar ${url} (${r.status}). Os temas da biblioteca ainda não foram gerados.`);
      return r.json();
    });
    jsonCache.set(url, p);
  }
  return p as Promise<T>;
}

function libraryThemes(id: string, label: string, description: string): ThemeSource {
  let themes: LibraryThemeFile['themes'] = [];
  return {
    id,
    label,
    description,
    noun: ['tema', 'temas'],
    load: async () => {
      await loadGroups(['bible', 'refs']);
      themes = (await getJson<LibraryThemeFile>(`/data/library-themes/${id}.json`)).themes;
    },
    rows: () =>
      themes.map((t, i) => ({
        id: String(i),
        name: t.name.charAt(0).toLocaleUpperCase('pt-PT') + t.name.slice(1),
        hint: `${LANG_NAME[t.lang] ?? t.lang} · ${t.items} ${t.items === 1 ? 'obra' : 'obras'}`,
      })),
    sections: (rowId) => themes[Number(rowId)].groups.map((g) => ({ name: `${g.name}`, depth: 1, refs: verseRefs(g.verses), extra: `${g.items}` })),
    refs: (rowId) => themes[Number(rowId)].groups.flatMap((g) => verseRefs(g.verses)),
  };
}

export const LIBRARY_OPTIONS: ThemeSource[] = [
  libraryThemes('livros', 'Livros de estudo', 'Temas-chave encontrados nos livros de estudo e de família.'),
  libraryThemes('biblioteca', 'Biblioteca de estudo', 'Temas-chave dos livros da biblioteca de estudo.'),
  libraryThemes('literatura', 'Literatura', 'Temas-chave da literatura cristã (Project Gutenberg e outras).'),
  libraryThemes('ellen-white', 'Ellen G. White', 'Temas-chave dos escritos de Ellen G. White.'),
  libraryThemes('revistas', 'Revistas', 'Temas-chave das revistas adventistas.'),
  libraryThemes('dissertacoes', 'Dissertações', 'Temas-chave das dissertações da Andrews University.'),
  libraryThemes('escola-sabatina', 'Arquivo da Escola Sabatina', 'Temas-chave das lições do arquivo da Escola Sabatina.'),
  libraryThemes('youtube', 'Vídeos YouTube', 'Temas-chave falados nos vídeos de canais YouTube.'),
  libraryThemes('audios-videos', 'Áudios e vídeos', 'Temas-chave de 3ABN, AudioVerse, podcasts e Hope Channel.'),
  libraryThemes('facebook', 'Facebook', 'Temas-chave das publicações de páginas do Facebook.'),
  libraryThemes('instagram', 'Instagram', 'Temas-chave das publicações de contas do Instagram.'),
  libraryThemes('musica-poesia', 'Música e poesia', 'Temas-chave de hinos e poesia.'),
];
