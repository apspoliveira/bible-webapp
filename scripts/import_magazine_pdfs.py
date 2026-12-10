#!/usr/bin/env python3
"""Import locally downloaded magazine PDFs (e.g. Elders' Digest) as study-library JSON.

Each PDF becomes one issue in data/study-books/<id>.json, and is listed in the
local catalogue data/study-books/magazines.json, served by serve.py at
/magazines and shown in study-library.html?collection=magazine.

Articles become sections: the PDF's own bookmarks are used when present;
otherwise article titles are detected from the largest text on each page.
"""

import argparse
import contextlib
import fcntl
from collections import Counter
import json
import os
from pathlib import Path
import re
import shutil
import statistics
import subprocess
import tempfile
import unicodedata

from study_book_paths import book_path, STUDY_BOOK_DIR

HERE = Path(__file__).resolve().parent
OUTPUT_DIR = STUDY_BOOK_DIR  # data/study-books (this script lives in scripts/)
MANIFEST_PATH = OUTPUT_DIR / "magazines.json"
ID_PATTERN = re.compile(r"magazine-[a-z0-9]+(?:-[a-z0-9]+)*")
HEADING_RATIO = 1.45
MAX_REPEATS = 3


def slugify(text):
    normalized = unicodedata.normalize("NFKD", text.casefold())
    normalized = "".join(char for char in normalized if not unicodedata.combining(char))
    return "-".join(re.findall(r"[a-z0-9]+", normalized))


def issue_label(path):
    """Readable issue name from a file name: 'ED_2025_Q1-web' -> 'ED 2025 Q1 web'."""
    return re.sub(r"\s+", " ", re.sub(r"[_\-.]+", " ", path.stem)).strip()


def issue_id(magazine, path):
    return "magazine-" + slugify(magazine) + "-" + slugify(path.stem)


def is_pull_quote(text):
    """Large-type sentences quoted inside an article, not its title."""
    return (re.search(r"[.!?]['\"’”]?$", text) is not None and re.search(r"[a-z]", text) is not None
            or len(text.split()) > 14)


def detect_article_bookmarks(document):
    """Guess article titles: per page, the line(s) set in the largest type.

    Text whose size is well above the document's body size counts as a
    heading; titles repeated on many pages (running headers, mastheads) are
    dropped.
    """
    sizes = Counter()
    candidates = []
    for page_number, page in enumerate(document, start=1):
        lines = []
        for block in page.get_text("dict", sort=True)["blocks"]:
            if block.get("type") != 0:
                continue
            for line in block["lines"]:
                text = "".join(span["text"] for span in line["spans"])
                text = re.sub(r"\s+", " ", unicodedata.normalize("NFKC", text)).strip()
                if not text:
                    continue
                size = max(round(span["size"], 1) for span in line["spans"])
                sizes[size] += len(text)
                lines.append((size, text))
        candidates.append((page_number, lines))
    if not sizes:
        return []
    body = statistics.median(sizes.elements())
    found = []
    for page_number, lines in candidates:
        headings = [(size, text) for size, text in lines
                    if size >= body * HEADING_RATIO and re.search(r"[^\W\d_]{2}", text)]
        if not headings:
            continue
        largest = max(size for size, _ in headings)
        title = " ".join(text for size, text in headings if size >= largest * 0.9)
        title = re.sub(r"\s+", " ", title).strip()
        if 3 <= len(title) <= 160 and not is_pull_quote(title):
            found.append({"page": page_number, "title": title})
    repeats = Counter(item["title"].casefold() for item in found)
    return [item for item in found if repeats[item["title"].casefold()] <= MAX_REPEATS]


COMMON_WORDS = {
    "eng": {"the", "of", "and", "to", "in", "is", "that", "a", "for", "with", "as", "this", "be", "by", "on", "not"},
    "por": {"o", "a", "os", "as", "de", "do", "da", "que", "e", "em", "um", "uma", "para", "com", "não", "se"},
    "spa": {"el", "la", "los", "las", "de", "del", "que", "y", "en", "un", "una", "para", "con", "no", "se", "por"},
}
OCR_MIN_WORDS = 40
OCR_MIN_COMMON_SHARE = 0.12


