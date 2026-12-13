import { rootUrl } from './shared-data';

interface CapacitorTranslationPlugin {
  downloadModel(options: { language: string }): Promise<void>;
  translate(options: { text: string; sourceLanguage: string; targetLanguage: string }): Promise<{ text?: string }>;
}

interface BrowserTranslator {
  translate(text: string): Promise<string>;
}

interface BrowserTranslatorApi {
  availability?(options: { sourceLanguage: string; targetLanguage: string }): Promise<string>;
  create(options: { sourceLanguage: string; targetLanguage: string }): Promise<BrowserTranslator>;
}

declare global {
  interface Window {
    Capacitor?: {
      isNativePlatform?: () => boolean;
      isPluginAvailable?: (name: string) => boolean;
      Plugins?: { Translation?: CapacitorTranslationPlugin };
    };
    Translator?: BrowserTranslatorApi;
  }
}

const cacheKey = 'bibleTranslationCache.v1';
const CACHE_LIMIT = 1500;
const MAX_CACHEABLE_CHARS = 16_000;
let mlKitModelReady: Promise<void> | null = null;

function readCache(): Record<string, { t: string; at: number }> {
  try {
    const parsed = JSON.parse(localStorage.getItem(cacheKey) || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function getCached(text: string): string | null {
  if (text.length > MAX_CACHEABLE_CHARS) return null;
  const entry = readCache()[text];
  return entry && typeof entry.t === 'string' ? entry.t : null;
}

function remember(text: string, translated: string): void {
  if (text.length > MAX_CACHEABLE_CHARS) return;
  try {
    const cache = readCache();
    cache[text] = { t: translated, at: Date.now() };
    const keys = Object.keys(cache);
    if (keys.length > CACHE_LIMIT) {
      keys.sort((a, b) => cache[a].at - cache[b].at)
        .slice(0, keys.length - CACHE_LIMIT)
        .forEach((key) => { delete cache[key]; });
    }
    localStorage.setItem(cacheKey, JSON.stringify(cache));
  } catch {
    // Storage full: translation is still returned.
  }
}

function checkAborted(signal: AbortSignal): void {
  if (signal.aborted) {
    throw new DOMException('Tradução cancelada.', 'AbortError');
  }
}

function splitChunks(text: string, limit: number, preserveLines = false): string[] {
  const chunks: string[] = [];
  let remaining = String(text || '').trim();
  while (remaining.length > limit) {
    let cut = preserveLines ? remaining.lastIndexOf('\n', limit) : -1;
    if (cut < limit * 0.4) cut = remaining.lastIndexOf('. ', limit);
    if (cut < limit * 0.4) cut = remaining.lastIndexOf(' ', limit);
    if (cut <= 0) cut = limit;
    else cut += 1;
    chunks.push(remaining.slice(0, cut).trim());
    remaining = remaining.slice(cut).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

function mlKitPlugin(): CapacitorTranslationPlugin | null {
  const cap = window.Capacitor;
  if (!cap || typeof cap.isNativePlatform !== 'function' || !cap.isNativePlatform()) return null;
  if (typeof cap.isPluginAvailable === 'function' && !cap.isPluginAvailable('Translation')) return null;
  return cap.Plugins?.Translation ?? null;
}

async function translateWithMlKit(text: string, wholeBook: boolean, signal: AbortSignal): Promise<string | null> {
  const plugin = mlKitPlugin();
  if (!plugin) return null;
  checkAborted(signal);
  if (!mlKitModelReady) {
    mlKitModelReady = plugin.downloadModel({ language: 'pt' }).catch((error: unknown) => {
      mlKitModelReady = null;
      const detail = error instanceof Error ? error.message : String(error ?? '');
      throw new Error('Para traduzir no telemóvel é preciso internet uma única vez, para descarregar o modelo de português (~30 MB).' +
        (detail ? ' (' + detail + ')' : ''));
    });
  }
  await mlKitModelReady;
  const parts = splitChunks(text, 2000, wholeBook);
  const out: string[] = [];
  for (const part of parts) {
    checkAborted(signal);
    const result = await plugin.translate({ text: part, sourceLanguage: 'en', targetLanguage: 'pt' });
    out.push(result && typeof result.text === 'string' ? result.text : '');
  }
  const joined = out.join(wholeBook ? '\n' : ' ').trim();
  if (!joined) throw new Error('O tradutor no dispositivo devolveu um resultado vazio.');
  return joined;
}

async function translateOnDevice(text: string, signal: AbortSignal): Promise<string | null> {
  const Translator = window.Translator;
  if (!Translator || typeof Translator.create !== 'function') return null;
  try {
    checkAborted(signal);
    if (typeof Translator.availability === 'function') {
      const state = await Translator.availability({ sourceLanguage: 'en', targetLanguage: 'pt' });
      if (state === 'unavailable') return null;
    }
    const translator = await Translator.create({ sourceLanguage: 'en', targetLanguage: 'pt' });
    const parts = splitChunks(text, 4000, true);
    const out: string[] = [];
    for (const part of parts) {
      checkAborted(signal);
      out.push(await translator.translate(part));
    }
    return out.join('\n').trim() || null;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    return null;
  }
}

async function translateViaFallback(text: string, wholeBook: boolean, signal: AbortSignal): Promise<string> {
  const onDevice = await translateOnDevice(text, signal);
  if (onDevice) return onDevice;
  if (wholeBook) {
    throw new Error('O servidor de tradução local não está disponível; a tradução integral de livros requer o servidor neste computador ou a app Android.');
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Sem ligação à internet e sem servidor local ativo.');
  }
  const chunks = splitChunks(text, 450);
  const out: string[] = [];
  for (const chunk of chunks) {
    checkAborted(signal);
    const url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(chunk) + '&langpair=en|pt-PT';
    const res = await fetch(url, { signal });
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('application/json')) throw new Error('Serviço de tradução indisponível.');
    const data = await res.json();
    const translated = data?.responseData?.translatedText;
    if (!res.ok || typeof translated !== 'string' || !translated.trim()) {
      throw new Error(data?.responseDetails || 'Limite de tradução atingido.');
    }
    out.push(translated);
  }
  return out.join(' ');
}

export async function translateLocal(text: string, wholeBook: boolean, signal: AbortSignal): Promise<string> {
  const cached = wholeBook ? null : getCached(text);
  if (cached) return cached;

  const nativeTranslated = await translateWithMlKit(text, wholeBook, signal);
  if (nativeTranslated) {
    if (!wholeBook) remember(text, nativeTranslated);
    return nativeTranslated;
  }

  if (!['localhost', '127.0.0.1', '[::1]'].includes(rootUrl.hostname) ||
      !['http:', 'https:'].includes(rootUrl.protocol)) {
    const fallback = await translateViaFallback(text, wholeBook, signal);
    if (!wholeBook) remember(text, fallback);
    return fallback;
  }

  try {
    const response = await fetch(new URL(wholeBook ? 'translate-book' : 'translate', rootUrl), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }), signal,
    });
    if (!response.headers.get('content-type')?.toLowerCase().includes('application/json')) {
      const fallback = await translateViaFallback(text, wholeBook, signal);
      if (!wholeBook) remember(text, fallback);
      return fallback;
    }
    const value: unknown = await response.json();
    if (!response.ok) {
      const message = value && typeof value === 'object' && 'error' in value && typeof value.error === 'string'
        ? value.error : 'HTTP ' + response.status;
      throw new Error(message);
    }
    if (!value || typeof value !== 'object' || !('text' in value) ||
        typeof value.text !== 'string' || !value.text.trim()) {
      throw new Error('O tradutor devolveu um resultado inválido.');
    }
    if (!wholeBook) remember(text, value.text);
    return value.text;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    if (error instanceof Error && /Failed to fetch|NetworkError|Load failed/i.test(error.message)) {
      const fallback = await translateViaFallback(text, wholeBook, signal);
      if (!wholeBook) remember(text, fallback);
      return fallback;
    }
    throw error;
  }
}
