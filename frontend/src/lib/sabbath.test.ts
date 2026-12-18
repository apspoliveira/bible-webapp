import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { defaultQuarterly, egwQuotes, exportMarkdown, groupQuarterlies, infoOf, questionsOf, readStudy, saveStudy, shortDay, versionsFor, type LessonData, type Quarterly } from './sabbath';

beforeAll(() => {
  // the plain-JS helper the page uses, loaded as the browser does
  new Function(readFileSync('../src/js/sabbath-school-refs.js', 'utf8'))();
});
beforeEach(() => localStorage.clear());

const books = [{ name: 'Gênesis', chapters: [Array(31).fill('x')] }, ...Array(41).fill({ name: '?', chapters: [] }), { name: 'João', chapters: [[], [], Array(36).fill('x')] }] as never;

const q = (id: string, start: string, end: string): Quarterly => ({ id, title: id, human_date: '', start_date: start, end_date: end });

describe('lesson text', () => {
  const html = '<p>Leia <a class="verse" verse="John33">João 3:3</a>. <code>1</code> Quem pode ver o reino?</p><p>“Uma citação longa o bastante para contar.” – Ellen G. White, O Desejado de Todas as Nações, pp. 77-78, ed. P. SerVir</p>';
  it('finds the questions, the passages and the Ellen G. White quotations', () => {
    const info = infoOf({ content: html }, books);
    expect(info.questions).toHaveLength(1);
    expect(info.passages).toEqual([{ bookIdx: 42, chapter: 3, verseStart: 3, chapterEnd: 3, verseEnd: 3 }]);
    expect(info.egw).toEqual([{ book: 'O Desejado de Todas as Nações', pages: 'pp. 77-78', quote: '“Uma citação longa o bastante para contar.”' }]);
  });
  it('drops scripts and unknown markup from the third-party text', () => {
    const root = document.createElement('div');
    root.innerHTML = '<p>a</p>';
    expect(questionsOf(root)).toHaveLength(0);
    expect(egwQuotes(root)).toEqual([]);
    expect(infoOf({ content: '<p>ok<script>alert(1)</script></p>' }, books).questions).toEqual([]);
  });
  it('picks the lesson’s own versions for a verse', () => {
    const days = { '01': { content: '', bible: [{ name: 'ARC', verses: { John33: '<p>a</p>' } }, { name: 'NVI', verses: { John33: '<p>b</p>' } }] } };
    expect(versionsFor(days, 'John33', '01').map((v) => v.name)).toEqual(['ARC', 'NVI']);
    expect(versionsFor(days, 'Gen11')).toEqual([]);
  });
});

describe('dates and quarters', () => {
  it('shortens a lesson date', () => expect(shortDay('05/12/2026')).toBe('5 dez'));
  const index = [q('2026-03-pt', '01/07/2026', '30/09/2026'), q('2026-03', '01/07/2026', '30/09/2026'), q('2026-04', '01/10/2026', '31/12/2026'), q('2026-04-pt', '01/10/2026', '31/12/2026')];
  const today = new Date(2026, 11, 17);
  it('prefers the Portugal edition of this quarter, then the one chosen last time', () => {
    expect(defaultQuarterly(index, today)).toBe('2026-04-pt');
    localStorage.setItem('sabbathSchool.prefs.v1', JSON.stringify({ edition: '' }));
    expect(defaultQuarterly(index, today)).toBe('2026-04');
  });
  it('groups this quarter first', () => {
    const groups = groupQuarterlies(index, today);
    expect(groups.map((g) => g.label)).toEqual(['Este trimestre', 'Outros trimestres']);
    expect(groups[0].items.map((i) => i.id)).toEqual(['2026-04', '2026-04-pt']);
  });
});

describe('what the person writes', () => {
  it('is kept per lesson and read back whole', () => {
    expect(readStudy('x')).toEqual({ read: {}, answers: {}, notes: {}, general: '' });
    expect(saveStudy('x', { read: { '01': 1 }, answers: { '01.0': 'r' }, notes: {}, general: 'g' })).toBe(true);
    expect(readStudy('x').answers['01.0']).toBe('r');
    expect(readStudy('y').general).toBe('');
  });
  it('exports the answers and the notes as Markdown', () => {
    const data = { lesson: { id: '12', title: 'Lição', start_date: '12/12/2026', end_date: '18/12/2026', index: 'i', path: 'p' }, days: [{ id: '01', title: 'Sábado', date: '12/12/2026' }] } as LessonData;
    const out = exportMarkdown({
      quarterly: q('2026-04-pt', '01/10/2026', '31/12/2026'),
      data,
      days: { '01': { content: '<p><code>1</code> Pergunta?</p>' } },
      study: { read: { '01': 1 }, answers: { '01.0': 'Resposta' }, notes: { '01': 'Nota' }, general: 'Semana' },
      books,
    });
    expect(out.name).toBe('escola-sabatina-2026-04-pt-licao-12.md');
    expect(out.text).toContain('## Sábado — Sábado ✓');
    expect(out.text).toContain('**1 Pergunta?**\n\nResposta');
    expect(out.text).toContain('**Notas:** Nota');
    expect(out.text).toContain('## Notas da semana\n\nSemana');
  });
});
