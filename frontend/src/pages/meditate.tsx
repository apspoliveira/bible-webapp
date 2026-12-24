import { BookOpen } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Loading, Notice, Page, PageHeader, Section } from '@/components/page';
import '@/components/practice/practice.css';
import { StudyPanelFrame } from '@/components/practice/study-panel';
import { loadMeditateData, MeditateFlow } from '@/components/practice/meditate-flow';
import { Button } from '@/components/ui/button';
import { Field, Select } from '@/components/ui/field';
import { bibleFor, clampRef, firstChapter, loadBible, loadPractice, type Lang } from '@/lib/practice';
import { useAsync } from '@/lib/use-async';

export function MeditatePage() {
  const state = useAsync(loadMeditateData);
  // the same frame as the memorisation practice: the study panel stays beside the page (it asks for the verse through window.StudyPanel)
  return (
    <div className="practice absolute inset-x-0 top-0 bottom-[58px] flex lg:bottom-0">
      <div className="practice-main min-w-0 flex-1 overflow-y-auto">
        <Page>
      <PageHeader
        actions={
          <Button id="panelToggle" size="sm" aria-controls="eastonPopup" aria-expanded={false}>
            <BookOpen /> Estudo
          </Button>
        }
        title="Meditar um versículo"
        description="Escreva o versículo palavra a palavra, cada separador é um exercício diferente (cópia, lacunas, Tab por palavras ou letras, primeiras letras, de memória…)."
      />
      {state.status === 'loading' && <Loading>A preparar…</Loading>}
      {state.status === 'error' && <Notice tone="error" onRetry={state.retry}>{state.error}</Notice>}
      {state.status === 'ready' && <Chooser />}
        </Page>
      </div>
      <StudyPanelFrame />
    </div>
  );
}

function Chooser() {
  const [params, setParams] = useSearchParams();
  const saved = useMemo(loadPractice, []);
  const [lang, setLang] = useState<Lang>(saved.lang);
  const [ready, setReady] = useState(lang === 'pt');
  const [ref, setRef] = useState(() => {
    const [b, c, v] = (params.get('ref') ?? '').split('.').map(Number);
    return b >= 0 && c >= 1 && v >= 1 ? { bookIdx: b, chapterIdx: c - 1, verseIdx: v - 1 } : { bookIdx: saved.bookIdx, chapterIdx: saved.chapterIdx, verseIdx: saved.verseIdx };
  });
  const bible = bibleFor(lang);
  const loaded = ready && bible.length > 0;
  const at = loaded ? clampRef(bible, ref) : ref;
  // the study panel follows the verse that is being meditated; it closes when leaving the page
  useEffect(() => {
    if (!loaded) return;
    window.StudyPanel?.show({ bookIdx: at.bookIdx, chapter: at.chapterIdx + 1, verse: at.verseIdx + 1, isPt: lang !== 'en' }, `meditate:${at.bookIdx}.${at.chapterIdx}.${at.verseIdx}`);
  }, [loaded, at.bookIdx, at.chapterIdx, at.verseIdx, lang]);
  useEffect(() => () => window.StudyPanel?.hide(), []);
  const pick = (next: typeof ref) => {
    setRef(next);
    setParams({ ref: `${next.bookIdx}.${next.chapterIdx + 1}.${next.verseIdx + 1}` }, { replace: true });
  };
  const changeLang = (next: Lang) => {
    setReady(false);
    loadBible(next).then(() => {
      setLang(next);
      setReady(true);
    });
  };
  if (!loaded) return <Loading>A carregar a tradução…</Loading>;
  const book = bible[at.bookIdx];
  const text = book.chapters[at.chapterIdx][at.verseIdx];
  return (
    <div className="grid gap-6">
      <Section className="@container p-4">
        <div className="grid grid-cols-4 items-end gap-3 @2xl:grid-cols-[1.2fr_1.4fr_5rem_5rem]">
          <Field label="Tradução" htmlFor="md-lang" className="col-span-4 @2xl:col-span-1">
            <Select id="md-lang" value={lang} onChange={(e) => changeLang(e.target.value as Lang)}>
              <option value="pt">Português (ACF)</option>
              <option value="ms">Português (Matos Soares)</option>
              <option value="en">English (KJV)</option>
            </Select>
          </Field>
          <Field label="Livro" htmlFor="md-book" className="col-span-2 @2xl:col-span-1">
            <Select id="md-book" value={at.bookIdx} onChange={(e) => pick({ bookIdx: +e.target.value, chapterIdx: firstChapter(bible[+e.target.value]), verseIdx: 0 })}>
              {bible.map((b, i) => (
                <option key={b.name} value={i}>
                  {b.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Cap." htmlFor="md-ch">
            <Select id="md-ch" value={at.chapterIdx} onChange={(e) => pick({ ...at, chapterIdx: +e.target.value, verseIdx: 0 })}>
              {book.chapters.map((c, i) => (c?.length ? <option key={i} value={i}>{i + 1}</option> : null))}
            </Select>
          </Field>
          <Field label="Verso" htmlFor="md-v">
            <Select id="md-v" value={at.verseIdx} onChange={(e) => pick({ ...at, verseIdx: +e.target.value })}>
              {book.chapters[at.chapterIdx].map((_, i) => (
                <option key={i} value={i}>{i + 1}</option>
              ))}
            </Select>
          </Field>
        </div>
      </Section>
      <MeditateFlow key={`${lang}:${at.bookIdx}.${at.chapterIdx}.${at.verseIdx}`} lang={lang} at={at} text={text} />
    </div>
  );
}

