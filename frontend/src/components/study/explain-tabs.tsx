import { Download } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Loading, Notice } from '@/components/page';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { verseText, versesOf, type Passage } from '@/lib/passage';
import { routeForLegacyHref } from '@/lib/routes';
import { DICTS, TOPIC_SOURCES, commentaryDoc, dictEntries, loadData, sizeOf, topicsFor, type CommentaryDoc, type Dict } from '@/lib/study-data';
import { Entry } from './entry';
import { PracticeFromText } from './practice';
import { RefText, TranslatedText } from './ref-text';

const PAGE = 40;

function Help({ children }: { children: string }) {
  return <p className="text-sm text-muted">{children}</p>;
}

/** Temas: Thompson, Nave and Torrey topics that include any verse of the passage. */
const TOPIC_IDS = TOPIC_SOURCES.map((s) => s.group);

export function TopicsTab({ books, passage: p }: { books: BibleBook[]; passage: Passage }) {
    const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  useEffect(() => {
    let alive = true;
    loadData(TOPIC_IDS).then((ok) => alive && setState(ok ? 'ready' : 'error'), () => alive && setState('error'));
    return () => {
      alive = false;
    };
  }, []);
  const verses = useMemo(() => versesOf(books, p), [books, p]);
  return (
    <div className="grid gap-3">
      <h3 className="font-serif text-lg font-semibold">Temas que incluem este texto</h3>
      <Help>Cada tema reúne todos os textos bíblicos sobre o assunto. As fontes são inglesas e são traduzidas automaticamente para português ao abrir; as referências abrem o texto em português.</Help>
      {state === 'loading' && <Loading>A carregar os índices temáticos (≈{sizeOf(TOPIC_IDS)} MB)…</Loading>}
      {state === 'error' && <Notice tone="error">Não foi possível carregar os índices temáticos.</Notice>}
      {state === 'ready' &&
        TOPIC_SOURCES.map((src) => {
          const lookup = window[src.lookup];
          if (!lookup) return null;
          const topics = topicsFor(lookup, verses);
          return (
            <section key={src.group} className="grid gap-1.5">
              <h4 className="text-base font-semibold">{src.title} ({topics.length})</h4>
              {!topics.length && <p className="text-sm text-muted">Sem temas para este texto.</p>}
              {topics.map((t) => (
                <Entry key={t.entry.name} name={t.entry.name} badge={t.count > 1 ? `${t.count} versículos` : undefined}>
                  {t.entry.html ? <RefText text="" html={t.entry.html} /> : <TranslatedText text={t.entry.text} cacheKey={`${src.group}:${t.entry.name}`} />}
                  <PracticeFromText text={t.entry.text} />
                </Entry>
              ))}
            </section>
          );
        })}
    </div>
  );
}

function DictSection({ dict, books, passage: p }: { dict: Dict; books: BibleBook[]; passage: Passage }) {
  const [wanted, setWanted] = useState(!!dict.auto || sizeOf(dict.groups) === 0);
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  useEffect(() => {
    if (!wanted) return;
    let alive = true;
    setState('loading');
    loadData(dict.groups).then((ok) => alive && setState(ok ? 'ready' : 'error'), () => alive && setState('error'));
    return () => {
      alive = false;
    };
  }, [wanted, dict]);
  const entries = useMemo(
    () => (state === 'ready' ? dictEntries(dict, versesOf(books, p), (v) => verseText(books, v.bookIdx, v.chapter, v.verse)) : []),
    [state, dict, books, p],
  );
  return (
    <section className="grid gap-1.5" data-dict={dict.id}>
      <div className="flex items-center gap-2">
        <h4 className="text-base font-semibold">{dict.title}</h4>
        {state === 'ready' && <span className="rounded-full border border-border px-2 text-sm text-muted">{entries.length}</span>}
        {!wanted && (
          <Button variant="soft" size="sm" onClick={() => setWanted(true)}>
            <Download aria-hidden /> Consultar (≈{sizeOf(dict.groups)} MB)
          </Button>
        )}
      </div>
      {state === 'loading' && <Loading>A carregar…</Loading>}
      {state === 'error' && <Notice tone="error">Não foi possível carregar este dicionário.</Notice>}
      {state === 'ready' && !entries.length && <p className="text-sm text-muted">Sem entradas para este texto.</p>}
      {entries.map((e) => (
        <Entry key={e.name} name={e.name}>
          {dict.lang === 'en' ? <TranslatedText text={e.text} cacheKey={`${dict.id}:${e.name}`} /> : <RefText text={e.text} />}
          <PracticeFromText text={e.text} />
        </Entry>
      ))}
    </section>
  );
}

