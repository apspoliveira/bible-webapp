import { BookmarkCheck, BookmarkPlus, ClipboardCopy, Download } from 'lucide-react';
import { useMemo, useState, type Ref } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Cluster, ResultCard, ResultList, ResultsHeader } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { VerseLinks } from '@/components/verse-links';
import { utils } from '@/lib/crossrefs';
import { saveManyWithUndo, toggleWithUndo } from '@/lib/memo-undo';
import { routeForLegacyHref } from '@/lib/routes';
import { downloadText, formatNumber, safeFileName } from '@/lib/utils';
import { memoItem, type Run } from './shared';

async function copy(text: string, ok: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(ok);
  } catch {
    toast.error('Não foi possível copiar para a área de transferência.');
  }
}

export function Results({ run, sectionRef, refresh }: { run: Run; sectionRef: Ref<HTMLElement>; refresh: () => void }) {
  const memo = window.BibleMemoList!;
  const [exportLimit, setExportLimit] = useState('');
  const exportList = useMemo(() => {
    const n = Number(exportLimit);
    return n > 0 ? run.result.references.slice(0, n) : run.result.references;
  }, [run, exportLimit]);
  const lines = () =>
    exportList.map((r) => `${r.reference} (nível ${r.depth}; ligação a partir de ${r.from})${r.text ? `\n${r.text}` : ''}`).join('\n\n');
  return (
    <section ref={sectionRef} aria-labelledby="x-results" className="grid scroll-mt-4 gap-4">
      <ResultsHeader
        id="x-results"
        title="Referências cruzadas"
        summary={
          <>
            {run.start.reference} · {formatNumber(run.result.references.length)} ligações listadas · {formatNumber(run.result.uniqueReferenceCount)} passagens únicas · {formatNumber(run.result.exploredVerses)} versículos explorados · profundidade atingida: {run.result.maxDepthReached}
            {run.result.truncated ? ` · limitado a ${formatNumber(run.options.totalLimit)}` : ''}
          </>
        }
      >
        <Cluster label="Lista de memorização">
          <Button
            size="sm"
            variant="soft"
            disabled={!run.result.references.length}
            onClick={() => saveManyWithUndo(run.result.references.map(memoItem), () => refresh())}
          >
            <BookmarkPlus aria-hidden /> Guardar todos na lista
          </Button>
          <Button size="sm" asChild>
            <Link to={routeForLegacyHref('index.html?tab=memo') ?? '/'}>Ver lista ({memo.count()})</Link>
          </Button>
        </Cluster>
      <Cluster label="Exportar" className="items-end">
        <Field label="Máx. refs. a exportar" htmlFor="x-export">
          <Input id="x-export" className="w-36" type="number" min={1} placeholder="todas" value={exportLimit} onChange={(e) => setExportLimit(e.target.value)} />
        </Field>
        <Button size="sm" onClick={() => copy(lines(), 'Lista copiada.')}>
          <ClipboardCopy aria-hidden /> Copiar lista
        </Button>
        <Button size="sm" onClick={() => copy([...new Set(exportList.map((r) => r.reference))].join('; '), 'Referências copiadas.')}>
          Copiar só referências
        </Button>
        <Button
          size="sm"
          onClick={() => downloadText(`${safeFileName(run.start.reference)}.txt`, '﻿' + lines())}
        >
          <Download aria-hidden /> Descarregar .txt
        </Button>
      </Cluster>
      </ResultsHeader>

      <ResultList empty={!run.result.references.length && 'Não foram encontradas referências com estes filtros.'}>
        {run.result.references.map((r, i) => {
          const key = memo.makeKey(r.bookIdx, r.chapter, r.verseStart, r.verseEnd);
          const inMemo = memo.has(key);
          const commentary = window.COMMENTARY_BOOK_IDS?.[r.bookIdx];
          return (
            <ResultCard
              key={`${r.reference}-${r.from}-${i}`}
              title={r.reference}
              meta={
                <>nível {r.depth} · ligação a partir de {r.from} · {r.incomingCount} origens na rede · {r.outgoingCount} ligações TSK
                    {r.synonymMatchCount > 0 && ` · ${r.synonymMatchCount} ${r.synonymMatchCount === 1 ? 'sinónimo' : 'sinónimos'}: ${r.synonymPairs.slice(0, 3).map((p) => `${p.source}↔${p.target}`).join(', ')}`}
                    {r.strongMatchCount > 0 && ` · ${r.strongMatchCount} códigos Strong's em comum`}
                    {run.options.sort === 'colored' && r.colorDensity && ` · densidade ponderada: ${utils().effectiveColoredScore(r.colorDensity, r.synonymPerWord, r.strongPerWord, run.options.weights).toLocaleString('pt', { maximumFractionDigits: 3 })} pontos/palavra`}</>
              }
              actions={
                <>
                  <Cluster label="Ler mais">
                    <VerseLinks book={r.bookIdx} chapter={r.chapter} verse={r.verseStart} />
                    {commentary && (
                      <Button size="sm" asChild>
                        <Link to={routeForLegacyHref(`commentary.html?book=${commentary}&chapter=${r.chapter}&verse=${r.verseStart}`) ?? '/'}>Comentário</Link>
                      </Button>
                    )}
                    <Button size="sm" asChild>
                      <Link to={routeForLegacyHref(memo.practiceUrl(r.bookIdx, r.chapter, r.verseStart)) ?? '/'}>Praticar</Link>
                    </Button>
                  </Cluster>
                  <Button
                    size="sm"
                    variant={inMemo ? 'success' : 'soft'}
                    aria-pressed={inMemo}
                    onClick={() => toggleWithUndo(memoItem(r), r.reference, () => refresh())}
                  >
                    {inMemo ? <BookmarkCheck aria-hidden /> : <BookmarkPlus aria-hidden />} {inMemo ? 'Guardado' : 'Memorizar'}
                  </Button>
                
                </>
              }
            >
              <p className="mt-2 whitespace-pre-line text-base leading-relaxed">{r.text || 'Texto indisponível nesta tradução.'}</p>
            </ResultCard>
          );
        })}
      </ResultList>
    </section>
  );
}
