---
name: bible-free-practice
description: "Use when changing free practice (prática livre) in this app: where its editors live, how a finished verse or practice is announced, and the shared chime. There are two separate editors."
---

# Free practice: two editors, one announcement

| Editor | Where it shows | Code |
|---|---|---|
| Free practice page and `.md` files | `/app/praticar` (React shell `components/practice/free-practice.tsx`) and legacy `index.html` | `src/js/fileapp.js` |
| Inline box under a "Prática livre" button | study panel, library reader, Sabbath School, Bíblia (all legacy pages, mostly inside the iframe) | `src/js/inline-practice.js`, buttons from `sabbath-school-study.js` (`practiceBtn`), `sabbath-school.js`, `study-library.js`, `bible-study.js` |

Both use `window.BibleAutocomplete` (`src/js/autocomplete.js`) for the typing logic. Single-verse "Praticar" is another editor (`app.js` / `verse-practice.tsx`) with its own "Versículo completo!" message.

## What the user is told

- A verse finished by typing: "✓ João 3:16 completo" + 2-note chime.
- The last verse: "✓ Prática concluída: todos os versículos estão completos." + 3-note chime. The inline box also shows it when a finished practice is opened again.
- **Before opening the box**: the "Prática livre" button carries a badge "✓ Prática concluída" when the saved practice of that list is complete (`InlinePractice.mark(button, lines)`, called where the button is created, so it only works when the verse list is known at that time; buttons given a function of passages are not marked).
- `fileapp.js` fires a cancelable `freepractice:verse-done` event; the React page turns it into a toast. With no listener it writes in the status line.
- Sound: `AC.chime(all)` in `autocomplete.js`, switched off by localStorage `freePracticeSound = off` ("Som ao concluir" checkbox on the practice page).

## Changing it

Edit both editors, not one. Saved text of an inline practice is in localStorage `sabbathSchool.inlinePractice.v1`, keyed by a hash of the verse lines (`hash` in `inline-practice.js`). Tests: `node tests/test_free_practice.js`, `tests/test_autocomplete_*.js`. Test in headless Chrome by calling `InlinePractice.toggle(button, lines, {})` on `biblia.html` and typing with `document.execCommand('insertText', …)`. Bump `?v=` of changed scripts and `sw.js` `CACHE_NAME`.