/** Dicionários: the words of the text in every dictionary of the app. */
export function DictionariesTab({ books, passage }: { books: BibleBook[]; passage: Passage }) {
  return (
    <div className="grid gap-3">
      <h3 className="font-serif text-lg font-semibold">Palavras do texto nos dicionários</h3>
      <Help>Pessoas, lugares, objetos e conceitos do texto em todos os dicionários da app. Os ingleses são procurados no texto da King James e traduzidos automaticamente para português ao abrir cada entrada.</Help>
      {DICTS.map((dict) => (
        <DictSection key={dict.id} dict={dict} books={books} passage={passage} />
      ))}
    </div>
  );
}

/** Comentário: the Adventist Bible Commentary notes of each verse. */
export function CommentaryTab({ books, passage: p }: { books: BibleBook[]; passage: Passage }) {
  const id = window.COMMENTARY_BOOK_IDS?.[p.bookIdx] ?? '';
  const [doc, setDoc] = useState<CommentaryDoc | 'loading' | 'missing'>('loading');
  const [shown, setShown] = useState(PAGE);
  useEffect(() => {
    let alive = true;
    loadGroups(['commentaryBooks']).then(() => commentaryDoc(window.COMMENTARY_BOOK_IDS?.[p.bookIdx] ?? '')).then(
      (data) => alive && setDoc(data),
      () => alive && setDoc('missing'),
    );
    return () => {
      alive = false;
    };
  }, [p.bookIdx]);
  const verses = useMemo(() => versesOf(books, p), [books, p]);
  const multi = p.chapterEnd !== p.chapter;
  const link = routeForLegacyHref(`commentary.html?book=${id}&chapter=${p.chapter}&verse=${p.verseStart}`) ?? '/estudar/comentario';
  const open = <Link className="text-primary underline" to={link}>Abrir no Comentário adventista</Link>;
  if (doc === 'loading') return <Loading>A carregar o Comentário Bíblico Adventista…</Loading>;
  if (doc === 'missing') {
    return (
      <div className="grid gap-2">
        <Notice tone="info">O Comentário Bíblico Adventista não está instalado neste computador (falta a pasta data/commentary). Onde estiver instalado, as notas de cada versículo aparecem aqui.</Notice>
        {open}
      </div>
    );
  }
  const withNotes = verses.filter((v) => (doc.entries[v.chapter]?.[v.verse] ?? []).length);
  return (
    <div className="grid gap-3">
      {!withNotes.length && <Notice tone="info">O comentário não tem notas numeradas para estes versículos. Consulte a página do capítulo.</Notice>}
      {withNotes.slice(0, shown).map((v) => (
        <section key={`${v.chapter}:${v.verse}`} className="grid gap-1.5 rounded-xl border border-border bg-surface p-3">
          <h4 className="text-base font-semibold">Versículo {multi ? `${v.chapter}:` : ''}{v.verse}</h4>
          {(doc.entries[v.chapter]?.[v.verse] ?? []).map((entry, i) => (
            <div key={i}>
              <TranslatedText text={(entry.paragraphs ?? []).join('\n\n')} cacheKey={`sdabc:${id}:${v.chapter}:${v.verse}:${i}`} />
              {entry.source_note && <p className="text-sm text-muted">{entry.source_note}</p>}
              <PracticeFromText text={(entry.paragraphs ?? []).join('\n\n')} label="Prática livre com as referências desta nota" />
            </div>
          ))}
        </section>
      ))}
      {shown < withNotes.length && (
        <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => setShown((n) => n + PAGE)}>
          Mostrar mais {Math.min(PAGE, withNotes.length - shown)} de {withNotes.length - shown}
        </Button>
      )}
      {open}
    </div>
  );
}