def text_score(paragraphs, language):
    """(common words, words): how much of a page reads as real text."""
    words = re.findall(r"[^\W\d_]+", " ".join(paragraphs).casefold())
    return sum(word in COMMON_WORDS[language] for word in words), len(words)


def needs_ocr(paragraphs, language):
    """Scans often carry no text, or a garbled text layer ('iiiiEiiii siisE')."""
    common, words = text_score(paragraphs, language)
    return words < OCR_MIN_WORDS or common < words * OCR_MIN_COMMON_SHARE


def find_tesseract(language):
    """The Tesseract executable, if it is installed with this language's model."""
    candidates = [shutil.which("tesseract"), r"C:\Program Files\Tesseract-OCR\tesseract.exe"]
    for executable in filter(None, candidates):
        if not Path(executable).is_file():
            continue
        try:
            result = subprocess.run([executable, "--list-langs"], capture_output=True, text=True, check=True)
        except (OSError, subprocess.CalledProcessError):
            continue
        if language in result.stdout.split():
            return executable
    return None


def ocr_poor_pages(path, extracted, language, tesseract):
    """Replace the text of pages without a usable text layer with Tesseract's reading."""
    from concurrent.futures import ThreadPoolExecutor
    import pymupdf
    from ocr_study_book import recognize_png

    pages = extracted["pages"]
    candidates = [index for index, paragraphs in enumerate(pages) if needs_ocr(paragraphs, language)]
    if not candidates:
        return 0
    print(f"{path.name}: OCR de {len(candidates)} de {len(pages)} páginas…", flush=True)
    with pymupdf.open(path) as document:
        images = {index: document[index].get_pixmap(matrix=pymupdf.Matrix(2, 2), alpha=False).tobytes("png")
                  for index in candidates}
    with ThreadPoolExecutor(max_workers=max(1, (os.cpu_count() or 2) - 1)) as pool:
        readings = dict(zip(candidates, pool.map(
            lambda index: recognize_png(images[index], language, None, tesseract), candidates)))
    replaced = 0
    for index, paragraphs in readings.items():
        if text_score(paragraphs, language) > text_score(pages[index], language):
            pages[index] = paragraphs
            replaced += 1
    return replaced


def extract_issue(path, language, tesseract=None):
    import pymupdf
    from extract_study_pdf import extract_pdf

    extracted = extract_pdf_or_blank(path, language) if tesseract else extract_pdf(path, language)
    if tesseract:
        ocr_poor_pages(path, extracted, language, tesseract)
        if not any(extracted["pages"]):
            raise ValueError(f"No text in {path}, even with OCR")
    if not extracted["bookmarks"]:
        with pymupdf.open(path) as document:
            extracted["bookmarks"] = detect_article_bookmarks(document)
    return extracted


def extract_pdf_or_blank(path, language):
    """extract_pdf, but a PDF of scans without any text layer is not an error (OCR follows)."""
    import pymupdf
    from extract_study_pdf import extract_pdf

    try:
        return extract_pdf(path, language)
    except ValueError:
        with pymupdf.open(path) as document:
            bookmarks = [{"page": page, "title": title} for level, title, page in document.get_toc()
                         if level <= 2 and 1 <= page <= document.page_count and title.strip()]
            return {"language": language, "pages": [[] for _ in document], "bookmarks": bookmarks}


def read_manifest():
    if not MANIFEST_PATH.exists():
        return []
    with MANIFEST_PATH.open(encoding="utf-8") as source:
        manifest = json.load(source)
    if not isinstance(manifest, dict) or manifest.get("version") != 1 or not isinstance(manifest.get("issues"), list):
        raise ValueError(f"Catálogo de revistas inválido: {MANIFEST_PATH}")
    seen = set()
    for issue in manifest["issues"]:
        if (not isinstance(issue, dict) or not isinstance(issue.get("id"), str) or
                not ID_PATTERN.fullmatch(issue["id"]) or issue["id"] in seen or
                not isinstance(issue.get("title"), str) or not isinstance(issue.get("magazine"), str) or
                issue.get("language") not in ("eng", "por", "spa")):
            raise ValueError(f"Catálogo de revistas inválido: {MANIFEST_PATH}")
        seen.add(issue["id"])
    return manifest["issues"]


