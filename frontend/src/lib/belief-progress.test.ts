// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { nextToStudy, readProgress, setMark } from './belief-progress';

describe('progresso das crenças', () => {
  it('marca, mantém a primeira data, desmarca e diz qual é a próxima', () => {
    localStorage.clear();
    setMark(1, 'studied', true, 100);
    setMark(1, 'studied', true, 200);
    setMark(1, 'practised', true, 300);
    expect(readProgress()[1]).toEqual({ studied: 100, practised: 300 });
    expect(nextToStudy(readProgress(), [1, 2, 3])).toBe(2);
    expect(nextToStudy(setMark(1, 'studied', false), [1, 2, 3])).toBe(1);
  });
});
