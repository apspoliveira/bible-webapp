#!/usr/bin/env python3
"""A Bible course published as one PDF per lesson, as one book of the study
library: the lessons linked from a web page are downloaded, joined into a
single PDF (a bookmark per lesson, so each becomes a chapter), imported with
import_magazine_pdfs.py and deleted again.

  PYTHONPATH=scripts .venv/bin/python scripts/import_pdf_course.py \\
      https://nadyouthyoungadults.org/youth-ministry/momentum-engage/youth-discipleship/momentum-bible-studies/ \\
      --name "Momentum Bible Studies" --language eng
"""

import argparse
from pathlib import Path
import re
import tempfile
import time
import urllib.parse

import pymupdf

from download_journal_pdfs import fetch
from import_magazine_pdfs import find_tesseract, import_issues


def lesson_number(url):
    match = re.search(r"[_-](\d+)[_-]", urllib.parse.unquote(url.rsplit("/", 1)[-1]))
    return int(match.group(1)) if match else 0


DICTIONARY = Path("/usr/share/dict/words")
GLUED = re.compile(r"\b([A-Za-z]+?)(inthe|ofthe|the|of|and|for|in)\b")
SMALL = {"inthe": "in the", "ofthe": "of the"}


def unglue(name):
    """File names glue the small words to the word before ("Ministryinthe"):
    split them off unless the whole word is in the system dictionary."""
    words = {w.strip().lower() for w in DICTIONARY.read_text(errors="ignore").split()} if DICTIONARY.is_file() else set()

    def split(match):
        whole, head, tail = match.group(0), match.group(1), match.group(2)
        if whole.lower() in words or len(head) < 3 or (words and head.lower() not in words):
            return whole
        return f"{head} {SMALL.get(tail, tail)}"
    for _ in range(2):  # "Unityinthe Bodyof"
        name = GLUED.sub(split, name)
    return name


def lesson_title(url):
    name = urllib.parse.unquote(url.rsplit("/", 1)[-1]).rsplit(".", 1)[0]
    name = re.sub(r"^.*?[_-]\d+[_-]", "", name)                     # "Momentum-Bible-Study_10-" …
    name = re.sub(r"(?<=[a-z])(?=[A-Z])", " ", name.replace("-", " ").replace("_", " "))
    return unglue(re.sub(r"\s+", " ", name).strip())


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("page", help="página com as ligações para os PDFs das lições")
    parser.add_argument("--name", required=True, help="nome do curso na biblioteca")
    parser.add_argument("--language", choices=["eng", "por", "spa"], default="eng")
    parser.add_argument("--match", default=r"\.pdf$", help="expressão que os endereços dos PDFs têm de conter")
    args = parser.parse_args()

    page = fetch(args.page)
    links = []
    for href in re.findall(r'href="([^"]+)"', page):
        url = urllib.parse.urljoin(args.page, href)
        if re.search(args.match, url, re.I) and url not in links:
            links.append(url)
    links.sort(key=lambda url: (lesson_number(url), url))
    print(f"{len(links)} lições", flush=True)
    with tempfile.TemporaryDirectory(prefix="curso-") as folder:
        bound = pymupdf.open()
        toc = []
        for url in links:
            try:
                data = fetch(url, binary=True)
                lesson = pymupdf.open(stream=data, filetype="pdf")
            except Exception as error:  # one broken lesson must not stop the course
                print(f"  falhou {url}: {error}", flush=True)
                continue
            toc.append([1, lesson_title(url) or f"Lição {len(toc) + 1}", bound.page_count + 1])
            bound.insert_pdf(lesson)
            lesson.close()
            print(f"  {toc[-1][1]} ({bound.page_count} páginas)", flush=True)
            time.sleep(1)
        bound.set_toc(toc)
        path = Path(folder) / (re.sub(r"[^A-Za-z0-9]+", "_", args.name).strip("_") + ".pdf")
        bound.save(path)
        bound.close()
        imported = import_issues([path], args.name, args.language, args.page, find_tesseract(args.language))
        for issue in imported:
            print(f"Importado: {issue['title']} — {issue['articles']} capítulos")


if __name__ == "__main__":
    main()
