import { Minus, Plus } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { CONTENT_ID } from '@/lib/scroll';

const KEY = 'study.panel.v1';
const MIN = 360;
/** Width the page keeps for its own text while the panel is open. */
const READABLE = 560;

interface Saved {
  width?: number;
  scale?: number;
}

function read(): Saved {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') || {};
  } catch {
    return {};
  }
}

/**
 * The study panel that opens at the side: moderately wide by default, dragged by its left edge to any width,
 * and with text-size buttons. Both choices are kept for the next time.
 */
export function SidePanel({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState<Saved>(read);
  const [max, setMax] = useState(() => window.innerWidth);
  useEffect(() => {
    const onResize = () => setMax(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const wide = max >= 640;
  const preferred = Math.min(Math.max(saved.width ?? Math.min(Math.max(Math.round(max * 0.4), 520), 660), MIN), Math.round(max * 0.92));
  const scale = saved.scale ?? 1;

  // The page keeps at least READABLE px for its text: the panel narrows to leave them and, when even that is not enough
  // (a small window), the page is left as it is and the panel covers it. The page's left edge is measured after layout.
  const [left, setLeft] = useState(0);
  useEffect(() => {
    setLeft(document.getElementById(CONTENT_ID)?.getBoundingClientRect().left ?? 0);
  }, [max]);
  const room = max - left - READABLE;
  const width = room >= MIN ? Math.min(preferred, room) : preferred;
  const push = wide && room >= MIN;
  useEffect(() => {
    if (!push) return;
    document.documentElement.style.setProperty('--study-panel', `${width}px`);
    return () => {
      document.documentElement.style.removeProperty('--study-panel');
    };
  }, [push, width]);

  const keep = useCallback((next: Saved) => {
    setSaved((prev) => {
      const merged = { ...prev, ...next };
      try {
        localStorage.setItem(KEY, JSON.stringify(merged));
      } catch {
        /* not kept */
      }
      return merged;
    });
  }, []);

  const drag = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    document.body.style.userSelect = 'none';
    const move = (e: PointerEvent) => keep({ width: Math.round(window.innerWidth - e.clientX) });
    const stop = () => {
      document.body.style.userSelect = '';
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
  };
  const nudge = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') keep({ width: width + 40 });
    if (event.key === 'ArrowRight') keep({ width: width - 40 });
  };
  const size = (delta: number) => keep({ scale: Math.min(1.6, Math.max(0.9, Math.round((scale + delta) * 100) / 100)) });

  return (
    <aside aria-label="Estudo do texto bíblico" style={wide ? { width } : undefined} className="fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-border bg-surface shadow-2xl">
      {wide && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Largura do painel (setas esquerda e direita)"
          aria-valuenow={width}
          aria-valuemin={MIN}
          aria-valuemax={Math.round(max * 0.92)}
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a separator that can be moved is interactive (ARIA window splitter)
          tabIndex={0}
          onPointerDown={drag}
          onKeyDown={nudge}
          className="absolute inset-y-0 -left-1.5 z-10 w-3 cursor-col-resize touch-none transition-colors hover:bg-primary/30 focus-visible:bg-primary/40 focus-visible:outline-none"
        />
      )}
      <div className="flex min-h-0 flex-1 flex-col" style={{ zoom: scale }}>
        {children}
      </div>
      <div className="flex items-center justify-end gap-1 border-t border-border px-3 py-1.5 text-sm text-muted">
        <span id="panel-size">Tamanho do texto</span>
        <Button variant="ghost" size="icon" aria-label="Diminuir o texto" aria-describedby="panel-size" onClick={() => size(-0.1)}>
          <Minus />
        </Button>
        <span aria-live="polite" className="w-12 text-center">
          {Math.round(scale * 100)}%
        </span>
        <Button variant="ghost" size="icon" aria-label="Aumentar o texto" aria-describedby="panel-size" onClick={() => size(0.1)}>
          <Plus />
        </Button>
      </div>
    </aside>
  );
}
