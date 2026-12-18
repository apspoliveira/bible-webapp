import { BarChart3, Languages, Link2, Milestone, PlaySquare, Signpost } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Entry } from '@/components/study/entry';
import { Occurrences } from '@/components/study/original-tab';
import { PracticeButton } from '@/components/study/practice';
import { RefText, TranslatedText } from '@/components/study/ref-text';
import type { BibleBook } from '@/lib/legacy';
import { lexiconEntries, strongFrequency } from '@/lib/lexicon';
import { passageKey, versesOf, type Passage, type VerseId } from '@/lib/passage';
import { topicsFor } from '@/lib/study-data';
import { DayVideos } from './day-videos';
import { PracticeSection } from './deep-study-practice-section';
import { BibleReading } from './deep-study-bible-reading';
import { type DeepDay, STOPWORDS, normalize, countOccurrences, single, overlaps, insideAny, Card, Chips, Ref, Chunked } from './deep-study-shared';

export function Analysis({ days, books, rerun }: { days: DeepDay[]; books: BibleBook[]; rerun: () => void }) {
  const [lists, setLists] = useState<{ paragraph: Passage[]; support: Passage[] } | null>(null);
  const model = useMemo(() => {
    const seen = new Set<string>();
    const passages = days.flatMap((d) => d.passages).filter((p) => !seen.has(passageKey(p)) && !!seen.add(passageKey(p)));
    const seenV = new Set<string>();
    const verses = passages.flatMap((p) => versesOf(books, p)).filter((v) => !seenV.has(`${v.bookIdx}.${v.chapter}.${v.verse}`) && !!seenV.add(`${v.bookIdx}.${v.chapter}.${v.verse}`));
    const lessonText = days.map((d) => d.text).join('\n');
    const tsk = verses.reduce((n, v) => n + (window.TskLookup?.getEntries(v.bookIdx, v.chapter, v.verse).length ?? 0), 0);
    const bookCount = new Map<number, number>();
    passages.forEach((p) => bookCount.set(p.bookIdx, (bookCount.get(p.bookIdx) ?? 0) + 1));

    // glossary: Easton (PT) over the lesson's own words
    const norm = normalize(lessonText);
    const gloss = (window.EastonLookupPt?.computeDefinitions(lessonText.split(/\s+/)) ?? [])
      .filter((e) => normalize(e.name).length > 2 && !STOPWORDS.has(normalize(e.name)))
      .map((e) => ({ entry: e, count: countOccurrences(norm, e.name) || 1 }))
      .sort((a, b) => b.count - a.count || a.entry.name.localeCompare(b.entry.name, 'pt'));

    // key original words (tf-idf over Strong's numbers)
    const freq = strongFrequency();
    const strongs = new Map<string, { strong: string; text: string; glosses: Record<string, number>; verses: VerseId[] }>();
    for (const item of verses) {
      for (const e of lexiconEntries(item.bookIdx, item.chapter, item.verse)) {
        const s = strongs.get(e.strong) ?? { strong: e.strong, text: e.text, glosses: {}, verses: [] };
        s.glosses[e.name] = (s.glosses[e.name] ?? 0) + 1;
        s.verses.push(item);
        strongs.set(e.strong, s);
      }
    }
    const keys = [...strongs.values()]
      .map((s) => {
        const global = freq[s.strong] || 1;
        const idf = Math.log(31102 / global);
        return { ...s, global, score: s.verses.length * idf * idf, gloss: Object.keys(s.glosses).sort((a, b) => s.glosses[b] - s.glosses[a])[0] };
      })
      .filter((s) => s.global <= 1500)
      .sort((a, b) => b.score - a.score)
      .slice(0, 40);

    const topics = window.TcrLookup ? topicsFor(window.TcrLookup, verses) : [];
    const topicVerses = (name: string) => verses.filter((v) => window.TcrLookup!.getEntries(v.bookIdx, v.chapter, v.verse).some((e) => e.name === name));

    // links between the lesson's texts and bridge texts (TSK)
    const targets = new Map<string, { entry: { ref: number[]; name: string; text: string }; from: Map<string, Passage> }>();
    const internal: [Passage, Passage][] = [];
    const seenLink = new Set<string>();
    for (const p of passages) {
      for (const item of versesOf(books, p)) {
        for (const e of window.TskLookup?.getEntries(item.bookIdx, item.chapter, item.verse) ?? []) {
          const ref = e.ref as number[];
          const r: Passage = { bookIdx: ref[0], chapter: ref[1], verseStart: ref[2], chapterEnd: ref[1], verseEnd: ref[3] };
          const other = passages.find((q) => q !== p && overlaps(q, r));
          if (other) {
            const lk = [passageKey(p), passageKey(other)].sort().join('|');
            if (!seenLink.has(lk)) {
              seenLink.add(lk);
              internal.push([p, other]);
            }
            continue;
          }
          if (insideAny([p], r.bookIdx, r.chapter, r.verseStart)) continue;
          const t = targets.get(ref.join('.')) ?? { entry: e as never, from: new Map() };
          t.from.set(passageKey(p), p);
          targets.set(ref.join('.'), t);
        }
      }
    }
    const bridges = [...targets.values()].filter((t) => t.from.size > 1).sort((a, b) => b.from.size - a.from.size);
    return { passages, verses, lessonText, tsk, bookCount, gloss, keys, topics, topicVerses, internal, bridges };
  }, [days, books]);

  const bridgePassages = model.bridges.map((t) => ({ bookIdx: t.entry.ref[0], chapter: t.entry.ref[1], verseStart: t.entry.ref[2], chapterEnd: t.entry.ref[1], verseEnd: t.entry.ref[3] }));
  const practiceLists = {
    cited: { label: 'Textos citados na lição', passages: model.passages, checked: true },
    ...(lists ? { support: { label: 'Versículos que mais sustentam a lição', passages: lists.support, checked: true }, paragraph: { label: 'Todos os textos encontrados para cada parágrafo', passages: lists.paragraph, checked: false } } : {}),
    bridges: { label: 'Textos-ponte (TSK)', passages: bridgePassages, checked: false },
  };
  const stats: [number, string][] = [[model.passages.length, 'textos bíblicos'], [model.verses.length, 'versículos'], [model.lessonText.split(/\s+/).filter(Boolean).length, 'palavras da lição'], [model.tsk, 'referências TSK']];
  return (
    <div className="grid gap-4">
      <Card title="Resumo" icon={<BarChart3 className="size-5" />}>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {stats.map(([n, label]) => (
            <div key={label} className="rounded-xl bg-surface-2 p-3 text-center">
              <div className="font-serif text-2xl font-semibold">{n.toLocaleString('pt-PT')}</div>
              <div className="text-sm text-muted">{label}</div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted">
          Livros: {[...model.bookCount.keys()].sort((a, b) => a - b).map((b) => `${books[b].name}${model.bookCount.get(b)! > 1 ? ` (${model.bookCount.get(b)})` : ''}`).join(', ')}.
        </p>
      </Card>

      <PracticeSection lists={practiceLists as never} ready={!!lists} />

      <Card
        title="Vídeos que citam os versículos de cada dia"
        icon={<PlaySquare className="size-5" />}
        subtitle="Para cada dia: os vídeos e pregações importados (transcrições do YouTube, AudioVerse, 3ABN, Amara, podcasts e Internet Archive) que citam versículos relacionados com a lição desse dia — os textos do dia (verde), os textos encontrados para os seus parágrafos (amarelo) e as referências TSK desses textos (azul) — com o texto de cada versículo e o momento do vídeo."
      >
        {days.map((d) => (
          <div key={d.id} className="mb-3">
            <h4 className="mb-1 text-sm font-semibold text-muted">{d.label} — {d.title}</h4>
            <DayVideos books={books} label={d.label} passages={d.passages} root={d.root} limit={days.length > 1 ? 3 : 6} moments={4} />
          </div>
        ))}
      </Card>

      <BibleReading days={days} books={books} rerun={rerun} onLists={setLists} />

      <Card title="Glossário da lição" icon={<Languages className="size-5" />} subtitle="Pessoas, lugares e conceitos mencionados no texto da lição, com o Dicionário Bíblico de Easton (português), ordenados pelo número de menções.">
        <p className="mb-2 text-sm">{model.gloss.length} termos encontrados.</p>
        <Chunked items={model.gloss} render={(g) => <Entry key={g.entry.name} name={g.entry.name} badge={`${g.count}×`}><RefText text={g.entry.text} /></Entry>} />
      </Card>

      <Card title="Palavras-chave no hebraico e no grego" icon={<Languages className="size-5" />} subtitle="Palavras originais que aparecem nos textos desta lição muito mais do que no resto da Bíblia (peso = frequência na lição × raridade na Bíblia²; ficam de fora as palavras com mais de 1500 versículos, como artigos e preposições). Toque para ler o léxico e todas as ocorrências.">
        <div className="grid gap-1.5">
          {model.keys.map((s) => {
            const inLesson = s.verses.map(single);
            return (
              <Entry key={s.strong} name={`${s.gloss} · ${s.strong} (${s.strong.startsWith('H') ? 'hebraico' : 'grego'})`} badge={`${s.verses.length} na lição · ${s.global} na Bíblia`}>
                <TranslatedText text={s.text} cacheKey={s.strong} />
                <p className="mt-1 text-sm font-semibold">Nesta lição:</p>
                <Chips list={inLesson} books={books} max={30} />
                <PracticeButton passages={inLesson} label="Prática livre com estes versículos da lição" />
                <Occurrences strong={s.strong} item={s.verses[0]} />
              </Entry>
            );
          })}
        </div>
      </Card>

      <Card title="Temas recorrentes (Cadeia de Thompson)" icon={<Signpost className="size-5" />} subtitle="Temas do índice de Thompson que ligam vários textos da lição: o fio condutor da semana.">
        {!model.topics.length && <p className="text-sm text-muted">Sem temas.</p>}
        <div className="grid gap-1.5">
          {model.topics.slice(0, 40).map((t) => {
            const inTopic = model.topicVerses(t.entry.name).map(single);
            return (
              <Entry key={t.entry.name} name={t.entry.name} badge={`${t.count} versículos`}>
                {t.entry.html ? <RefText text="" html={t.entry.html} /> : <TranslatedText text={t.entry.text} cacheKey={`tcr:${t.entry.name}`} />}
                <p className="mt-1 text-sm font-semibold">Textos da lição neste tema:</p>
                <Chips list={inTopic} books={books} max={30} />
                <PracticeButton passages={inTopic} label="Prática livre com estes textos da lição" />
              </Entry>
            );
          })}
        </div>
      </Card>

      <Card title="Ligações entre os textos da lição" icon={<Link2 className="size-5" />} subtitle="Pares de textos desta lição que o TSK liga diretamente entre si: mostram como a lição constrói o seu argumento.">
        {model.internal.length ? (
          <>
            <ul className="grid gap-1.5">
              {model.internal.map(([a, b]) => (
                <li key={`${passageKey(a)}|${passageKey(b)}`} className="flex flex-wrap items-center gap-1.5 text-sm">
                  <Ref p={a} books={books} /> ↔ <Ref p={b} books={books} />
                </li>
              ))}
            </ul>
            <div className="mt-2"><PracticeButton passages={model.internal.flat()} label="Prática livre com estes textos" /></div>
          </>
        ) : (
          <p className="text-sm text-muted">O TSK não liga diretamente estes textos entre si.</p>
        )}
      </Card>

      <Card title="Textos-ponte" icon={<Milestone className="size-5" />} subtitle="Versículos fora da lição para onde apontam vários textos da lição ao mesmo tempo. São leituras complementares com grande probabilidade de iluminar o tema.">
        {!model.bridges.length && <p className="text-sm text-muted">Sem textos-ponte.</p>}
        <Chunked
          items={model.bridges}
          step={20}
          render={(t, i) => {
            const p = bridgePassages[model.bridges.indexOf(t)] ?? bridgePassages[i];
            return (
              <div key={t.entry.ref.join('.')} className="rounded-lg border border-border p-2 text-sm">
                <Ref p={p} books={books} />
                <span className="ml-1.5 rounded-full bg-accent/25 px-2 text-xs font-semibold">{t.from.size} textos</span>
                <span className="text-muted"> — {t.entry.text}</span>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-muted">Ligado a: {[...t.from.values()].map((q) => <Ref key={passageKey(q)} p={q} books={books} />)}</div>
              </div>
            );
          }}
        />
        {bridgePassages.length > 0 && <div className="mt-2"><PracticeButton passages={bridgePassages} label="Prática livre com todos os textos-ponte" /></div>}
      </Card>
    </div>
  );
}
