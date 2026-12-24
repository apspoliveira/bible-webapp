import { Command } from 'cmdk';
import { Dialog as D } from 'radix-ui';
import { BookOpen, Library, MessageSquareQuote, Moon, NotebookPen, Search, Sun, X } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { loadGroups, type BibleBook } from '@/lib/legacy';
import { searchTitles, type TitleHit } from '@/lib/library';
import { BACKUP, HOME, NAV_GROUPS } from '@/lib/routes';
import { useTheme } from '@/lib/theme';
import { normalize } from '@/lib/utils';
import { Kbd } from '@/components/ui/kbd';

const PaletteContext = createContext<{ open: (query?: string) => void } | null>(null);

export function usePalette() {
  const ctx = useContext(PaletteContext);
  if (!ctx) throw new Error('usePalette must be used inside CommandPaletteProvider');
  return ctx;
}

interface Passage {
  bookIdx: number;
  book: BibleBook;
  chapter: number;
  verse: number | null;
}

/** Reads "João 3:16", "1 Co 13", "sl 23.1" against the ACF book names. */
function parsePassage(query: string, books: BibleBook[]): Passage | null {
  const match = query.trim().match(/^(\d?\s*[^\d:.,]+?)\s*(\d{1,3})(?:\s*[:.,]\s*(\d{1,3}))?$/u);
  if (!match) return null;
  const wanted = normalize(match[1]).replace(/\s+/g, '');
  if (!wanted) return null;
  const exact = books.findIndex((b) => b.abbrev === match[1].trim().toLocaleLowerCase('pt'));
  const byName = (pred: (name: string, abbrev: string) => boolean) =>
    books.findIndex((b) => pred(normalize(b.name).replace(/\s+/g, ''), normalize(b.abbrev)));
  let bookIdx = exact;
  if (bookIdx < 0) bookIdx = byName((name, abbrev) => name === wanted || abbrev === wanted);
  if (bookIdx < 0) bookIdx = byName((name) => name.startsWith(wanted));
  if (bookIdx < 0) return null;
  const book = books[bookIdx];
  const chapter = Number(match[2]);
  const verse = match[3] ? Number(match[3]) : null;
  const verses = book.chapters[chapter - 1];
  if (!verses || (verse !== null && (verse < 1 || verse > verses.length))) return null;
  return { bookIdx, book, chapter, verse };
}

