#!/usr/bin/env python3
"""Remove what cites no Bible verse: video/audio transcripts and magazine/site articles (see verse_filter.py).

  PYTHONPATH=scripts .venv/bin/python scripts/prune_no_verses.py            # only count (dry run)
  PYTHONPATH=scripts .venv/bin/python scripts/prune_no_verses.py --apply    # delete and rebuild the catalogues

Transcripts: the .txt file, its study book and its entry in study-books/youtube.json (and in the platform's
catalog.json); their ids go to data/media/rejected.json / manual-skipped.json so they are not fetched again.
Articles: those without verses leave the issue files; an issue left empty is dropped, the others are rebuilt.
"""
import argparse
import glob
import json
import sys
from pathlib import Path

import article_queue as queue
import import_article_sites as sites
import import_youtube_channel as yt
import verse_filter
from study_book_paths import book_path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
CATALOG = DATA / "study-books" / "youtube.json"
REJECTED = DATA / "media" / "rejected.json"
SKIPPED = DATA / "youtube" / "manual-skipped.json"


def read(path, default):
    return json.loads(Path(path).read_text(encoding="utf-8")) if Path(path).exists() else default


def without_verses(files):
    bad = []
    for start in range(0, len(files), 300):
        chunk = files[start:start + 300]
        texts = [Path(f).read_text(encoding="utf-8", errors="replace") for f in chunk]
        bad += [f for f, n in zip(chunk, verse_filter.counts(texts)) if n < 1]
    return bad


def prune_transcripts(apply):
    youtube = without_verses(sorted(glob.glob(str(DATA / "youtube/transcripts/*/*.txt"))))
    media = without_verses(sorted(glob.glob(str(DATA / "media/*/transcripts/*/*.txt"))))
    print(f"transcrições sem versículos: YouTube {len(youtube)}, outras plataformas {len(media)}", flush=True)
    if not apply:
        return
    catalog = read(CATALOG, {"version": 1, "videos": []})
    drop, rejected, skipped = {}, set(read(REJECTED, [])), set(read(SKIPPED, []))
    for f in youtube:
        video_id = Path(f).stem[-11:]
        skipped.add(video_id)
        drop.update({v["id"]: v for v in catalog["videos"] if v.get("videoId") == video_id})
    by_platform = {}
    for f in media:
        path = Path(f)
        platform = path.relative_to(DATA / "media").parts[0]
        relative = path.relative_to(DATA / "media" / platform).as_posix()
        by_platform.setdefault(platform, set()).add(relative)
    for platform, relatives in by_platform.items():
        cat_path = DATA / "media" / platform / "catalog.json"
        cat = read(cat_path, None)
        if not cat:
            continue
        gone = [k for k, v in cat["items"].items() if v.get("transcript") in relatives]
        for key in gone:
            rejected.add(f"{platform}/{key}")
            drop.update({v["id"]: v for v in catalog["videos"] if v.get("platform") == platform and str(v.get("mediaId")) == str(key)})
            del cat["items"][key]
        cat.setdefault("noVerses", [])
        cat["noVerses"] = sorted(set(cat["noVerses"]) | set(gone))
        cat_path.write_text(json.dumps(cat, ensure_ascii=False, indent=1), encoding="utf-8")
    for book_id, item in drop.items():
        p = book_path(book_id, item)  # the folder depends on the item (channel, platform, source)
        if p.exists():
            p.unlink()
    catalog["videos"] = [v for v in catalog["videos"] if v["id"] not in drop]
    yt.write_json(CATALOG, catalog)  # keeps the catalogue's compact format
    yt.write_json(REJECTED, sorted(rejected))
    yt.write_json(SKIPPED, sorted(skipped))
    for f in youtube + media:
        Path(f).unlink(missing_ok=True)
    print(f"apagados {len(youtube) + len(media)} ficheiros e {len(drop)} livros de estudo", flush=True)


def prune_articles(apply):
    total = removed = dropped = rebuilt = 0
    for path in sorted(glob.glob(str(DATA / "articles/*/issues/*.json"))):
        issue = read(path, None)
        if not isinstance(issue, dict) or not isinstance(issue.get("articles"), list):
            continue
        articles = issue["articles"]
        texts = ["\n".join(a.get("paragraphs", [])) if isinstance(a.get("paragraphs"), list) else "" for a in articles]
        counts = verse_filter.counts(texts) if texts else []
        keep = [a for a, n in zip(articles, counts) if n >= 1]
        total += len(articles)
        removed += len(articles) - len(keep)
        if len(keep) == len(articles):
            continue
        site, key = Path(path).parent.parent.name, Path(path).stem
        if not apply:
            continue
        if not keep:
            sites.drop_book(site, key)
            dropped += 1
            continue
        issue["articles"] = keep
        sites.write_json(Path(path), issue)
        sites.build_books(site, [key])
        rebuilt += 1
    if apply:  # the queue is settled once, from what the issue files still hold
        kept = {a.get("url") for f in glob.glob(str(DATA / "articles/*/issues/*.json")) for a in (read(f, {}) or {}).get("articles", [])
                if isinstance(a, dict)}
        print(f"fila: {queue.reconcile(kept)} artigos marcados como removidos", flush=True)
    print(f"artigos: {total}, sem versículos {removed}; números apagados {dropped}, reconstruídos {rebuilt}", flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    prune_transcripts(args.apply)
    prune_articles(args.apply)
    if not args.apply:
        print("Simulação: nada foi apagado. Corra com --apply.")


if __name__ == "__main__":
    sys.exit(main())
