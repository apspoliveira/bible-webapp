import { Download, Printer, Undo2, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loading, Notice, Page, PageHeader, Section } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Checkbox, Disclosure, Field, Input, Select } from '@/components/ui/field';
import { loadGroups } from '@/lib/legacy';
import '@/components/mark/mark.css';

const STYLES = [
  ['highlight', 'Realçar'],
  ['underline', 'Sublinhar'],
  ['circle', 'Circundar'],
  ['bold', 'Negrito'],
  ['italic', 'Itálico'],
  ['wavy', 'Ondulada'],
] as const;

export function MarkWordsPage() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    window.__DATA_BASE__ = '/';
    loadGroups(['bible', 'markArchive', 'markBible']).then(
      () => setReady(true),
      (e: Error) => setError(e.message),
    );
  }, []);
  if (error)
    return (
      <Page>
        <Notice tone="error">{error}</Notice>
      </Page>
    );
  return ready ? <MarkView /> : <Loading>A carregar a Bíblia…</Loading>;
}

const PREFS_KEY = 'bibleMarkUiPrefs.v1';

/** ?book=&chapter=&verse= (from «Com este versículo»): the engine opens at the chapter kept in its preferences. */
function openFromAddress(): number {
  const params = new URLSearchParams(window.location.search);
  if (!params.has('book')) return 0;
  try {
    const prefs = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') as object;
    localStorage.setItem(PREFS_KEY, JSON.stringify({ ...prefs, book: Number(params.get('book')), chapter: Number(params.get('chapter') || 1) - 1 }));
  } catch {
    return 0;
  }
  return Number(params.get('verse')) || 0;
}

/**
 * The marking itself (words, selection, keyboard, archive, printing) is src/js/mark-bible.js,
 * shared with the legacy page: it finds these ids and fills them. This view has no state, so
 * React never overwrites what the engine writes.
 */
