---
name: bible-import-content
description: "Use when importing or fixing library content in this Bible app: YouTube, AudioVerse, Internet Archive, Facebook, Instagram, articles, magazines. Covers where data lives, the keep-only-if-it-cites-verses rule, runner limits and how to reprocess saved items."
---

# Import content into the library

## Rule that never bends

Articles, video and audio transcripts and social posts are kept **only if their text cites at least one Bible verse** (`scripts/verse_filter.py`: `require` raises `NoVerses`, `count` returns the number). Any new importer calls it before writing. Items that fail go to a `no-verses.json` next to the platform catalogue so they are not fetched again.

## Where things live

- `data/media/<platform>/{catalog.json, progress.json, no-verses.json, transcripts/<account>/…txt}`: one folder per platform (audioverse, facebook, instagram, podcasts, 3abn, amara). YouTube stays in `data/youtube/`.
- `data/study-books/**`: one JSON per book/video/post with `references` (key `book.chapter.verse`, chapter and verse from 1, book from 0) and the catalogues (`youtube.json` lists every video/audio/post for the library page "Vídeos e áudios" and "Redes sociais").
- `data/library-themes`, `data/models/` (verse embeddings, co-citation): rebuilt by `scripts/build_library_themes.py`, `build_paragraph_index.py`, `build_cocitation.py` after big imports.

## Which script

- Transcripts from other platforms: `scripts/download_media_transcripts.py` (adapter per platform, writes the same catalogue format), then `scripts/import_youtube_transcripts.py --platform=<name>` to build the library items.
- YouTube: `download_youtube_transcripts.py`, `import_youtube_channel.py`, runner `transcript_runner.py`.
- Social: `facebook_capture.py` / `facebook_account.py` (+ `facebook_scrape.mjs`), `instagram_capture.py` / `instagram_account.py`; `social_lists.py`.
- Articles: `article_capture.py`, `article_runner.py`, `article_sites.json`, `import_article_sites.py`.
- The importer app (service `bible-importer`, port 8792; see bible-run-and-check) drives these from `importer/*.html`.

## Lessons already paid for

- **Facebook:** a post's own text ends at "Ver menos" / "See less"; what follows is the shared link's page (lesson lists, whole articles) and invented hundreds of verses. `facebook_capture.cut_after_caption` cuts it. If you see a post with hundreds of verses, check this first.
- **Parallelism:** 500 parallel `yt-dlp` inside the importer used 11 GB and saved nothing. Keep slots low and raise gradually (5, then 20, then 48). Facebook readers open one every `SPACING` seconds (15) and need free memory; the status line says why a page waits.
- **Reprocessing saved items:** read the transcript, cut/clean the text, call `instagram_capture.add_item(...)` (it re-checks verses, writes the transcript, rebuilds the library item); on `NoVerses` call `remember_rejected`, drop the catalogue entry, `forget(shortcode, platform)` and delete the transcript. Stop the importer first (`systemctl --user stop bible-importer`; a separate process writes the same catalogue) and start it again afterwards.
- 403 from Fast Company / Medium: ask the user to paste the text.

## After importing

Run `scripts/content_gaps.py` (see bible-content-gaps), and for large imports rebuild the verse index/co-citation (about 1.5 h on CPU) and evaluate with `scripts/eval_verse_suggestions.js`.
