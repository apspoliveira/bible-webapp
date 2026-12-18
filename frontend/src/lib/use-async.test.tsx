import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useAsync } from './use-async';

describe('useAsync', () => {
  it('goes from loading to ready', async () => {
    const { result } = renderHook(() => useAsync(() => Promise.resolve(7)));
    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current).toEqual({ status: 'ready', data: 7 }));
  });

  it('reports an error and runs again on retry', async () => {
    const task = vi.fn().mockRejectedValueOnce(new Error('falhou')).mockResolvedValueOnce('ok');
    const { result } = renderHook(() => useAsync(task));
    await waitFor(() => expect(result.current.status).toBe('error'));
    if (result.current.status !== 'error') throw new Error('expected an error');
    expect(result.current.error).toBe('falhou');
    act(() => result.current.status === 'error' && result.current.retry());
    await waitFor(() => expect(result.current).toEqual({ status: 'ready', data: 'ok' }));
    expect(task).toHaveBeenCalledTimes(2);
  });
});
