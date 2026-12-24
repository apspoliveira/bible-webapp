import { useEffect } from 'react';
import { toast } from 'sonner';

/** Tells once when the server's code changed after it started (it keeps serving the old code until it is restarted). */
export function useStaleServerNotice() {
  useEffect(() => {
    let told = false;
    const check = () =>
      fetch('/app-health', { cache: 'no-store' })
        .then((r) => (r.ok ? (r.json() as Promise<{ startedAt?: number; sourceChangedAt?: number }>) : null))
        .then((h) => {
          if (!told && h?.startedAt && h.sourceChangedAt && h.sourceChangedAt > h.startedAt + 1) {
            told = true;
            toast.warning('O código do servidor mudou depois de arrancar. Reinicie o servidor (serve.py) para usar as novidades.', { duration: Infinity, id: 'stale-server' });
          }
        })
        .catch(() => undefined);
    void check();
    const timer = setInterval(check, 60000);
    return () => clearInterval(timer);
  }, []);
}
