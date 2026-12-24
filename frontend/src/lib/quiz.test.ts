// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { QUESTIONS, QUESTIONS_COURSE, QUESTIONS_HARD, booksWithCounts, missedQuestions, optionsOf, parseQuiz, pick, recordAnswer, shuffle } from './quiz';

const seeded = (seed = 1) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

describe('quiz data', () => {
  it('has the 66 books, each with enough questions', () => {
    const books = booksWithCounts();
    expect(books).toHaveLength(66);
    const names = books.map((b) => b.name);
    expect(names).toEqual(expect.arrayContaining(['Gênesis', 'Malaquias', 'Mateus', 'Apocalipse']));
    for (const b of books) expect(b.count).toBeGreaterThanOrEqual(6);
  });
  it('every question has three or four different answers', () => {
    for (const q of QUESTIONS) {
      const all = [q.correct, ...q.wrong];
      expect(all.every(Boolean), q.id).toBe(true);
      expect(new Set(all).size, q.id).toBe(all.length);
      expect(all.length, q.id).toBeGreaterThanOrEqual(3);
    }
  });
  it('parses a line', () => {
    const [q] = parseQuiz('Judas\t1:9\tQuem?\tMiguel\tGabriel\tRafael\tElias\tMiguel\n');
    expect(q).toMatchObject({ book: 'Judas', chapter: 1, verse: 9, correct: 'Miguel' });
  });
});

describe('quiz play', () => {
  it('shuffle keeps every item', () => {
    expect(shuffle([1, 2, 3, 4, 5], seeded()).sort()).toEqual([1, 2, 3, 4, 5]);
  });
  it('optionsOf points at the right answer', () => {
    const q = QUESTIONS[0];
    const { options, answer } = optionsOf(q, seeded(7));
    expect(options).toHaveLength(1 + q.wrong.length);
    expect(options[answer]).toBe(q.correct);
  });
  it('picks a whole book, or ten mixed questions', () => {
    expect(pick('Judas', seeded()).every((q) => q.book === 'Judas')).toBe(true);
    expect(pick(null, seeded())).toHaveLength(10);
  });
});

describe('English bank', () => {
  it('has an index with the 66 books and loads one book with valid questions', async () => {
    const { englishIndex, loadEnglishQuestions } = await import('./quiz');
    expect(englishIndex).toHaveLength(66);
    expect(englishIndex.reduce((n, b) => n + b.count, 0)).toBeGreaterThan(9000);
    const judas = await loadEnglishQuestions('Judas');
    expect(judas).toHaveLength(englishIndex.find((b) => b.name === 'Judas')!.count);
    for (const q of judas) {
      expect(new Set([q.correct, ...q.wrong]).size, q.id).toBe(4);
      expect(q.chapter).toBeGreaterThan(0);
    }
  });
});

describe('harder Portuguese bank', () => {
  it('covers the 27 New Testament books with at least 8 questions each and four different answers', () => {
    const books = booksWithCounts(QUESTIONS_HARD);
    expect(books).toHaveLength(27);
    for (const b of books) expect(b.count).toBeGreaterThanOrEqual(8);
    for (const q of QUESTIONS_HARD) expect(new Set([q.correct, ...q.wrong]).size, q.id).toBe(4);
  });
});

describe('course bank', () => {
  it('keeps the true/false and 3-answer questions as they are', () => {
    expect(QUESTIONS_COURSE.length).toBeGreaterThanOrEqual(40);
    expect(QUESTIONS_COURSE.some((q) => q.wrong.length === 1)).toBe(true);
    for (const q of QUESTIONS_COURSE) {
      expect(q.wrong.length, q.id).toBeGreaterThanOrEqual(1);
      expect(optionsOf(q).options, q.id).toHaveLength(1 + q.wrong.length);
    }
  });
});

describe('perguntas erradas', () => {
  const q = QUESTIONS[0];
  const DAY = 86_400_000;
  const start = new Date(2026, 0, 1, 12).getTime();

  it('voltam ao fim de 1, 3 e 7 dias e saem à terceira resposta certa', () => {
    localStorage.clear();
    recordAnswer(q, false, start);
    expect(missedQuestions(start)).toMatchObject({ saved: 1, due: 0 });
    expect(missedQuestions(start + DAY).due).toBe(1);
    recordAnswer(q, true, start); // cedo demais: não conta
    recordAnswer(q, true, start + DAY);
    expect(missedQuestions(start + 3 * DAY).due).toBe(0);
    recordAnswer(q, true, start + 4 * DAY);
    recordAnswer(q, true, start + 11 * DAY);
    expect(missedQuestions(start + 11 * DAY).saved).toBe(0);
  });
});
