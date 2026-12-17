import { useEffect } from 'react';
import { X } from 'lucide-react';
import { useNavigate } from 'react-router';
import { routeForLegacyHref } from '@/lib/routes';

/**
 * The study panel. src/js/studypanel.js + eastonPopup.js find these ids and put in it the same
 * verse study as the rest of the app (biblia.html in a frame); React renders the frame once.
 */
export function StudyPanelFrame() {
  const navigate = useNavigate();
  useEffect(() => {
    const go = (href: string) => {
      const route = routeForLegacyHref(href);
      if (!route) return false;
      // the practice page reads its address when it loads
      if (route.startsWith('/praticar')) window.location.assign(`/app${route}`);
      else navigate(route);
      return true;
    };
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; href?: string };
      const frame = document.querySelector<HTMLIFrameElement>('#eastonPopupBody iframe');
      if (event.origin !== window.location.origin || !frame || event.source !== frame.contentWindow) return;
      if (data?.type === 'biblia:navigate' && data.href) go(data.href);
    };
    const onLeave = (event: Event) => {
      if (go((event as CustomEvent<string>).detail)) event.preventDefault();
    };
    window.addEventListener('message', onMessage);
    window.addEventListener('studypanel:navigate', onLeave);
    return () => {
      window.removeEventListener('message', onMessage);
      window.removeEventListener('studypanel:navigate', onLeave);
    };
  }, [navigate]);

  return (
    <aside id="eastonPopup" className="study-panel d-none" role="complementary" aria-label="Painel de estudo: dicionários, léxicos e referências">
      <div
        id="panelResizer"
        className="panel-resizer"
        role="separator"
        aria-orientation="vertical"
        aria-valuemin={280}
        aria-valuemax={900}
        aria-valuenow={420}
        aria-label="Redimensionar painel"
        tabIndex={0}
        title="Arraste para redimensionar (setas do teclado também)"
      />
      <div className="flex shrink-0 items-center justify-between border-b border-border px-3 py-2 text-sm font-semibold">
        <span>Estudo</span>
        <button id="eastonPopupClose" type="button" aria-label="Fechar painel" className="grid size-9 cursor-pointer place-items-center rounded-lg hover:bg-surface-2">
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <div id="eastonPopupBody" className="easton-popup-body" />
    </aside>
  );
}
