import { Notice, Loading } from '@/components/page';
import { Button } from '@/components/ui/button';
import { bibleFor, type Practice } from '@/lib/practice';
import { useAsync } from '@/lib/use-async';
import { loadMeditateData, MeditateFlow } from './meditate-flow';

/** The «Meditar» tab of the practice page: the guided rounds for the verse chosen in «Verso único» (the study panel already follows it). */
export function MeditateTab({ practice, onChooseVerse }: { practice: Practice; onChooseVerse: () => void }) {
  const state = useAsync(loadMeditateData);
  const { lang, bookIdx, chapterIdx, verseIdx } = practice;
  const text = bibleFor(lang)[bookIdx]?.chapters[chapterIdx]?.[verseIdx] ?? '';
  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted">
        Cada volta muda o que vê do versículo; escreva no teclado ou use Tab para completar. O versículo é o do separador «Verso único».{' '}
        <Button size="sm" variant="ghost" onClick={onChooseVerse}>
          Escolher outro versículo
        </Button>
      </p>
      {state.status === 'loading' && <Loading>A preparar…</Loading>}
      {state.status === 'error' && <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>}
      {state.status === 'ready' && text && <MeditateFlow key={`${lang}:${bookIdx}.${chapterIdx}.${verseIdx}`} lang={lang} at={{ bookIdx, chapterIdx, verseIdx }} text={text} />}
    </div>
  );
}
