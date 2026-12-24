import { beforeEach, describe, expect, it } from 'vitest';
import { addItem, addTopic, loadTopics, removeItem, safeHref, toMarkdown, updateItem } from './my-study';

beforeEach(() => localStorage.clear());

describe('my study', () => {
  it('keeps only app pages and web addresses', () => {
    expect(safeHref('javascript:alert(1)')).toBeUndefined();
    expect(safeHref('/app/estudar/biblia')).toBe('/estudar/biblia');
    expect(safeHref('youtu.be/abc')).toBe('https://youtu.be/abc');
  });
  it('adds to a topic, once per name, and exports footnotes', () => {
    const topic = addTopic('Sábado');
    expect(addTopic('sábado').id).toBe(topic.id);
    addItem(topic.id, { kind: 'source', title: 'Sermão', href: 'https://x.pt', footnote: 'Ouvido em casa' });
    addItem(topic.id, { kind: 'note', title: '' });
    const [, note] = loadTopics()[0].items;
    updateItem(topic.id, note.id, { text: 'Descanso' });
    const md = toMarkdown(loadTopics()[0], () => '');
    expect(md).toContain('[Sermão](https://x.pt)[^1]');
    expect(md).toContain('[^1]: Ouvido em casa');
    expect(md).toContain('Descanso');
    removeItem(topic.id, note.id);
    expect(loadTopics()[0].items).toHaveLength(1);
  });
});
