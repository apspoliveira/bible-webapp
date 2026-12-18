import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

// Same key as the legacy pages (src/js/app-shell.js): one theme everywhere.
// Embedded legacy pages follow changes through the `storage` event.
const THEME_KEY = 'biblePracticeTheme';
export type Theme = 'light' | 'dark';

// "Aspeto" (look and feel) is independent of light/dark. Same key as the legacy pages.
const LOOK_KEY = 'biblePracticeLook';
export const LOOKS = [
  { id: 'classico', label: 'Clássico', hint: 'Azul de manuscrito e ouro' },
  { id: 'pergaminho', label: 'Pergaminho', hint: 'Papel quente, letra com serifa' },
  { id: 'moderno', label: 'Moderno', hint: 'Violeta sobre cinzento frio' },
  { id: 'ministerio', label: 'Ministério', hint: 'Branco, azul institucional e ouro; títulos em letra seca' },
  { id: 'legivel', label: 'Legível', hint: 'Letra Atkinson Hyperlegible, para baixa visão' },
  { id: 'contraste', label: 'Alto contraste', hint: 'Preto e branco, bordas fortes' },
] as const;
export type Look = (typeof LOOKS)[number]['id'];

function savedLook(): Look {
  try {
    const value = localStorage.getItem(LOOK_KEY);
    if (LOOKS.some((l) => l.id === value)) return value as Look;
  } catch {
    /* storage unavailable */
  }
  return 'classico';
}

function savedTheme(): Theme {
  try {
    const value = localStorage.getItem(THEME_KEY);
    if (value === 'light' || value === 'dark') return value;
  } catch {
    /* storage unavailable */
  }
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function apply(theme: Theme, look: Look) {
  const root = document.documentElement;
  root.dataset.look = look;
  root.classList.toggle('dark', theme === 'dark');
  root.dataset.theme = theme === 'dark' ? 'biblia-noite' : 'biblia';  // daisyUI themes (src/index.css)
  root.style.colorScheme = theme;
}

const ThemeContext = createContext<{ theme: Theme; toggle: () => void; look: Look; setLook: (look: Look) => void } | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(savedTheme);

  const [look, setLookState] = useState<Look>(savedLook);

  useEffect(() => apply(theme, look), [theme, look]);

  const setLook = useCallback((next: Look) => {
    setLookState(next);
    try {
      localStorage.setItem(LOOK_KEY, next);
    } catch {
      /* storage unavailable: the choice lasts for this visit */
    }
  }, []);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === LOOK_KEY && LOOKS.some((l) => l.id === event.newValue)) setLookState(event.newValue as Look);
      if (event.key === THEME_KEY && (event.newValue === 'light' || event.newValue === 'dark')) {
        setTheme(event.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const toggle = useCallback(() => {
    setTheme((current) => {
      const next = current === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch {
        /* storage unavailable: the choice lasts for this visit */
      }
      return next;
    });
  }, []);

  return <ThemeContext.Provider value={{ theme, toggle, look, setLook }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
