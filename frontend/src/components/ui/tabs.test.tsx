import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { Tabs, forgetTabs, type OpenRequest } from './tabs';

const tabs = [{ id: 'a', label: 'A', content: 'primeiro' }, { id: 'b', label: 'B', content: 'segundo' }];
const view = (open?: OpenRequest) => <MemoryRouter><Tabs label="x" tabs={tabs} open={open} /></MemoryRouter>;

describe('Tabs open request', () => {
  it('opens the section asked for', () => {
    forgetTabs();
    const { rerender } = render(view());
    expect(screen.getByRole('tab', { name: 'A' }).getAttribute('aria-selected')).toBe('true');
    rerender(view({ id: 'b', at: 1 }));
    expect(screen.getByRole('tab', { name: 'B' }).getAttribute('aria-selected')).toBe('true');
  });
});
