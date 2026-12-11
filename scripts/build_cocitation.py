#!/usr/bin/env python3
"""Verses cited together in the library's paragraphs: a cross-reference
network drawn from the Adventist literature already imported.

For every paragraph of every study book (magazines, transcripts, ...) the
verses it cites are read from the book's "references"; two verses from
different chapters cited in the same paragraph are counted as a pair (a
paragraph repeated in several books counts once). Each verse keeps its 40
strongest partners, scored by cosine: pairs / sqrt(citations of each).

  PYTHONPATH=scripts .venv/bin/python scripts/build_cocitation.py
      -> data/models/cocitation.json  {"b.c.v": [["b.c.v", score, pairs], ...]}

--exclude sample.json leaves out paragraphs [{book, line}] (the evaluation's
answer key, so it is not measured against itself).
"""

import argparse
from collections import Counter, defaultdict
import hashlib
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIBRARY = ROOT / "data" / "study-books"
OUTPUT = ROOT / "data" / "models" / "cocitation.json"
MAX_VERSES = 24     # a paragraph citing more is a list, not an argument
KEEP = 40
MIN_PAIRS = 2


def paragraphs(exclude):
    seen = set()
    for path in sorted(LIBRARY.rglob("*.json")):
        try:
            book = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        if not isinstance(book, dict) or not isinstance(book.get("references"), dict) or not isinstance(book.get("lines"), list):
            continue
        by_line = defaultdict(set)
        for key, lines in book["references"].items():
            parts = key.split(".")
            if len(parts) != 3 or not all(p.isdigit() for p in parts):
                continue
            for line in lines if isinstance(lines, list) else []:
                if isinstance(line, int):
                    by_line[line].add(key)
        for line, verses in by_line.items():
            if (book.get("id"), line) in exclude or not 2 <= len(verses) <= MAX_VERSES:
                continue
            text = str(book["lines"][line]) if 0 <= line < len(book["lines"]) else ""
            digest = hashlib.blake2b(text.encode("utf-8"), digest_size=8).digest()
            if digest in seen:
                continue
            seen.add(digest)
            yield verses


def build(exclude=frozenset(), output=OUTPUT):
    citations = Counter()
    pairs = Counter()
    count = 0
    for verses in paragraphs(exclude):
        count += 1
        verses = sorted(verses)
        citations.update(verses)
        chapters = {v: v.rsplit(".", 1)[0] for v in verses}
        for i, a in enumerate(verses):
            for b in verses[i + 1:]:
                if chapters[a] != chapters[b]:
                    pairs[(a, b)] += 1
    partners = defaultdict(list)
    for (a, b), n in pairs.items():
        if n < MIN_PAIRS:
            continue
        score = n / math.sqrt(citations[a] * citations[b])
        partners[a].append((b, round(score, 4), n))
        partners[b].append((a, round(score, 4), n))
    table = {v: sorted(list_, key=lambda x: (-x[1], -x[2]))[:KEEP] for v, list_ in partners.items()}
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(table, separators=(",", ":")), encoding="utf-8")
    print(f"{count} parágrafos com 2+ versículos; {len(table)} versículos com parceiros -> {output}")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--exclude", type=Path, help="JSON [{book, line}] a deixar de fora")
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()
    exclude = set()
    if args.exclude:
        exclude = {(x["book"], x["line"]) for x in json.loads(args.exclude.read_text(encoding="utf-8"))}
    build(frozenset(exclude), args.output)


if __name__ == "__main__":
    main()