export function CommandPaletteProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [books, setBooks] = useState<BibleBook[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const navigate = useNavigate();
  const { theme, toggle } = useTheme();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.key === 'k' || event.key === 'K') && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener('keydown', onKey);
    // Embedded legacy pages forward Ctrl+K here (see app-shell.js).
    const onMessage = (event: MessageEvent) => {
      if (event.origin === window.location.origin && event.data?.type === 'biblia:palette') setOpen(true);
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('message', onMessage);
    };
  }, []);

  // Book names are only needed for passage lookup: load them on first open.
  useEffect(() => {
    if (!open || books) return;
    let active = true;
    setLoadError(null);
    loadGroups(['bible', 'commentaryBooks'])
      .then(() => {
        if (active && window.BIBLE_PT) setBooks(window.BIBLE_PT);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error.message : 'Erro ao carregar os dados bíblicos.');
      });
    return () => { active = false; };
  }, [open, books, retry]);

  const [titles, setTitles] = useState<TitleHit[]>([]);
  useEffect(() => {
    let active = true;
    if (!open || search.trim().length < 3) {
      setTitles([]);
      return;
    }
    const timer = setTimeout(() => {
      searchTitles(search).then((found) => active && setTitles(found));
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, search]);

  const passage = useMemo(() => (books ? parsePassage(search, books) : null), [search, books]);

  const go = useCallback(
    (to: string) => {
      setOpen(false);
      setSearch('');
      navigate(to);
    },
    [navigate],
  );

  const passageLabel = passage
    ? `${passage.book.name} ${passage.chapter}${passage.verse ? ':' + passage.verse : ''}`
    : '';
  const commentaryId = passage ? window.COMMENTARY_BOOK_IDS?.[passage.bookIdx] : undefined;

  const item =
    'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-foreground data-[selected=true]:bg-primary-soft data-[selected=true]:text-primary [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted data-[selected=true]:[&_svg]:text-primary';
  const group =
    '[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-sm [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted';

  return (
    <PaletteContext.Provider
      value={{
        open: (query?: string) => {
          if (typeof query === 'string') setSearch(query);
          setOpen(true);
        },
      }}
    >
      {children}
      <D.Root open={open} onOpenChange={setOpen}>
        <D.Portal>
          <D.Overlay className="fixed inset-0 z-50 bg-[#0b1020]/40 backdrop-blur-[2px] data-[state=open]:animate-[fade-in_120ms_ease-out]" />
          <D.Content className="fixed left-1/2 top-[10vh] z-50 w-[calc(100vw-1.5rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl shadow-black/25 focus:outline-2 focus:outline-transparent data-[state=open]:animate-[pop-in_140ms_ease-out]">
            <D.Title className="sr-only">Pesquisar</D.Title>
            <D.Description className="sr-only">
              Escreva o nome de uma ferramenta ou uma passagem, por exemplo João 3:16.
            </D.Description>
            <Command loop label="Pesquisar ferramentas e passagens">
              <div className="flex items-center gap-3 border-b border-border px-4">
                <Search className="size-4 shrink-0 text-muted" aria-hidden />
                <Command.Input
                  value={search}
                  onValueChange={setSearch}
                  placeholder="Passagem, ferramenta ou título da biblioteca"
                  className="h-14 w-full bg-transparent text-base outline-2 outline-transparent placeholder:text-muted/80 sm:text-base"
                />
                <D.Close className="flex size-11 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-2" aria-label="Fechar pesquisa">
                  <X className="size-4 sm:hidden" aria-hidden />
                  <span className="hidden sm:block"><Kbd>Esc</Kbd></span>
                </D.Close>
              </div>
              {!books && (
                <div role="status" className="border-b border-border px-4 py-3 text-sm text-muted">
                  {loadError ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>Não foi possível carregar as passagens. Pode continuar a pesquisar ferramentas. {loadError}</span>
                      <button type="button" className="min-h-11 rounded-lg px-2 font-medium text-primary underline" onClick={() => setRetry((n) => n + 1)}>
                        Tentar novamente
                      </button>
                    </div>
                  ) : 'A carregar passagens bíblicas…'}
                </div>
              )}
              <Command.List className="max-h-[min(60vh,27.5rem)] overflow-y-auto p-2">
                <Command.Empty className="px-3 py-8 text-center text-sm text-muted">
                  Nada encontrado. Experimente o nome de um livro seguido do capítulo, como «Salmos 23».
                </Command.Empty>

                {passage && (
                  <Command.Group heading={passageLabel} className={group}>
                    <Command.Item
                      value={`${search} estudar ler passagem`}
                      onSelect={() => go(`/estudar/biblia?book=${passage.bookIdx}&chapter=${passage.chapter}` +
                        (passage.verse ? `&verse=${passage.verse}` : ''))}
                      className={item}
                    >
                      <BookOpen />
                      Estudar {passageLabel}
                    </Command.Item>
                    <Command.Item
                      value={`${search} tudo sobre pagina passagem`}
                      onSelect={() => go(`/estudar/passagem?book=${passage.bookIdx}&chapter=${passage.chapter}&verse=${passage.verse ?? 1}&pagina=1`)}
                      className={item}
                    >
                      <Library />
                      Tudo sobre {passage.book.name} {passage.chapter}:{passage.verse ?? 1} (comentário, livros, vídeos, redes)
                    </Command.Item>
                    <Command.Item
                      value={`${search} praticar passagem`}
                      onSelect={() =>
                        go(
                          `/praticar?book=${passage.bookIdx}&chapter=${passage.chapter}&verse=${passage.verse ?? 1}`,
                        )
                      }
                      className={item}
                    >
                      <NotebookPen />
                      Praticar {passageLabel}
                    </Command.Item>
                    {commentaryId && (
                      <Command.Item
                        value={`${search} comentario passagem`}
                        onSelect={() =>
                          go(
                            `/estudar/comentario?book=${encodeURIComponent(commentaryId)}&chapter=${passage.chapter}` +
                              (passage.verse ? `&verse=${passage.verse}` : ''),
                          )
                        }
                        className={item}
                      >
                        <MessageSquareQuote />
                        Ler o comentário de {passageLabel}
                      </Command.Item>
                    )}
                  </Command.Group>
                )}

                {[{ label: 'Geral', items: [HOME, BACKUP] }, ...NAV_GROUPS].map((g) => (
                  <Command.Group key={g.label} heading={g.label} className={group}>
                    {g.items.map((it) => (
                      <Command.Item
                        key={it.to}
                        value={`${it.title} ${it.description} ${it.keywords ?? ''} ${normalize(`${it.title} ${it.description} ${it.keywords ?? ''}`)}`}
                        onSelect={() => go(it.to)}
                        className={item}
                      >
                        <it.icon />
                        <span className="flex-1 truncate">{it.title}</span>
                        <span className="hidden truncate text-sm text-muted sm:block">{it.description}</span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                ))}

                {titles.length > 0 && (
                  <Command.Group heading="Na biblioteca" className={group}>
                    {titles.map((t) => (
                      // the query is part of the value so that cmdk's own filter keeps these rows
                      <Command.Item key={t.id} value={`${search} ${t.id}`} onSelect={() => go(t.to)} className={item}>
                        <Library />
                        <span className="flex-1 truncate">{t.title}</span>
                        <span className="hidden max-w-48 truncate text-sm text-muted sm:block">{t.detail}</span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}

                <Command.Group heading="Aparência" className={group}>
                  <Command.Item
                    value="tema modo escuro claro aparencia"
                    onSelect={() => {
                      toggle();
                      setOpen(false);
                    }}
                    className={item}
                  >
                    {theme === 'dark' ? <Sun /> : <Moon />}
                    {theme === 'dark' ? 'Mudar para modo claro' : 'Mudar para modo escuro'}
                  </Command.Item>
                </Command.Group>
              </Command.List>
            </Command>
          </D.Content>
        </D.Portal>
      </D.Root>
    </PaletteContext.Provider>
  );
}

