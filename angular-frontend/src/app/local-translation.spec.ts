import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { translateLocal } from './local-translation';

describe('translateLocal', () => {
  const originalCapacitor = window.Capacitor;

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    window.Capacitor = originalCapacitor;
    vi.restoreAllMocks();
  });

  it('uses Capacitor ML Kit translation on native Android when available', async () => {
    const downloadModel = vi.fn().mockResolvedValue(undefined);
    const translate = vi.fn().mockResolvedValue({ text: 'No princípio' });
    window.Capacitor = {
      isNativePlatform: () => true,
      isPluginAvailable: (name: string) => name === 'Translation',
      Plugins: { Translation: { downloadModel, translate } },
    };

    const result = await translateLocal('In the beginning', false, new AbortController().signal);
    expect(result).toBe('No princípio');
    expect(downloadModel).toHaveBeenCalledWith({ language: 'pt' });
    expect(translate).toHaveBeenCalledWith({ text: 'In the beginning', sourceLanguage: 'en', targetLanguage: 'pt' });
  });

  it('respects AbortSignal before calling ML Kit translate', async () => {
    const downloadModel = vi.fn().mockResolvedValue(undefined);
    const translate = vi.fn().mockResolvedValue({ text: 'Texto' });
    window.Capacitor = {
      isNativePlatform: () => true,
      isPluginAvailable: () => true,
      Plugins: { Translation: { downloadModel, translate } },
    };

    const controller = new AbortController();
    controller.abort();

    await expect(translateLocal('Hello world', true, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(translate).not.toHaveBeenCalled();
  });
});