@contextlib.contextmanager
def catalog_lock():
    """The same lock as import_article_sites.py: one writer of magazines.json at a time."""
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    with open(MANIFEST_PATH.with_suffix(".lock"), "w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        yield


def write_manifest(issues):
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    temporary = MANIFEST_PATH.with_suffix(".json.tmp")
    with temporary.open("w", encoding="utf-8", newline="\n") as output:
        json.dump({"version": 1, "issues": issues}, output, ensure_ascii=False, indent=1)
    os.replace(temporary, MANIFEST_PATH)


def import_issues(pdf_paths, magazine, language, source_url=None, tesseract=None):
    node = shutil.which("node")
    if not node:
        raise RuntimeError("Node.js não está disponível no PATH.")

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    issues = read_manifest()
    existing = {issue["id"] for issue in issues}
    imported = []
    for pdf_path in sorted(pdf_paths):
        book_id = issue_id(magazine, pdf_path)
        if not ID_PATTERN.fullmatch(book_id):
            raise ValueError(f"Nome de ficheiro sem letras ou números: {pdf_path.name}")
        output_path = book_path(book_id, base=OUTPUT_DIR)
        if book_id in existing:
            if output_path.is_file():
                continue
            raise FileNotFoundError(f"O catálogo indica {book_id}, mas o JSON local não existe.")
        if output_path.exists():
            raise FileExistsError(f"{output_path.name} já existe; não será substituído.")
        title = f"{magazine} — {issue_label(pdf_path)}"
        extracted = extract_issue(pdf_path, language, tesseract)
        with tempfile.TemporaryDirectory(prefix="magazine-") as temporary_dir:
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
            "magazine": magazine,
            "language": language,
            "articles": len(extracted["bookmarks"]),
        }
        if source_url:
            entry["source"] = source_url
        # other imports (import_article_sites.py) may be adding issues at the same
        # time: read the catalogue again and add this one under the shared lock
        with catalog_lock():
            issues = [issue for issue in read_manifest() if issue["id"] != book_id] + [entry]
            write_manifest(issues)
        existing.add(book_id)
        imported.append(entry)
    return imported


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("pdf_directory", type=Path, help="pasta com os PDFs da revista (um PDF por número)")
    parser.add_argument("--magazine", default="Elders' Digest", help="nome da revista (predefinição: Elders' Digest)")
    parser.add_argument("--language", choices=["eng", "por", "spa"], default="eng", help="idioma dos PDFs")
    parser.add_argument("--source", help="URL de onde os PDFs foram descarregados (guardado no catálogo)")
    parser.add_argument("--ocr", choices=["auto", "off"], default="auto",
                        help="ler com o Tesseract as páginas digitalizadas sem texto utilizável (predefinição: auto)")
    args = parser.parse_args()
    if not args.pdf_directory.is_dir():
        parser.error(f"Pasta de PDFs não encontrada: {args.pdf_directory}")
    pdfs = list(args.pdf_directory.glob("*.pdf"))
    if not pdfs:
        parser.error(f"Não há PDFs em {args.pdf_directory}")
    try:
        tesseract = find_tesseract(args.language) if args.ocr == "auto" else None
        if args.ocr == "auto" and not tesseract:
            print(f"Aviso: Tesseract com o idioma {args.language} não encontrado; páginas digitalizadas ficam sem texto.")
        imported = import_issues(pdfs, args.magazine.strip(), args.language, args.source, tesseract)
    except (OSError, RuntimeError, ValueError, subprocess.CalledProcessError) as error:
        parser.error(str(error))
    for issue in imported:
        print(f"Importado: {issue['title']} — {issue['articles']} artigos detetados")
    print(f"{len(imported)} novo(s), {len(pdfs) - len(imported)} já importado(s).")


if __name__ == "__main__":
    main()
