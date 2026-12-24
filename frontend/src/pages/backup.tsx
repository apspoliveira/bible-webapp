import { Download, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { Notice, Page, PageHeader, Section } from '@/components/page';
import { Button } from '@/components/ui/button';
import { createBackup, parseBackup, restoreBackup, type Backup } from '@/lib/backup';

const LAST = 'backup.last.v1';
const day = (iso: string) => new Date(iso).toLocaleString('pt-PT', { dateStyle: 'long', timeStyle: 'short' });
const message = (e: unknown) => (e instanceof Error ? e.message : 'Não foi possível concluir.');

export function BackupPage() {
  const input = useRef<HTMLInputElement>(null);
  const [last, setLast] = useState(() => localStorage.getItem(LAST));
  const [chosen, setChosen] = useState<Backup>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const exportAll = async () => {
    setError('');
    try {
      const backup = await createBackup();
      const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `estudo-biblico-${backup.at.slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      localStorage.setItem(LAST, backup.at);
      setLast(backup.at);
    } catch (e) {
      setError(message(e));
    }
  };
  const pick = async (file: File | undefined) => {
    setError('');
    setChosen(undefined);
    if (!file) return;
    try {
      setChosen(parseBackup(await file.text()));
    } catch (e) {
      setError(message(e));
    }
  };
  const restore = async () => {
    setBusy(true);
    try {
      await restoreBackup(chosen!);
      window.location.reload();
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
  };

  return (
    <Page>
      <PageHeader title="Cópia de segurança" description="O progresso, o caderno, a memorização, as meditações e as práticas ficam só neste navegador. Guarde-os num ficheiro." />
      {error && <Notice tone="error">{error}</Notice>}
      <Section className="grid gap-3 p-4">
        <h2 className="font-semibold">Exportar tudo</h2>
        <p className="text-sm text-muted">{last ? `Última cópia: ${day(last)}.` : 'Ainda não fez nenhuma cópia neste navegador.'} O ficheiro vai para a pasta das transferências.</p>
        <Button variant="primary" className="justify-self-start" onClick={exportAll}>
          <Download /> Exportar tudo
        </Button>
      </Section>
      <Section className="grid gap-3 p-4">
        <h2 className="font-semibold">Importar</h2>
        <p className="text-sm text-muted">Repõe uma cópia: o que tiver o mesmo nome é substituído pelo do ficheiro; o resto fica.</p>
        <input ref={input} type="file" accept=".json,application/json" className="hidden" aria-label="Ficheiro da cópia de segurança" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
        <Button className="justify-self-start" onClick={() => input.current?.click()}>
          <Upload /> Escolher ficheiro
        </Button>
        {chosen && (
          <div className="grid gap-2 rounded-lg bg-surface-2 p-3 text-sm">
            <p>Cópia de {day(chosen.at)}, com {Object.keys(chosen.storage).length} registos. O que mudou aqui desde essa data pode perder-se.</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" disabled={busy} onClick={restore}>Repor esta cópia</Button>
              <Button disabled={busy} onClick={() => setChosen(undefined)}>Cancelar</Button>
            </div>
          </div>
        )}
      </Section>
    </Page>
  );
}
