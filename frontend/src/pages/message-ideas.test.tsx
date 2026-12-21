import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MessageIdeasPage } from './message-ideas';
import type { MessageIdea } from '@/lib/legacy';

vi.mock('@/lib/legacy', () => ({ loadGroups: vi.fn().mockResolvedValue(undefined) }));

const idea = (id: string, reference: string): MessageIdea => ({
  id, reference, title: id, notes: '', summary: '', createdAt: 1, updatedAt: 1,
  source: { collection: 'study', id: 'book', title: 'Fonte', line: 0 },
});

describe('Ideias de mensagens', () => {
  beforeEach(() => {
    window.BIBLE_PT = [
      { name: 'Gênesis', abbrev: 'gn', chapters: [Array(10).fill('')] },
      { name: 'João', abbrev: 'jo', chapters: [Array(20).fill(''), Array(20).fill('')] },
    ];
    window.MessageIdeasStore = {
      list: () => [idea('primeira', 'João 2:3'), idea('intervalo', 'João 2:3-5'), idea('antiga', 'inválido')],
      addSource: vi.fn(), update: vi.fn(), remove: vi.fn(), exportBackup: vi.fn(), importBackup: vi.fn(),
    };
  });

  it('filters by book, chapter and verse without losing unrecognized ideas', async () => {
    render(<MemoryRouter><MessageIdeasPage /></MemoryRouter>);
    const book = await screen.findByLabelText('Livro bíblico');
    fireEvent.change(book, { target: { value: '1' } });
    expect(screen.getByDisplayValue('primeira')).toBeInTheDocument();
    expect(screen.queryByDisplayValue('antiga')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Capítulo'), { target: { value: '2' } });
    const verse = screen.getByLabelText('Versículo');
    expect(within(verse).getByRole('option', { name: '4' })).toBeInTheDocument();
    fireEvent.change(verse, { target: { value: '4' } });
    expect(screen.queryByDisplayValue('primeira')).not.toBeInTheDocument();
    expect(screen.getByDisplayValue('intervalo')).toBeInTheDocument();
    fireEvent.change(book, { target: { value: 'unknown' } });
    expect(screen.getByDisplayValue('antiga')).toBeInTheDocument();
    expect(screen.getByLabelText('Capítulo')).toBeDisabled();
    fireEvent.change(book, { target: { value: '' } });
    expect(screen.getByDisplayValue('primeira')).toBeInTheDocument();
  });
});
