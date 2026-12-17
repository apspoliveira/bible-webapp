---
name: bible-content-gaps
description: "Use to decide what content this Bible app should import next, or to measure library coverage per verse and per book (thin verses, verses without video or audio). Runs scripts/content_gaps.py."
---

# Where the library is thin

Run `.venv/bin/python scripts/content_gaps.py` (add `--json` for numbers). It counts, for each of the 31 102 verses, how many library items cite it, by kind of source (Vídeos e áudios, Redes sociais, Revistas, Espírito de Profecia, Escola Sabatina, Livros e outros), and prints the thinnest books and the books with least video/audio.

Reading it (measured 2026-12-17): coverage is 99.4 % (any item) and no chapter is empty, so **coverage is not the problem; depth is**. 2 228 verses have fewer than 5 items (Cânticos, 3 João, Obadias, 2 João, 1 Crónicas, Lamentações, 2 Crónicas, Naum) and about 43 % of verses have no video or audio.

How to use it:
1. Prefer importing for thin books and verses without video/audio over a 25th sermon on John 3:16.
2. Every item still passes the verse filter (see bible-import-content) and must cite the passage itself, not the page around it.
3. Prefer content that gives a short sentence to read in ten seconds (the app's direction: free verse practice with brief, soft readings).
4. Write the new numbers next to the old ones in `docs/estrategia-de-conteudo.md` after a big import.

The prioritisation (impact 40 %, fit 30 %, use 20 %, effort 10 %) and the 60/30/10 split are in `docs/estrategia-de-conteudo.md`.
