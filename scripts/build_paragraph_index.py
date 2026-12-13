#!/usr/bin/env python3
"""Meaning vectors of every paragraph of the library that cites Bible verses,
for "verses cited in similar paragraphs": a paragraph about the assurance of
salvation finds the paragraphs of magazines, sermons and books on the same
subject, and the verses their authors chose (verse_embeddings.Suggester).

  PYTHONPATH=scripts .venv/bin/python scripts/build_paragraph_index.py
      -> data/models/paragraphs.npy (float16, one row per paragraph)
         data/models/paragraphs.json ({"books": [...], "rows": [[book index, ["b.c.v", ...]], ...]})

A paragraph repeated in several books is kept once. Rebuild after big imports.
"""

import argparse
import hashlib
import json
from pathlib import Path
import time

import numpy as np

from verse_embeddings import Embedder, VECTOR_DIR

ROOT = Path(__file__).resolve().parent.parent
LIBRARY = ROOT / "data" / "study-books"
MAX_VERSES = 30


def library_paragraphs():
    seen = set()
    for path in sorted(LIBRARY.rglob("*.json")):
        if path.parent == LIBRARY or path.name.endswith(".cache.json"):
            continue
        try:
            book = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        if not isinstance(book, dict) or not isinstance(book.get("references"), dict) or not isinstance(book.get("lines"), list):
            continue
        by_line = {}
        for key, lines in book["references"].items():
            parts = key.split(".")
            if len(parts) != 3 or not all(p.isdigit() for p in parts):
                continue
            for line in lines if isinstance(lines, list) else []:
                if isinstance(line, int) and 0 <= line < len(book["lines"]):
                    by_line.setdefault(line, []).append(key)
        for line, verses in sorted(by_line.items()):
            text = str(book["lines"][line])
            if len(text.split()) < 15 or len(verses) > MAX_VERSES:
                continue
            digest = hashlib.blake2b(text.encode("utf-8"), digest_size=8).digest()
            if digest in seen:
                continue
            seen.add(digest)
            yield book.get("id") or path.stem, text, sorted(set(verses))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--threads", type=int, default=0)
    args = parser.parse_args()
    books, book_index, rows, texts = [], {}, [], []
    for book_id, text, verses in library_paragraphs():
        if book_id not in book_index:
            book_index[book_id] = len(books)
            books.append(book_id)
        rows.append([book_index[book_id], verses])
        texts.append(text)
    print(f"{len(texts)} parágrafos de {len(books)} livros", flush=True)
    embedder = Embedder(max_tokens=256, threads=args.threads)
    # partial work is kept (data/models/paragraphs.partial.npy), so a stopped run resumes
    partial = VECTOR_DIR / "paragraphs.partial.npy"
    digest = hashlib.blake2b("\n".join(texts).encode("utf-8"), digest_size=8).hexdigest()
    marker = VECTOR_DIR / "paragraphs.partial.txt"
    done = 0
    vectors = np.zeros((len(texts), 384), dtype=np.float16)
    if partial.is_file() and marker.is_file() and marker.read_text().split()[0] == digest:
        done = int(marker.read_text().split()[1])
        vectors[:done] = np.load(partial)[:done]
        print(f"  a retomar em {done}", flush=True)
    start = time.time()
    step = 2048
    for i in range(done, len(texts), step):
        vectors[i:i + step] = embedder.encode(texts[i:i + step], kind="query").astype(np.float16)
        done = min(i + step, len(texts))
        np.save(partial, vectors[:done])
        marker.write_text(f"{digest} {done}")
        print(f"  {done}/{len(texts)} ({time.time() - start:.0f} s)", flush=True)
    np.save(VECTOR_DIR / "paragraphs.npy", vectors)
    (VECTOR_DIR / "paragraphs.json").write_text(json.dumps({"books": books, "rows": rows}, separators=(",", ":")),
                                                encoding="utf-8")
    partial.unlink(missing_ok=True)
    marker.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
