// «O meu estudo»: topics of the person's own, each with verses, notes and sources (sermons, books, links), a summary and
// footnotes. It lives in this browser (localStorage), so the backup page takes it along.
import { useSyncExternalStore } from 'react';
import type { Passage } from '@/lib/passage';

export const KEY = 'bible.myStudy.v1';
const EVENT = 'mystudychange';

export interface Item {
  id: string;
  kind: 'verse' | 'note' | 'source';
  /** The reference of a verse, the name of a source; empty for a note. */
  title: string;
  text: string;
  /** A page of the app (starting with «/») or a web address. */
  href?: string;
  passage?: Passage;
  footnote: string;
}
export type NewItem = Pick<Item, 'kind' | 'title'> & Partial<Pick<Item, 'text' | 'href' | 'passage' | 'footnote'>>;
export interface Topic {
  id: string;
  name: string;
  summary: string;
  items: Item[];
}

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** Only pages of the app and web addresses are kept: a typed «javascript:» would run on click. */
export function safeHref(value: string | undefined): string | undefined {
  const href = (value ?? '').trim();
  if (/^https?:\/\//i.test(href)) return href;
  if (href.startsWith('/') && !href.startsWith('//')) return href.replace(/^\/app(?=\/)/, '');
  return /^[\w-]+(\.[\w-]+)+(\/|$)/.test(href) ? `https://${href}` : undefined;
}

let cache: { raw: string | null; topics: Topic[] } = { raw: null, topics: [] };
export function loadTopics(): Topic[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    /* storage off */
  }
  if (raw !== cache.raw) {
    let topics: Topic[] = [];
    try {
      const data = JSON.parse(raw ?? '[]') as unknown;
      if (Array.isArray(data)) topics = (data as Topic[]).filter((t) => t && typeof t.name === 'string' && Array.isArray(t.items));
    } catch {
      /* unreadable: shown as empty, and only replaced if something is saved */
    }
    cache = { raw, topics };
  }
  return cache.topics;
}

/** Throws when the browser refuses to store (full or blocked). */
function write(topics: Topic[]) {
  localStorage.setItem(KEY, JSON.stringify(topics));
  window.dispatchEvent(new Event(EVENT));
}

function change(id: string, edit: (topic: Topic) => Topic) {
  write(loadTopics().map((t) => (t.id === id ? edit(t) : t)));
}

export function addTopic(name: string): Topic {
  const known = loadTopics().find((t) => t.name.toLowerCase() === name.trim().toLowerCase());
  if (known) return known;
  const topic = { id: newId(), name: name.trim().slice(0, 120), summary: '', items: [] };
  write([...loadTopics(), topic]);
  return topic;
}
export const updateTopic = (id: string, patch: Partial<Pick<Topic, 'name' | 'summary'>>) => change(id, (t) => ({ ...t, ...patch }));
export const removeTopic = (id: string) => write(loadTopics().filter((t) => t.id !== id));
export const addItem = (topic: string, item: NewItem) =>
  change(topic, (t) => ({ ...t, items: [...t.items, { text: '', footnote: '', ...item, href: safeHref(item.href), id: newId() }] }));
export const updateItem = (topic: string, id: string, patch: Partial<Pick<Item, 'text' | 'footnote'>>) =>
  change(topic, (t) => ({ ...t, items: t.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }));
export const removeItem = (topic: string, id: string) => change(topic, (t) => ({ ...t, items: t.items.filter((i) => i.id !== id) }));

function subscribe(listener: () => void) {
  window.addEventListener(EVENT, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener('storage', listener);
  };
}
export const useTopics = () => useSyncExternalStore(subscribe, loadTopics);

/** One topic as a Markdown document, with its footnotes at the end. `verseText` gives the words of a passage. */
export function toMarkdown(topic: Topic, verseText: (p: Passage) => string, origin = ''): string {
  const notes: string[] = [];
  const mark = (item: Item) => (item.footnote.trim() ? `[^${notes.push(item.footnote.trim())}]` : '');
  const link = (href?: string) => (href ? (href.startsWith('/') ? `${origin}/app${href}` : href) : '');
  const section = (title: string, kind: Item['kind'], line: (i: Item) => string) => {
    const items = topic.items.filter((i) => i.kind === kind);
    return items.length ? [`## ${title}`, '', ...items.flatMap((i) => [line(i), '']), ''] : [];
  };
  const out = [
    `# ${topic.name}`, '',
    ...(topic.summary.trim() ? [topic.summary.trim(), ''] : []),
    ...section('Versículos', 'verse', (i) => {
      const words = i.passage ? verseText(i.passage) : '';
      return `**${i.title}**${mark(i)}${words ? `\n> ${words}` : ''}${i.text.trim() ? `\n\n${i.text.trim()}` : ''}`;
    }),
    ...section('Notas', 'note', (i) => `${i.text.trim()}${mark(i)}`),
    ...section('Sermões, livros e outras fontes', 'source', (i) => {
      const url = link(i.href);
      return `- ${url ? `[${i.title}](${url})` : i.title}${mark(i)}${i.text.trim() ? `\n  ${i.text.trim()}` : ''}`;
    }),
    ...notes.map((n, k) => `[^${k + 1}]: ${n}`),
  ];
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
