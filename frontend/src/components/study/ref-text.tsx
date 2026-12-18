import { createContext, useContext, useEffect, useMemo, useState, type ComponentProps } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { sanitizeHtml } from '@/lib/sanitize';
import { looksEnglish, translatePieces } from '@/lib/translate';

/** Link target of a Bible reference found in a text («book.chapter.verse.endVerse»). */
export const studyHref = (ref: string) => `/estudar/estudo?ref=${encodeURIComponent(ref)}`;

/**
 * Where a reference found inside the study leads. By default to the study page of that passage; a host (the side
 * panel of the Bible page) provides its own, to open the passage inside itself.
 */
export const StudyNavContext = createContext<((ref: string) => void) | null>(null);

export function useStudyNav(): (ref: string) => void {
  const host = useContext(StudyNavContext);
  const navigate = useNavigate();
  return host ?? ((ref) => navigate(studyHref(ref)));
}

/** A link to the study of a passage («book.chapter.verse[.endVerse]»). */
export function StudyLink({ to, onClick, ...props }: Omit<ComponentProps<typeof Link>, 'to'> & { to: string }) {
  const host = useContext(StudyNavContext);
  return (
    <Link
      {...props}
      to={studyHref(to)}
      onClick={(event) => {
        onClick?.(event);
        if (host && !event.defaultPrevented) {
          event.preventDefault();
          host(to);
        }
      }}
    />
  );
}

/** Text in which the Bible references (João 3:16) are links to the study of that passage. */
export function RefText({ text, html: given, portuguese = false, className }: { text: string; html?: string; portuguese?: boolean; className?: string }) {
  const go = useStudyNav();
  const html = useMemo(() => {
    if (given) return sanitizeHtml(given);
    const refs = window.BibleRefs as { linkify(t: string): string; linkifyPortuguese?(t: string): string } | undefined;
    const linked = (portuguese && refs?.linkifyPortuguese ? refs.linkifyPortuguese(text) : refs?.linkify(text)) ?? null;
    return linked == null ? null : sanitizeHtml(linked);
  }, [text, given, portuguese]);
  if (html == null) return <div className={className} style={{ whiteSpace: 'pre-line' }}>{text}</div>;
  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- delegated click on real <a> links; keyboard users activate the links themselves
    <div
      className={className}
      style={{ whiteSpace: 'pre-line' }}
      onClick={(event) => {
        const a = (event.target as HTMLElement).closest<HTMLAnchorElement>('a.ref');
        if (!a?.dataset.ref) return;
        event.preventDefault();
        go(a.dataset.ref);
      }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/**
 * An English resource shown in Portuguese: the cached translation at once, otherwise translated as the text
 * appears (one request at a time). «Ver original» switches back to the English.
 */
export function TranslatedText({ text, cacheKey }: { text: string; cacheKey?: string }) {
  const english = useMemo(() => looksEnglish(text), [text]);
  const cached = cacheKey ? window.BdbTranslate?.getCached(cacheKey) ?? null : null;
  const [translated, setTranslated] = useState<string | null>(cached);
  const [error, setError] = useState(false);
  const [original, setOriginal] = useState(false);

  useEffect(() => {
    const translate = window.LocalTranslation?.translateText;
    if (!english || translated || !translate) return;
    let alive = true;
    translatePieces(text, (piece) => translate(piece)).then(
      (result) => alive && setTranslated(result),
      () => alive && setError(true),
    );
    return () => {
      alive = false;
    };
  }, [english, text, translated]);

  const showing = !original && translated ? translated : text;
  return (
    <div>
      <RefText text={showing} />
      {english && translated && (
        <Button variant="ghost" size="sm" onClick={() => setOriginal((v) => !v)}>
          {original ? 'Ver tradução automática' : 'Ver original'}
        </Button>
      )}
      {english && !translated && !error && <p className="text-sm text-muted">A traduzir…</p>}
      {english && error && <p className="text-sm text-muted">Tradução indisponível; texto em inglês.</p>}
    </div>
  );
}
