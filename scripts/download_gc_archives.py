#!/usr/bin/env python3
"""Import periodicals of the General Conference Archives into the study library.

documents.adventistarchives.org sits behind a bot check, so the PDFs come from
the copies the Internet Archive (Wayback Machine) keeps of them. The list of
those copies is read once from the Wayback CDX index and kept in
data/magazines/.wayback-gcarchives.txt ("original timestamp" per line).

Each PDF is downloaded, turned into a study-library JSON at once
(import_magazine_pdfs.import_issues) and deleted, so the disk only ever holds
the one being read. Issues already in magazines.json are skipped, so an
interrupted run goes on where it stopped.

Usage:
  PYTHONPATH=scripts .venv/bin/python scripts/download_gc_archives.py rh st
  PYTHONPATH=scripts .venv/bin/python scripts/download_gc_archives.py --list
"""

import argparse
from pathlib import Path
import re
import sys
import time
import urllib.error
import urllib.parse

from download_journal_pdfs import fetch, fetch_patiently
from import_magazine_pdfs import find_tesseract, import_issues, issue_id, read_manifest
from study_book_paths import book_path, STUDY_BOOK_DIR

ROOT = Path(__file__).resolve().parent.parent
INDEX = ROOT / "data" / "magazines" / ".wayback-gcarchives.txt"
WORK_DIR = ROOT / "data" / "magazines" / ".gcarchives-tmp"
CDX = "https://web.archive.org/cdx/search/cdx"
SITE = "documents.adventistarchives.org/"

# code -> (folder on the site, magazine name in the library)
COLLECTIONS = {
    "rh": ("periodicals/rh", "Review and Herald"),
    "st": ("periodicals/st", "Signs of the Times"),
    "pt": ("periodicals/pt", "Present Truth"),
    "min": ("periodicals/min", "Ministry"),
    "ssq": ("ssq", "Sabbath School Quarterly"),
    "gcb": ("periodicals/gcsessionbulletins", "General Conference Bulletin"),
    "yi": ("periodicals/yi", "Youth's Instructor"),  # its lessons are linked from ssnet.org's lesson archives
}

DATED = re.compile(r"^[a-z]+(\d{4})(\d{2})(\d{2})(?:-v(\d+))?(?:-(\w+))?$")


def read_index(path=INDEX):
    """{lowercase site path: (original url, latest timestamp)}."""
    best = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        parts = line.split()
        if len(parts) != 2:
            continue
        original, timestamp = parts
        key = re.sub(r"^https?://", "", original).replace(":80/", "/").split("?")[0].lower()
        if not key.endswith(".pdf"):
            continue
        if key not in best or timestamp > best[key][1]:
            best[key] = (original, timestamp)
    return best


def fetch_index(path=INDEX):
    """The CDX index of every PDF of the site, page by page (a single query times out)."""
    query = urllib.parse.urlencode([("url", SITE), ("matchType", "prefix"), ("filter", "mimetype:application/pdf"),
                                    ("filter", "statuscode:200"), ("fl", "original,timestamp")])
    pages = int(fetch_patiently(f"{CDX}?{query}&showNumPages=true").strip())
    lines = []
    for page in range(pages):
        lines.append(fetch_patiently(f"{CDX}?{query}&page={page}"))
        print(f"  índice do Internet Archive: página {page + 1}/{pages}")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("".join(lines), encoding="utf-8")


def file_stem(name):
    """'rh18501101-v01-01.pdf' -> '1850-11-01_Vol_01_No_01' (read as '1850 11 01 Vol 01 No 01')."""
    stem = Path(name).stem.lower()
    match = DATED.match(stem)
    if not match:
        return re.sub(r"^[a-z]+(?=\d)", "", stem)
    year, month, day, volume, number = match.groups()
    out = f"{year}-{month}-{day}"
    if volume:
        out += f"_Vol_{volume}"
    if number:
        out += f"_No_{number}" if volume else f"_{number}"
    return out


def issues_of(code, index):
    folder, _ = COLLECTIONS[code]
    prefix = SITE + folder + "/"
    return sorted((key, original, timestamp) for key, (original, timestamp) in index.items() if key.startswith(prefix))


def run(code, index, tesseract):
    folder, magazine = COLLECTIONS[code]
    known = {issue["id"] for issue in read_manifest()}
    items = issues_of(code, index)
    done = failed = 0
    print(f"== {magazine}: {len(items)} números no Internet Archive")
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    for position, (key, original, timestamp) in enumerate(items, 1):
        path = WORK_DIR / (file_stem(key.rsplit("/", 1)[1]) + ".pdf")
        book_id = issue_id(magazine, path)
        if book_id in known and book_path(book_id, base=STUDY_BOOK_DIR).is_file():
            continue
        try:
            data = fetch(f"https://web.archive.org/web/{timestamp}id_/{original}", binary=True, attempts=4)
            if not data.startswith(b"%PDF"):
                raise ValueError("a cópia não é um PDF")
            path.write_bytes(data)
            imported = import_issues([path], magazine, "eng", f"https://{key}", tesseract)
            done += len(imported)
            print(f"  [{position}/{len(items)}] {path.stem}: {imported[0]['articles'] if imported else 0} artigos")
        except (urllib.error.URLError, TimeoutError, ConnectionError, ValueError, OSError, RuntimeError) as error:
            failed += 1
            print(f"  [{position}/{len(items)}] {path.stem}: falhou ({error})")
            time.sleep(10)
        except Exception as error:  # a damaged PDF must not stop the whole collection
            failed += 1
            print(f"  [{position}/{len(items)}] {path.stem}: PDF inválido ({type(error).__name__}: {error})")
        finally:
            path.unlink(missing_ok=True)
        sys.stdout.flush()
    print(f"== {magazine}: {done} importados, {failed} falhados")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("collections", nargs="*", choices=sorted(COLLECTIONS), help="coleções a importar")
    parser.add_argument("--list", action="store_true", help="mostrar quantos números há de cada coleção")
    parser.add_argument("--refresh-index", action="store_true", help="voltar a ler o índice do Internet Archive")
    args = parser.parse_args()
    if args.refresh_index or not INDEX.is_file():
        fetch_index()
    index = read_index()
    if args.list or not args.collections:
        for code, (folder, magazine) in COLLECTIONS.items():
            print(f"{code:4} {magazine}: {len(issues_of(code, index))}")
        return
    tesseract = find_tesseract("eng")
    for code in args.collections:
        run(code, index, tesseract)


if __name__ == "__main__":
    main()
