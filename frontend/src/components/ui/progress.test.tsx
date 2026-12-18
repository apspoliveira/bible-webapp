import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Progress } from './progress';

describe('Progress', () => {
  it('exposes a named progressbar with the clamped value', () => {
    render(<Progress label="Progresso" value={140} />);
    const bar = screen.getByRole('progressbar', { name: 'Progresso' });
    expect(bar).toHaveAttribute('aria-valuenow', '100');
  });

  it('can be decorative and then has no role', () => {
    render(<Progress decorative value={40} />);
    expect(screen.queryByRole('progressbar')).toBeNull();
  });
});
