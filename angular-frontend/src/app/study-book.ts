interface Section {
  title: string;
  start: number;
}

export interface CatalogueEntry {
  id: string;
  title: string;
  collection?: string;
  channel?: string;
  language?: string;
}

declare global {
  interface Window {
    STUDY_BOOKS?: CatalogueEntry[];
    StudyBookPaths?: { path(id: string, item: CatalogueEntry): string };
  }
}

export interface StudyBook {
  id: string;
  title: string;
  language?: string;
  lines: string[];
  sections: Section[];
  references?: Record<string, number[]>;
  pdf?: { emptyPages: number[] };
}

export function normalize(value: string): string {
  return value.toLocaleLowerCase('pt').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function bookContext(book: StudyBook, line: number): {
  title: string; section: string; lines: { text: string; index: number }[];
} {
  let index = 0;
  for (let i = 1; i < book.sections.length && book.sections[i].start <= line; i++) index = i;
  const start = Math.max(book.sections[index].start, line - 3);
  const end = Math.min(book.sections[index + 1]?.start ?? book.lines.length, line + 4);
  return {
    title: book.title, section: book.sections[index].title,
    lines: book.lines.slice(start, end).map((text, offset) => ({ text, index: start + offset }))
      .filter((item) => item.text.trim()),
  };
}

export function validateBook(value: unknown, id: string): StudyBook {
  if (!value || typeof value !== 'object') throw new Error('Dados do livro inválidos.');
  const data = value as Partial<StudyBook> & { version?: number };
  if (data.version !== 1 || data.id !== id || typeof data.title !== 'string' ||
      !Array.isArray(data.lines) || !data.lines.every((line) => typeof line === 'string') ||
      !Array.isArray(data.sections) || !data.sections.length ||
      !data.sections.every((section, index, sections) =>
        section && typeof section.title === 'string' && Number.isInteger(section.start) &&
        section.start >= 0 && section.start < data.lines!.length &&
        (index === 0 ? section.start === 0 : section.start > sections[index - 1].start))) {
    throw new Error('Dados do livro inválidos.');
  }
  if (data.pdf && (!Array.isArray(data.pdf.emptyPages) ||
      !data.pdf.emptyPages.every((page) => Number.isInteger(page) && page > 0))) {
    throw new Error('Informação de páginas do PDF inválida.');
  }
  return data as StudyBook;
}
