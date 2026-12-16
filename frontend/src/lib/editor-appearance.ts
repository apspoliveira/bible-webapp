import { useState, type CSSProperties } from 'react';

// Same key and values as src/js/editorSettings.js.
const KEY = 'bibleEditorAppearance';

export const FONTS = [
  ['reading', 'Leitura (Literata)', '"Literata Variable", Literata, Georgia, serif'],
  ['system', 'Padrão do sistema', 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'],
  ['serif', 'Serifada (Georgia)', 'Georgia, "Times New Roman", serif'],
  ['mono', 'Monoespaçada', 'ui-monospace, "Cascadia Code", Consolas, monospace'],
  ['arial', 'Arial', 'Arial, Helvetica, sans-serif'],
  ['times', 'Times New Roman', '"Times New Roman", Times, serif'],
  ['verdana', 'Verdana', 'Verdana, Geneva, sans-serif'],
] as const;

export interface Appearance {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  noWrap: boolean;
}

function load(): Appearance {
  const defaults = { fontFamily: 'reading', fontSize: 17, lineHeight: 1.6, noWrap: false };
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return defaults;
  }
}

export function useAppearance() {
  const [appearance, setAppearance] = useState(load);
  const update = (patch: Partial<Appearance>) => {
    const next = { ...appearance, ...patch };
    setAppearance(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };
  const style = {
    '--editor-font-family': (FONTS.find((f) => f[0] === appearance.fontFamily) ?? FONTS[0])[2],
    '--editor-font-size': `${appearance.fontSize}px`,
    '--editor-line-height': String(appearance.lineHeight),
  } as CSSProperties;
  return { appearance, update, style };
}
