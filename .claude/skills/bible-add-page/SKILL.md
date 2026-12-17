---
name: bible-add-page
description: "Use when adding, moving, renaming or removing a page of the React app (frontend/), or changing its menu entry, URL, breadcrumbs or 'Veja também' links. Single source of truth is frontend/src/lib/routes.ts."
---

# Pages, URLs and navigation

Current map: `docs/arquitetura-atual.md` (written before the URL grouping; the grouped URLs below are current).

## URL scheme

`/` home · `/estudar` (hub) · `/estudar/{biblia,passagem,licao,comentario,comentario/completo,comentario/mais-comentados,referencias,referencias/completas,marcar,marcar/ranking}` · `/temas`, `/temas/cadeia-thompson` · `/praticar`, `/praticar/maratona-tsk`, `/praticar/listas-de-versiculos` · `/biblioteca` (+ `?collection=`), `/biblioteca/ler`. Lowercase, hyphens, the path mirrors the menu area. Not yet done: collections as `/biblioteca/<colecao>`.

## To add a page

1. Page component in `frontend/src/pages/`, wrapped in `<Page>` and `<PageHeader title=… />` (they add breadcrumbs, "Veja também" and the footer map by themselves).
2. Route in `frontend/src/main.tsx` (lazy import + `page(<X />)`).
3. Menu entry in `NAV_GROUPS` in `frontend/src/lib/routes.ts` (title, one-line description, `to`, icon, keywords). Home tiles, the command palette, sidebar, tab bar and footer read it.
4. If it replaces an old `.html` page: add it to `LEGACY_TO_ROUTE` and `NATIVE_ROUTES`; if it is still legacy (iframe) add it to `LEGACY_PAGES`/`LEGACY_ALSO` in `pages/legacy-page.tsx`.
5. If its URL sits under another page's, add it to `PARENT_OF` (breadcrumbs) and `RELATED` (2–3 "Veja também" links) in `routes.ts`.
6. If you rename a URL: keep the old one working in `OLD_ROUTES` (redirect that keeps the query), update hard-coded links (`grep` the old path in `frontend/src`, `src/js`), bump `sw.js` `CACHE_NAME`, rebuild (`bible-run-and-check`).

## Rules from the content/architecture work

- Menu: at most 4–7 top entries; a group with 20+ items needs another level. Rankings live next to the page they depend on.
- Every page is reachable from the menu or from "Veja também"; no orphans.
- Texts: say what the page does with a verb; no jargon (TSK, `.md`) without a plain explanation. See `docs/copy-editing.md`.
- Pages inside an iframe (legacy) do not get breadcrumbs or footer.
