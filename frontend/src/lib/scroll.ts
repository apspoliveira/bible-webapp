/** The scrolling region of the page is the shell's <main id="conteudo">; this is the only place that knows it. */
export const CONTENT_ID = 'conteudo';

export function scrollContentToTop() {
  document.getElementById(CONTENT_ID)?.scrollTo({ top: 0, behavior: 'smooth' });
}