function MarkView() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.body.classList.add('marking');
    const verse = openFromAddress();
    const unmount = window.MarkBible!.mount(root.current!);
    if (verse) root.current!.querySelector(`.word[data-verse="${verse - 1}"]`)?.closest('.verse')?.scrollIntoView({ block: 'center' });
    return () => {
      unmount();
      document.body.classList.remove('marking');
    };
  }, []);

  return (
    <div ref={root} className="mark-page">
      <Page>
        <div data-mark-chrome>
          <PageHeader title="Marcar palavras" description="Marque palavras ou frases com cores e estilos e imprima para PDF. Almeida Corrigida Fiel." />
        </div>

        <div className="grid gap-4">
          <Section className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1.3fr)_8rem_minmax(0,2fr)] sm:items-start" data-mark-chrome>
            <Field label="Livro" htmlFor="bookSelect">
              <Select id="bookSelect" />
            </Field>
            <Field label="Capítulo" htmlFor="chapterSelect">
              <Select id="chapterSelect" />
            </Field>
            <Field label="Procurar no capítulo" htmlFor="searchInput">
              <Input id="searchInput" type="search" placeholder="Ex.: amor, fé, reino de Deus" />
              <div id="searchSummary" className="mt-1 text-sm text-muted" aria-live="polite" />
            </Field>
          </Section>

          {/* the tools stay at hand while reading down the chapter */}
          <Section className="grid gap-3 p-3 shadow-sm md:sticky md:top-0 md:z-20" aria-label="Ferramentas de marcação" data-mark-chrome>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <div id="colorPalette" className="color-palette" role="group" aria-label="Cor da marcação" />
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Estilos de marcação (pode combinar vários)">
                {STYLES.map(([id, label], i) => (
                  <Button key={id} size="sm" className={i === 0 ? 'mark-style active' : 'mark-style'} data-style={id} aria-pressed={i === 0}>
                    {label}
                  </Button>
                ))}
                <Button id="eraseTool" size="sm" variant="danger" aria-pressed={false}>
                  Apagar
                </Button>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button id="applySelectionButton" size="sm" variant="primary">
                Marcar frase selecionada
              </Button>
              <Button id="undoButton" size="sm" variant="ghost" disabled>
                <Undo2 /> Desfazer
              </Button>
              <span id="selectionHelp" className="text-sm text-muted">
                Selecione uma frase com o rato e use «Marcar frase selecionada».
              </span>
              <span id="markSummary" className="ml-auto text-sm text-muted">
                0 palavras marcadas
              </span>
            </div>
          </Section>

          <div id="statusMessage" className="d-none" role="status" aria-live="polite" />

          <Section className="mark-reading p-4 sm:p-6" aria-labelledby="previewHeading">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 id="previewHeading" className="font-serif text-2xl font-semibold">Texto para marcar</h2>
              <div className="flex flex-wrap items-center gap-2">
                <Button id="keyboardStart" size="sm" variant="ghost" className="sr-only focus:not-sr-only">
                  Ir para o texto (teclado)
                </Button>
                <span className="text-sm opacity-70" id="immersiveHelp" hidden>
                  ←/→ percorrem palavras · PageUp/PageDown mudam de versículo · Enter marca · Esc sai
                </span>
                <Button id="immersiveButton" size="sm" aria-pressed={false}>
                  Leitura imersiva
                </Button>
              </div>
            </div>
            <p className="pericope-source">Divisões de perícopes BSB, com títulos traduzidos para português. Títulos editoriais, não oficiais da ACF.</p>
            <section className="immersive-controls" aria-label="Leitura guiada">
              <div className="immersive-navigation">
                <Button id="immersivePrevious" size="sm">
                  ← Anterior
                </Button>
                <div className="immersive-progress">
                  <output id="immersiveProgressText" aria-live="polite" />
                  <progress id="immersiveProgressBar" value={1} max={1} aria-label="Progresso no capítulo" />
                </div>
                <Button id="immersiveNext" size="sm">
                  Seguinte →
                </Button>
              </div>
              <div className="immersive-panels">
                <details className="immersive-panel">
                  <summary>Ver contexto</summary>
                  <div id="immersiveContextContent" className="pt-2" />
                </details>
                <details className="immersive-panel">
                  <summary>Refletir sobre este versículo</summary>
                  <div className="pt-2">
                    <label className="mb-1 block text-sm" htmlFor="immersiveNote">
                      Que palavra ou ideia chama a sua atenção? Que relação tem com os versículos vizinhos?
                    </label>
                    <textarea id="immersiveNote" rows={3} maxLength={2000} placeholder="Registe uma observação ou pergunta…" className="w-full rounded-lg border border-border bg-surface p-2 text-foreground" />
                    <p className="mt-2 text-sm opacity-70" id="immersiveNoteStatus" aria-live="polite">
                      A reflexão é guardada neste navegador, separadamente das marcações.
                    </p>
                  </div>
                </details>
              </div>
            </section>
            <div id="verseList" className="verse-list" />
            <p className="mt-4 text-sm opacity-70" data-mark-chrome>
              Clique numa palavra para a marcar. Só com o teclado: Tab até «Ir para o texto», depois ←/→ e Espaço ou Enter.
            </p>
          </Section>

          <div className="grid gap-4" data-mark-chrome>
            <Disclosure summary="Personalizar a leitura">
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Tema" htmlFor="readingTheme">
                  <Select id="readingTheme">
                    <option value="paper">Papel (segue a app)</option>
                    <option value="sepia">Sépia</option>
                    <option value="night">Noite</option>
                  </Select>
                </Field>
                <Field label="Tipo de letra" htmlFor="readingFont">
                  <Select id="readingFont">
                    <option value="georgia">Serifada (Georgia)</option>
                    <option value="literata">Leitura (Literata)</option>
                    <option value="system">Padrão do sistema</option>
                    <option value="mono">Monoespaçada</option>
                  </Select>
                </Field>
                <Field label="Disposição do texto" htmlFor="readingLayout">
                  <Select id="readingLayout">
                    <option value="verses">Versículos em parágrafos</option>
                    <option value="continuous">Leitura corrida</option>
                    <option value="columns">Duas colunas</option>
                  </Select>
                </Field>
                <label className="text-sm text-muted">
                  Tamanho <span id="readingSizeValue">18 px</span>
                  <input id="readingSize" type="range" min={14} max={30} defaultValue={18} className="w-full accent-[var(--primary)]" />
                </label>
                <label className="text-sm text-muted">
                  Espaçamento <span id="readingSpacingValue">2.0</span>
                  <input id="readingSpacing" type="range" min={1.4} max={3} step={0.1} defaultValue={2} className="w-full accent-[var(--primary)]" />
                </label>
              </div>
              <p className="mt-2 text-sm text-muted">Fica guardado neste navegador e também é usado ao imprimir.</p>
            </Disclosure>

            <Disclosure summary="Imprimir, guardar e carregar">
              <div className="flex flex-wrap items-end gap-2">
                <Field label="Preparar PDF" htmlFor="printScope">
                  <Select id="printScope">
                    <option value="chapter">Capítulo selecionado</option>
                    <option value="book">Livro selecionado</option>
                    <option value="bible">Bíblia completa</option>
                  </Select>
                </Field>
                <Button id="printButton" variant="primary">
                  <Printer /> Imprimir / Guardar PDF
                </Button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button id="exportMarksButton" size="sm">
                  <Download /> Exportar marcações
                </Button>
                <Button id="importMarksButton" size="sm">
                  <Upload /> Carregar ficheiro de marcações
                </Button>
                <input id="importMarksInput" type="file" accept="application/json,.json" hidden />
                <Button id="clearChapterButton" size="sm" variant="danger">
                  Limpar marcações deste capítulo
                </Button>
              </div>
              <p className="mt-2 text-sm text-muted">As marcas ficam apenas neste navegador; exporte uma cópia para as transferir ou guardar.</p>
            </Disclosure>

            <Disclosure
              summary={
                <>
                  Arquivo de capítulos (<span id="markArchiveCount">0</span>)
                </>
              }
            >
              <p className="text-sm text-muted">
                Pode arquivar as marcações do capítulo atual, mesmo incompleto. O arquivo fica neste navegador; descarregue uma cópia para o guardar noutro local.
              </p>
              <label className="my-3 flex items-center gap-2 text-sm">
                <Checkbox id="autoArchiveCompletedCheck" />
                Arquivar automaticamente quando todas as palavras do capítulo estiverem marcadas
              </label>
              <div className="mb-3 flex flex-wrap gap-2">
                <Button id="archiveChapterButton" size="sm" variant="primary">
                  Arquivar capítulo agora
                </Button>
                <Button id="importMarkArchiveButton" size="sm">
                  Importar arquivo de capítulos
                </Button>
                <input id="importMarkArchiveInput" type="file" accept="application/json,.json" hidden />
                <Button id="downloadMarkArchiveButton" size="sm" disabled>
                  Descarregar cópia do arquivo
                </Button>
              </div>
              <ol id="markArchiveList" className="text-sm" />
            </Disclosure>
          </div>
        </div>
      </Page>
      {createPortal(<section id="printContent" aria-label="Conteúdo preparado para impressão" />, document.body)}
    </div>
  );
}
