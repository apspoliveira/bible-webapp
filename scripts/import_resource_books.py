#!/usr/bin/env python3
"""Import locally downloaded Adventist Family Ministries Resource Book PDFs."""

import argparse
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import unicodedata

from study_book_paths import book_path

HERE = Path(__file__).resolve().parent
YEARS = tuple(range(2021, 2028))
TITLES = {
    2021: "Unity in Community",
    2022: "Family Resilience",
    2023: "Families and Mental Health",
    2024: "Understanding Diverse Families",
    2025: "Celebrate Creation: Marriage, Family, and the Sabbath",
    2026: "Family, Faith, and Focus in a Digital World",
    2027: "See Him, Show Him, Share Him: It Starts with the Family",
}
SOURCE_URL = "https://family.adventist.org/resources/resource-book/{year}rb/"
OUTPUT_DIR = HERE / "data" / "study-books"
MANIFEST_PATH = OUTPUT_DIR / "resource-books.json"


def identify_pdf(path):
    normalized = unicodedata.normalize("NFKD", path.stem.casefold())
    normalized = "".join(char for char in normalized if not unicodedata.combining(char))
    tokens = set(re.findall(r"[a-z0-9]+", normalized))
    year_match = re.search(r"20(?:21|22|23|24|25|26|27)", normalized)
    if not year_match:
        return None

    if tokens.intersection({"por", "portuguese", "portugues", "pt", "pr"}):
        language = "por"
    elif tokens.intersection({"eng", "english", "en"}):
        language = "eng"
    else:
        raise ValueError(f"Indique o idioma no nome do PDF: {path.name} (por ou eng).")
    return int(year_match.group()), language


def select_editions(paths):
    candidates = {}
    for path in paths:
        identified = identify_pdf(path)
        if identified is None:
            continue
        year, language = identified
        year_candidates = candidates.setdefault(year, {})
        if language in year_candidates:
            raise ValueError(
                f"Há mais de um PDF para {year} ({language}): "
                f"{year_candidates[language].name} e {path.name}."
            )
        year_candidates[language] = path

    selected = {}
    for year in YEARS:
        year_candidates = candidates.get(year, {})
        path = year_candidates.get("por") or year_candidates.get("eng")
        if path:
            selected[year] = (path, "por" if "por" in year_candidates else "eng")
    return selected


def read_manifest():
    if not MANIFEST_PATH.exists():
        return []
    with MANIFEST_PATH.open(encoding="utf-8") as source:
        manifest = json.load(source)
    if not isinstance(manifest, dict) or manifest.get("version") != 1 or not isinstance(manifest.get("books"), list):
        raise ValueError(f"Catálogo local inválido: {MANIFEST_PATH}")
    seen = set()
    for book in manifest["books"]:
        if (not isinstance(book, dict) or
                not isinstance(book.get("id"), str) or
                not re.fullmatch(r"resource-book-202[1-7]", book["id"]) or
                not isinstance(book.get("title"), str) or book.get("language") not in ("eng", "por") or
                book["id"] in seen):
            raise ValueError(f"Catálogo local inválido: {MANIFEST_PATH}")
        seen.add(book["id"])
    return manifest["books"]


def write_manifest(books):
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    temporary = MANIFEST_PATH.with_suffix(".json.tmp")
    with temporary.open("w", encoding="utf-8", newline="\n") as output:
        json.dump({"version": 1, "books": books}, output, ensure_ascii=False)
    os.replace(temporary, MANIFEST_PATH)


def import_editions(selected):
    from extract_study_pdf import extract_pdf

    node = shutil.which("node")
    if not node:
        raise RuntimeError("Node.js não está disponível no PATH.")

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    books = read_manifest()
    existing = {book.get("id") for book in books if isinstance(book, dict)}
    imported = []
    for year, (pdf_path, language) in selected.items():
        book_id = f"resource-book-{year}"
        output_path = book_path(book_id, base=OUTPUT_DIR)
        if book_id in existing:
            if output_path.is_file():
                continue
            raise FileNotFoundError(f"O catálogo indica {year}, mas o JSON local não existe.")
        if output_path.exists():
            raise FileExistsError(f"O livro {year} já foi importado; não será substituído.")
        title = f"Family Ministries Resource Book {year} — {TITLES[year]}"
        extracted = extract_pdf(pdf_path, language)
        with tempfile.TemporaryDirectory(prefix="resource-book-") as temporary_dir:
            source_path = Path(temporary_dir) / "extracted.json"
            source_path.write_text(json.dumps(extracted, ensure_ascii=False), encoding="utf-8")
            subprocess.run(
                [node, str(HERE / "build_study_book.js"), "--pdf", book_id, str(source_path), title, str(output_path)],
                cwd=HERE,
                check=True,
            )

        entry = {
            "id": book_id,
            "title": title,
            "language": language,
            "source": SOURCE_URL.format(year=year),
        }
        books.append(entry)
        write_manifest(books)
        imported.append(entry)
    return imported


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "pdf_directory",
        type=Path,
        help="pasta com PDFs oficiais; o nome deve conter o ano e por/portuguese ou eng/english",
    )
    args = parser.parse_args()
    if not args.pdf_directory.is_dir():
        parser.error(f"Pasta de PDFs não encontrada: {args.pdf_directory}")

    try:
        selected = select_editions(args.pdf_directory.glob("*.pdf"))
        if not selected:
            parser.error("Não foram encontrados PDFs de Resource Books de 2021 a 2027.")
        imported = import_editions(selected)
    except (OSError, RuntimeError, ValueError, subprocess.CalledProcessError) as error:
        parser.error(str(error))

    for book in imported:
        print(f"Importado: {book['title']} ({book['language']})")
    imported_years = {
        int(book["id"].rsplit("-", 1)[1])
        for book in read_manifest()
        if isinstance(book, dict) and re.fullmatch(r"resource-book-202[1-7]", book.get("id", ""))
    }
    missing = [year for year in YEARS if year not in imported_years]
    if missing:
        print("PDFs não encontrados para os anos: " + ", ".join(map(str, missing)))
        raise SystemExit(1)


if __name__ == "__main__":
    main()
