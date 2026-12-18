import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';

/** The assistant (src/js/study-assistant.js) is opened from the shell: its floating button covered the text. */
export function openAssistant() {
  document.querySelector<HTMLButtonElement>('#study-assistant .sa-launch')?.click();
}

export function AssistantButton({ collapsed }: { collapsed?: boolean }) {
  return (
    <Button variant="ghost" size={collapsed ? 'icon' : 'sm'} onClick={openAssistant} aria-label="Assistente IA" title="Assistente IA" className={collapsed ? undefined : 'w-full justify-start'}>
      <Sparkles />
      {!collapsed && 'Assistente IA'}
    </Button>
  );
}

// «Estilo Bíblia»: on by default, and a switch in the menu turns it off (the old look returns at once)
const STYLE_KEY = 'bibliaEstilo';
export function applyBibleStyle(on: boolean) {
  if (on) document.documentElement.dataset.bible = '1';
  else delete document.documentElement.dataset.bible;
}
/** Applies the saved «Estilo Bíblia» choice; called once from main.tsx before the first render. */
export function initBibleStyle() {
  applyBibleStyle(localStorage.getItem(STYLE_KEY) !== 'off');
}

/** The «Estilo Bíblia» switch: saved in the browser and applied to every page at once. */
export function useBibleStyle(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(() => localStorage.getItem(STYLE_KEY) !== 'off');
  const set = (next: boolean) => {
    localStorage.setItem(STYLE_KEY, next ? 'on' : 'off');
    applyBibleStyle(next);
    setOn(next);
  };
  return [on, set];
}
