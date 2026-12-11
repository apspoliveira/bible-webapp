#!/usr/bin/env python3
"""The answer key for measuring the verse suggestions: paragraphs of every
study book of the library that cite two or more Bible passages (magazines,
transcripts, literature, ssnet pages, …).

Each paragraph keeps its text without the references, its cited passages and
one of them chosen to be hidden. Books are split in two halves by a hash of
their id: "dev" to tune the methods, "test" to measure them at the end (a
book's paragraphs are all on one side, so nothing is tuned on the test).

  PYTHONPATH=scripts .venv/bin/python scripts/verse_eval_data.py OUT_DIR [--per-group 1500]
      -> OUT_DIR/dev.json, OUT_DIR/test.json, OUT_DIR/exclude.json ({book, line} of both)

Read by eval_verse_suggestions.js (--sample) and verse_embeddings.py.
"""

import argparse
from collections import defaultdict
import hashlib
import json
from pathlib import Path
import random
import re

ROOT = Path(__file__).resolve().parent.parent
LIBRARY = ROOT / "data" / "study-books"

# the same as eval_verse_suggestions.js stripRefs
REF = re.compile(r"\(?\b(?:[1-3]\s?)?[A-ZÀ-Ý][a-zà-ÿ]+\.?\s+\d{1,3}\s?[:.,]\s?\d{1,3}(?:\s?[-–]\s?\d{1,3})?"
                 r"(?:\s?[;,]\s?(?:\d{1,3}\s?:\s?)?\d{1,3}(?:\s?[-–]\s?\d{1,3})?)*\)?")


def strip_refs(text):
    return re.sub(r"\s+", " ", re.sub(r"\(\s*\)", " ", REF.sub(" ", text))).strip()


def passages(verses):
    out = []
    for b, c, v in sorted(verses):
        last = out[-1] if out else None
        if last and last["b"] == b and last["c"] == c and v <= last["end"] + 1:
            last["end"] = max(last["end"], v)
        else:
            out.append({"b": b, "c": c, "start": v, "end": v})
    return out


def collection_of(path):
    parts = path.relative_to(LIBRARY).parts
    return parts[0] if len(parts) > 1 else "outros"


def split_of(book_id):
    return "dev" if hashlib.md5(book_id.encode()).digest()[0] % 2 == 0 else "test"


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("out", type=Path)
    parser.add_argument("--per-group", type=int, default=1500, help="parágrafos por língua e metade")
    parser.add_argument("--per-book", type=int, default=4, help="no máximo N parágrafos de cada livro")
    args = parser.parse_args()
    rng = random.Random(20261211)
    pools = defaultdict(list)   # (split, language, collection) -> items
    seen = set()
    for path in sorted(LIBRARY.rglob("*.json")):
        if path.name.endswith(".cache.json") or path.parent == LIBRARY:
            continue
        try:
            book = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        if not isinstance(book, dict) or book.get("language") not in ("por", "eng") or \
                not isinstance(book.get("references"), dict) or not isinstance(book.get("lines"), list):
            continue
        by_line = defaultdict(list)
        for key, lines in book["references"].items():
            parts = key.split(".")
            if len(parts) != 3 or not all(p.isdigit() for p in parts):
                continue
            for line in lines if isinstance(lines, list) else []:
                if isinstance(line, int):
                    by_line[line].append(tuple(map(int, parts)))
        candidates = []
        for line, verses in by_line.items():
            if not 0 <= line < len(book["lines"]):
                continue
            text = strip_refs(str(book["lines"][line]))
            ps = passages(verses)
            if len(text.split()) < 30 or not 2 <= len(ps) <= 12:
                continue
            digest = hashlib.blake2b(text.encode(), digest_size=8).digest()
            if digest in seen:   # the same paragraph in two books: once
                continue
            seen.add(digest)
            candidates.append({"book": book.get("id") or path.stem, "line": line, "language": book["language"],
                               "collection": collection_of(path), "text": text, "passages": ps})
        rng.shuffle(candidates)
        for item in candidates[:args.per_book]:
            pools[(split_of(item["book"]), item["language"], item["collection"])].append(item)

    args.out.mkdir(parents=True, exist_ok=True)
    exclude = []
    for split in ("dev", "test"):
        sample = []
        for language in ("por", "eng"):
            groups = {c: items for (s, l, c), items in pools.items() if s == split and l == language}
            for items in groups.values():
                rng.shuffle(items)
            # round-robin over the collections, so the big ones do not drown the others
            chosen, depth = [], 0
            while len(chosen) < args.per_group and any(depth < len(items) for items in groups.values()):
                for items in groups.values():
                    if depth < len(items) and len(chosen) < args.per_group:
                        chosen.append(items[depth])
                depth += 1
            for item in chosen:
                item["hidden"] = rng.randrange(len(item["passages"]))
            sample += chosen
            counts = defaultdict(int)
            for item in chosen:
                counts[item["collection"]] += 1
            print(f"{split} {language}: {len(chosen)} {dict(counts)}")
        (args.out / f"{split}.json").write_text(json.dumps(sample, ensure_ascii=False), encoding="utf-8")
        exclude += [{"book": i["book"], "line": i["line"]} for i in sample]
    (args.out / "exclude.json").write_text(json.dumps(exclude), encoding="utf-8")


if __name__ == "__main__":
    main()
