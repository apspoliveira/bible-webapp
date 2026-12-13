export const rootUrl = new URL('../../../../', document.baseURI);

export interface BibleBook {
  name: string;
  chapters: string[][];
}

declare global {
  interface Window {
    BIBLE_PT?: BibleBook[];
    COMMENTARY_BOOK_IDS?: string[];
  }
}

const scripts = new Map<string, Promise<void>>();

export function loadScript(path: string): Promise<void> {
  const cached = scripts.get(path);
  if (cached) return cached;
  const pending = new Promise<void>((resolve, reject) => {
    const load = (retry: boolean): void => {
      const script = document.createElement('script');
      script.src = new URL(path, rootUrl).href;
      script.onload = () => resolve();
      script.onerror = () => {
        script.remove();
        // A request can be lost while the service worker is being replaced.
        if (retry) {
          load(false);
          return;
        }
        scripts.delete(path);
        reject(new Error('Não foi possível carregar ' + path + '.'));
      };
      document.head.appendChild(script);
    };
    load(true);
  });
  scripts.set(path, pending);
  return pending;
}

export function downloadCsv(filename: string, lines: string[]): void {
  downloadText(filename, '\uFEFF' + lines.join('\r\n'), 'text/csv;charset=utf-8');
}

export function downloadText(filename: string, text: string, type = 'text/plain;charset=utf-8'): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function csvField(value: string): string {
  return '"' + value.replace(/"/g, '""') + '"';
}
