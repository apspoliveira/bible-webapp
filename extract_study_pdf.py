#!/usr/bin/env python3
"""Extract text blocks and chapter bookmarks from a local PDF."""

import argparse
import json
from pathlib import Path
import re
import unicodedata

import pymupdf


def extract_pdf(source, language):
    with pymupdf.open(source) as document:
        pages = []
        for page in document:
            paragraphs = []
            for block in page.get_text("blocks", sort=True):
                if block[6] != 0:
                    continue
                text = unicodedata.normalize("NFKC", block[4])
                text = re.sub(r"\s+", " ", text).strip()
                if text:
                    paragraphs.append(text)
            pages.append(paragraphs)
        bookmarks = [
            {"page": page, "title": title}
            for level, title, page in document.get_toc()
            if level <= 2 and 1 <= page <= len(pages) and title.strip()
        ]
    if not pages or not any(pages):
        raise ValueError(f"No extractable text in {source}")
    return {"language": language, "pages": pages, "bookmarks": bookmarks}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--language", choices=["eng", "por", "spa"], required=True)
    args = parser.parse_args()
    if args.output.exists():
        parser.error(f"Output already exists: {args.output}")
    data = extract_pdf(args.source, args.language)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("x", encoding="utf-8") as output:
        json.dump(data, output, ensure_ascii=False)
    print(
        f"{args.source.name}: {len(data['pages'])} pages, "
        f"{sum(not page for page in data['pages'])} without extractable text, "
        f"{len(data['bookmarks'])} bookmarks",
        flush=True,
    )


if __name__ == "__main__":
    main()
