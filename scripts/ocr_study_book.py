#!/usr/bin/env python3
"""Extract paragraph text from screenshots in one PDF, locally."""

import argparse
import csv
import io
import json
import os
from pathlib import Path
import subprocess

import pymupdf


def extract_region(page, rect, language, tessdata, executable):
    pix = page.get_pixmap(matrix=pymupdf.Matrix(2, 2), clip=rect, alpha=False)
    return recognize_png(pix.tobytes("png"), language, tessdata, executable)


def recognize_png(png, language, tessdata, executable):
    """Paragraphs Tesseract reads in one PNG image."""
    env = os.environ.copy()
    env["OMP_THREAD_LIMIT"] = "1"
    command = [executable, "stdin", "stdout", "-l", language, "--psm", "3"]
    if tessdata:
        command.extend(["--tessdata-dir", str(tessdata)])
    command.extend(["-c", "tessedit_create_tsv=1"])
    result = subprocess.run(
        command, input=png, stdout=subprocess.PIPE,
        stderr=subprocess.PIPE, check=True, env=env,
    )
    paragraphs = []
    current = None
    reader = csv.DictReader(
        io.StringIO(result.stdout.decode("utf-8")), delimiter="\t", quoting=csv.QUOTE_NONE
    )
    if reader.fieldnames != [
        "level", "page_num", "block_num", "par_num", "line_num", "word_num",
        "left", "top", "width", "height", "conf", "text",
    ]:
        raise ValueError(f"Tesseract returned invalid TSV for {language}")
    for row in reader:
        word = row["text"].strip()
        if not word:
            continue
        key = (row["block_num"], row["par_num"])
        if key != current:
            paragraphs.append([])
            current = key
        paragraphs[-1].append(word)
    return [" ".join(words) for words in paragraphs]


def extract_pdf(source, language, layout, tessdata, executable):
    pages = []
    with pymupdf.open(source) as document:
        for number, page in enumerate(document, 1):
            bounds = page.rect
            columns = [(0.03, 0.97)] if layout == "single" else [(0.03, 0.5), (0.5, 0.97)]
            paragraphs = []
            for left, right in columns:
                region = pymupdf.Rect(
                    bounds.x0 + bounds.width * left,
                    bounds.y0 + bounds.height * 0.08,
                    bounds.x0 + bounds.width * right,
                    bounds.y0 + bounds.height * 0.94,
                )
                paragraphs.extend(extract_region(page, region, language, tessdata, executable))
            pages.append(paragraphs)
            if number % 20 == 0:
                print(f"{source.name}: {number}/{len(document)}", flush=True)
    return pages


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--language", choices=["eng", "por"], default="eng")
    parser.add_argument("--layout", choices=["double", "single"], default="double")
    parser.add_argument("--tessdata", type=Path)
    parser.add_argument("--tesseract", default="tesseract")
    args = parser.parse_args()
    if args.output.exists():
        parser.error(f"Output already exists: {args.output}")
    pages = extract_pdf(args.source, args.language, args.layout, args.tessdata, args.tesseract)
    if not pages or not any(pages):
        raise ValueError(f"No text recognized in {args.source}")
    data = {"language": args.language, "layout": args.layout, "pages": pages}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("x", encoding="utf-8") as output:
        json.dump(data, output, ensure_ascii=False)
    print(f"{args.source.name}: {len(pages)} pages; {sum(not p for p in pages)} without text", flush=True)


if __name__ == "__main__":
    main()
