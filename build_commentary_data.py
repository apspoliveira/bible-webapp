"""Export the user's local commentary PDFs to per-document JSON files."""
import argparse
import json
import os
import re
import tempfile
from pathlib import Path

import pymupdf

import serve


OUTPUT_DIR = Path(__file__).resolve().parent / "data" / "commentary"


def export_document(book, path):
    stat = path.stat()
    index = serve.commentary_index(str(path), stat.st_mtime_ns, stat.st_size, book)
    entries = {} if book in serve.COMMENTARY_INTRODUCTIONS else serve.commentary_verses(
        str(path), stat.st_mtime_ns, stat.st_size, book
    )
    with pymupdf.open(path) as document:
        pages = [page.get_text().strip() for page in document]
    if len(pages) != index["pages"]:
        raise ValueError(f"Page count mismatch for {book}")
    if book not in serve.COMMENTARY_INTRODUCTIONS:
        if not index["chapters"] or set(index["chapters"]) != set(entries):
            raise ValueError(f"Missing chapter index or comments for {book}")
    return {"version": 1, "index": index, "entries": entries, "pages": pages}


def verse_statistics(book, entries):
    statistics = []
    for chapter, verses in entries.items():
        for verse, comments in verses.items():
            word_count = sum(
                len(re.findall(r"\S+", paragraph))
                for comment in comments
                for paragraph in comment.get("paragraphs", [])
            )
            statistics.append({
                "book": book,
                "chapter": int(chapter),
                "verse": int(verse),
                "words": word_count,
                "comments": len(comments),
            })
    return statistics


def write_document(path, data):
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent,
                                         delete=False, newline="\n") as output:
            temporary = Path(output.name)
            json.dump(data, output, ensure_ascii=False, separators=(",", ":"))
        with temporary.open(encoding="utf-8") as source:
            restored = json.load(source)
        if restored != json.loads(json.dumps(data, ensure_ascii=False)):
            raise ValueError(f"JSON verification failed for {path.name}")
        os.replace(temporary, path)
    finally:
        if temporary is not None and temporary.exists():
            temporary.unlink()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--force", action="store_true", help="replace existing exported files")
    args = parser.parse_args()
    missing = [name for name in set(serve.COMMENTARY_FILES.values())
               if not (serve.COMMENTARY_DIR / name).is_file()]
    if missing:
        parser.error("PDFs not found: " + ", ".join(sorted(missing)))
    existing = [book for book in serve.COMMENTARY_FILES
                if (OUTPUT_DIR / f"{book}.json").exists()]
    if existing and not args.force:
        parser.error("Exported files already exist; use --force to replace them")
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    empty_pages = 0
    verse_stats = []
    for book, name in serve.COMMENTARY_FILES.items():
        data = export_document(book, serve.COMMENTARY_DIR / name)
        write_document(OUTPUT_DIR / f"{book}.json", data)
        verse_stats.extend(verse_statistics(book, data["entries"]))
        empty = sum(not page for page in data["pages"])
        empty_pages += empty
        print(f"{book}: {data['index']['pages']} pages, {empty} without extractable text", flush=True)
    book_order = {
        book: index for index, book in enumerate(
            book for book in serve.COMMENTARY_FILES if book not in serve.COMMENTARY_INTRODUCTIONS
        )
    }
    verse_stats.sort(key=lambda item: (
        -item["words"], -item["comments"], book_order[item["book"]],
        item["chapter"], item["verse"],
    ))
    stats_data = {
        "version": 1,
        "metric": "whitespace-word-count",
        "verses": verse_stats,
    }
    write_document(OUTPUT_DIR / "verse-stats.json", stats_data)
    print(f"Exported {len(serve.COMMENTARY_FILES)} documents; {empty_pages} pages without extractable text.")
    print(f"Indexed commentary for {len(verse_stats)} Bible verses.")


if __name__ == "__main__":
    main()
