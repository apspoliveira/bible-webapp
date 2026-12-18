import { describe, expect, it } from 'vitest';
import { checkAnswer, countWords, lengthStatus, loadWritten, writtenIndex } from './written';

const QUESTION = 'Como uma pessoa é justificada diante de Deus?';
const MODEL = 'Uma pessoa é justificada diante de Deus gratuitamente pela sua graça através da redenção que está em Cristo Jesus.';

describe('written answers', () => {
  it('has the 27 books with thousands of questions', async () => {
    expect(writtenIndex).toHaveLength(27);
    expect(writtenIndex.reduce((n, b) => n + b.count, 0)).toBeGreaterThan(4000);
    const judas = await loadWritten('Judas');
    expect(judas).toHaveLength(writtenIndex.find((b) => b.name === 'Judas')!.count);
    expect(judas[0].model).toBeTruthy();
  });
  it('counts the ideas of the model answer, not the words of the question', () => {
    const good = checkAnswer('Pela graça de Deus, por meio da redenção em Cristo Jesus, gratuitamente.', QUESTION, MODEL);
    expect(good.band).toBe('good');
    expect(good.missing).not.toContain('graça');
    const poor = checkAnswer('Pelas obras.', QUESTION, MODEL);
    expect(poor.band).toBe('low');
    expect(poor.missing).toContain('graça');
    expect(poor.covered).toEqual([]);
  });
  it('counts words and compares them with the asked range', () => {
    expect(countWords('Paulo, não-judeus; 3 vezes!')).toBe(3);
    expect(lengthStatus(100, 150, 200)).toBe('short');
    expect(lengthStatus(180, 150, 200)).toBe('ok');
    expect(lengthStatus(250, 150, 200)).toBe('long');
    expect(lengthStatus(5)).toBe('ok');
  });
});
