import { Download, FolderOpen, Pencil, Plus, Shuffle, X } from 'lucide-react';
import { memo, useEffect } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Section } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Checkbox, Input } from '@/components/ui/field';
import { cn } from '@/lib/utils';

const SOUND_KEY = 'freePracticeSound';
const soundOn = () => localStorage.getItem(SOUND_KEY) !== 'off';

/**
 * Free practice and .md files. The editor behaviour stays in src/js/fileapp.js (tested, and
 * shared with the legacy page): it finds these ids and fills them. That is why this component
 * has no state and never re-renders what fileapp.js writes.
 */
export const FreePractice = memo(function FreePractice({ noWrap }: { noWrap: boolean }) {
  useEffect(() => {
    window.FileApp?.init();
    return () => window.FileApp?.destroy();
  }, []);

  // fileapp.js says when a verse is finished by typing; here it becomes a notice and a chime
  useEffect(() => {
    const onDone = (event: Event) => {
      const { reference, allDone } = (event as CustomEvent<{ reference: string; allDone: boolean }>).detail;
      event.preventDefault();
      if (allDone) toast.success('Prática concluída', { description: `${reference} era o último versículo.` });
      else toast.success(`${reference} completo`);
      window.BibleAutocomplete?.chime(allDone);  // it respects the "Som ao concluir" switch
    };
    document.addEventListener('freepractice:verse-done', onDone);
    return () => document.removeEventListener('freepractice:verse-done', onDone);
  }, []);

  useEffect(() => {
    document.getElementById('fileEditor')?.classList.toggle('no-wrap', noWrap);
  }, [noWrap]);

  return (
    <div className="grid gap-4">
      <Section className="grid gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button id="openFreePracticeBtn" variant="practice">
            Prática livre (sem ficheiro)
          </Button>
          <Button id="openFolderBtn">
            <FolderOpen /> Abrir pasta Bíblia
          </Button>
          <Button asChild variant="ghost">
            <Link to="/estudar/marcar/ranking">Palavras mais marcadas</Link>
          </Button>
          <Button id="toggleFileBrowserBtn" variant="ghost" className="d-none ml-auto">
            Mostrar lista de ficheiros
          </Button>
        </div>
        <span id="folderStatus" className="text-sm text-muted" />
        <p className="text-sm text-muted">
          Na prática livre, escreva uma referência por linha, seguida do versículo. Use Tab, toque na sugestão ou no botão para completar palavras. O texto fica guardado neste
          navegador.
        </p>
        <div id="fsaUnsupported" className="d-none rounded-xl bg-primary-soft p-3 text-sm">
          O seu navegador não permite ler nem escrever ficheiros locais. Use o Google Chrome ou o Microsoft Edge para abrir pastas.
        </div>
        <div id="fileProtocolWarning" />
        <div id="fileBrowser" className="d-none">
          <Input id="fileFilter" placeholder="Filtrar ficheiros .md…" aria-label="Filtrar ficheiros" />
          <div id="fileList" className="mt-2 rounded-xl border border-border" />
        </div>
      </Section>

      <Section className="ss-ipractice-layout p-4">
        <div className="grid min-w-0 gap-3">
          <div id="freePracticeTabsBar" className="d-none flex flex-wrap items-center gap-1.5" aria-label="Abas de prática livre">
            <div id="freePracticeTabsList" className="flex flex-wrap gap-1.5" />
            <Button id="newFreePracticeTabBtn" size="sm" variant="ghost">
              <Plus /> Nova aba
            </Button>
            <Button id="renameFreePracticeTabBtn" size="sm" variant="ghost" aria-label="Renomear aba atual" title="Renomear aba atual">
              <Pencil />
            </Button>
            <Button id="deleteFreePracticeTabBtn" size="sm" variant="danger" className="d-none" aria-label="Apagar aba atual" title="Apagar aba atual">
              <X />
            </Button>
          </div>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <div id="currentFilePath" className="font-semibold text-primary">
                Nenhum ficheiro aberto
              </div>
              <div id="detectedReference" className="text-sm text-muted">
                Escolha prática livre ou abra um ficheiro para começar
              </div>
              <div id="keywordPreview" className="verse-display mt-1" />
            </div>
            <div id="saveStatus" className="text-sm text-muted" />
          </div>
          <div
            id="fileEditor"
            className={cn('editable-area')}
            contentEditable={false}
            suppressContentEditableWarning
            role="textbox"
            aria-multiline
            aria-label="Prática livre: escrever referências e versículos"
            data-placeholder="Escolha prática livre ou um ficheiro. Escreva uma referência (ex.: 1 Coríntios 12:4) e continue a escrever o versículo — Tab completa a palavra."
            spellCheck={false}
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button id="fileCompleteBtn" size="sm" variant="soft" disabled>
              Completar sugestão
            </Button>
            <label className="flex items-center gap-2 text-sm">
              Palavras por Tab
              <Input id="fileWordCountInput" name="palavras-por-tab" type="number" inputMode="numeric" autoComplete="off" min={1} max={10} defaultValue={1} className="w-20" />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox id="fileLenientCheck" defaultChecked />
              Modo simplificado
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox defaultChecked={soundOn()} onChange={(e) => localStorage.setItem(SOUND_KEY, e.target.checked ? 'on' : 'off')} />
              Som ao concluir
            </label>
            <span className="ml-auto flex flex-wrap gap-2">
              <Button id="downloadFileBtn" size="sm" variant="ghost" disabled>
                <Download /> Descarregar ficheiro
              </Button>
              <Button id="insertRandomRefBtn" size="sm" disabled>
                <Shuffle /> Referência aleatória
              </Button>
              <Button id="clearFreePracticeBtn" size="sm" variant="danger" className="d-none">
                Limpar prática livre
              </Button>
            </span>
          </div>
        </div>
        <aside id="practiceSourceContext" className="ss-practice-context" aria-label="Contexto do documento de origem" hidden />
      </Section>
    </div>
  );
});
