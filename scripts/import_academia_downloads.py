#!/usr/bin/env python3
"""Import locally downloaded Academia documents with indexed Bible references."""

import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
import unicodedata
from pathlib import Path

from import_literature import BUILDER, CATALOG, arabic_refs, pdf_book
from import_local_articles import docx_book
from study_book_paths import book_path
import verse_filter

ROOT = Path(__file__).resolve().parent.parent
ACADEMIA_CATALOG = ROOT / "data" / "academia" / "seventh-day-adventist-theology.json"
NO_VERSES = ROOT / "data" / "academia" / "no-verses.json"


def norm(text):
    value = unicodedata.normalize("NFKD", str(text)).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^a-z0-9]+", "", value.lower())


def detect_language(text, fallback="eng"):
    text = text.lower()
    patterns = {
        "por": r"\b(?:não|também|para|uma|com|que|dos|das|oração|fé)\b",
        "spa": r"\b(?:el|los|las|del|una|con|también|pero|se|contiene)\b",
        "eng": r"\b(?:the|and|that|with|for|from|this|which)\b",
    }
    scores = {lang: len(re.findall(pattern, text)) for lang, pattern in patterns.items()}
    return max(scores, key=scores.get) if max(scores.values()) else fallback


def match_catalog(path, catalog, extracted_title=""):
    """Match only an ID, an exact title, or a unique truncated download name."""
    stem = norm(path.stem)
    if path.stem.isdigit():
        matches = [item for item in catalog if str(item.get("id")) == path.stem]
        return (1.0, matches[0]) if len(matches) == 1 else (0.0, None)
    title = norm(extracted_title)
    exact = [item for item in catalog if stem in (norm(item.get("title", "")),
             norm(item.get("url", "").rsplit("/", 1)[-1])) or
             (len(title) >= 20 and title == norm(item.get("title", "")))]
    if len(exact) == 1:
        return 1.0, exact[0]
    if len(exact) > 1 or len(stem) < 30:
        return 0.0, None
    prefix = [item for item in catalog if norm(item.get("url", "").rsplit("/", 1)[-1]).startswith(stem)]
    return (0.9, prefix[0]) if len(prefix) == 1 else (0.0, None)


def read_json(path, default):
    return json.loads(path.read_text(encoding="utf-8")) if path.is_file() else default


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=path.parent, delete=False) as handle:
        name = handle.name
        try:
            json.dump(value, handle, ensure_ascii=False, indent=1)
            handle.write("\n")
        except BaseException:
            os.unlink(name)
            raise
    try:
        os.replace(name, path)
    finally:
        if os.path.exists(name):
            os.unlink(name)


OCR_MIN_WORDS = 40  # a page with fewer words than this is a picture (scanned) and is read with Tesseract
OCR_MAX_PAGES = 120


def ocr_pdf(path):
    """Sections of a PDF whose pages are partly or all pictures: the text of the pages that have it, plus Tesseract on the
    others (rendered at 250 dpi). None when every page has text, or Tesseract is missing. Slow: a few seconds per page."""
    import image_text
    import pymupdf
    if not image_text.available():
        return None
    with pymupdf.open(path) as document:
        native = [page.get_text("text") for page in document]
        weak = [i for i, t in enumerate(native) if len(t.split()) < OCR_MIN_WORDS]
        if len(weak) < 3 and len(weak) < 0.2 * len(native):  # a few blank or figure pages are normal
            return None
        weak = weak[:OCR_MAX_PAGES]
        with tempfile.TemporaryDirectory() as folder:
            for i in weak:
                image = Path(folder) / f"p{i}.png"
                document[i].get_pixmap(dpi=250, colorspace=pymupdf.csGRAY).save(image)
                done = subprocess.run(["tesseract", str(image), "-", "-l", image_text.languages(), "--tessdata-dir", str(image_text.TESSDATA)],
                                      capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=180)
                native[i] = done.stdout if done.returncode == 0 else native[i]
        metadata = document.metadata or {}
    paragraphs = [re.sub(r"\s+", " ", block).strip() for page in native for block in re.split(r"\n\s*\n", page)]
    paragraphs = [b for b in paragraphs if b and not re.fullmatch(r"\d{1,4}", b)]
    title = metadata.get("title") or path.stem
    sections = [(f"{title} (parte {n // 40 + 1})", paragraphs[n:n + 40]) for n in range(0, len(paragraphs), 40)]
    return title, metadata.get("author") or "", "eng", sections


def read_download(path):
    if path.suffix.lower() == ".pdf":
        with path.open("rb") as handle:
            if handle.read(5) != b"%PDF-":
                raise ValueError("O ficheiro não é um PDF válido.")
        book = pdf_book(path)
        scanned = ocr_pdf(path)  # only when a good share of the pages are pictures
        if scanned:
            print(f"{path.name}: páginas digitalizadas lidas por OCR")
            return scanned
        return book
    if path.suffix.lower() == ".docx":
        return path.stem, "", "eng", docx_book(path)
    raise ValueError("Só são aceites ficheiros PDF ou DOCX.")


def build_data(entry, sections):
    articles = [{"title": title.strip() or entry["title"], "author": entry["author"], "date": "",
                 "url": entry["source"], "paragraphs": [arabic_refs(p) for p in paragraphs if p.strip()]}
                for title, paragraphs in sections if any(p.strip() for p in paragraphs)]
    job = {"id": entry["id"], "title": entry["title"],
           "source": {"language": entry["language"], "articles": articles}}
    js = ("const fs=require('fs');const b=require(process.argv[1]);"
          "const j=JSON.parse(fs.readFileSync(0,'utf8'));"
          "process.stdout.write(JSON.stringify(b.buildArticlesBook(j.id,j.title,j.source)));")
    try:
        result = subprocess.run(["node", "-e", js, str(BUILDER)], input=json.dumps(job),
                                text=True, capture_output=True, check=True, encoding="utf-8")
    except subprocess.CalledProcessError as error:
        raise RuntimeError(f"Falha ao construir o índice: {error.stderr.strip()}") from error
    return json.loads(result.stdout)


def import_file(path, item, dry_run=False):
    """Import one explicitly matched document without changing unrelated books."""
    path = Path(path)
    title, author, language, sections = read_download(path)
    text = "\n".join(p for _, paragraphs in sections for p in paragraphs)
    if len(text.strip()) < 100:
        raise ValueError("Ficheiro ilegível, digitalizado ou com texto insuficiente.")
    if re.search(r"(?i)(sign in|log in|iniciar sessão).{0,80}(academia\.edu|download)", text[:3000], re.S):
        raise ValueError("O ficheiro parece ser uma página de autenticação.")
    verse_filter.require(text, f"artigo {item['title']}")

    books = {b["id"]: b for b in read_json(CATALOG, {"books": []})["books"]}
    extracted_title = norm(title)
    matches = [b for b in books.values() if b.get("source") == item["url"]]
    titles = [b for b in books.values() if norm(b.get("title", "")) == norm(item["title"])
              or (len(extracted_title) >= 20 and norm(b.get("title", "")) == extracted_title)]
    if len(matches) > 1 or any(book not in matches for book in titles):
        raise ValueError("Existem várias obras com este título ou endereço; é necessária revisão.")
    if matches:
        existing = matches[0]
        if norm(existing.get("title", "")) != norm(item["title"]):
            raise ValueError("O endereço já está associado a outro título; é necessária revisão.")
        existing_path = book_path(existing["id"], existing)
        if not existing_path.is_file() or not read_json(existing_path, {}).get("references"):
            raise ValueError("A obra existente não tem índice de versículos válido; é necessária revisão.")
        return {"status": "existing", "book": existing["id"]}

    if not str(item["id"]).isdigit():
        raise ValueError("Identificador de artigo inválido.")
    book_id = "literature-academia-id-" + str(item["id"])
    entry = {"id": book_id, "title": item["title"], "author": author, "group": "Academia.edu",
             "language": detect_language(text, language if language in ("eng", "por", "spa") else "eng"),
             "origin": "Academia.edu", "source": item["url"], "mtime": int(path.stat().st_mtime)}
    target = book_path(book_id, entry)
    if target.exists() or book_id in books:
        raise ValueError("Já existe um ficheiro ou entrada com este identificador; é necessária revisão.")
    data = build_data(entry, sections)
    if not data.get("references"):
        raise ValueError("Foram detetadas referências, mas não foi possível indexá-las.")
    if not dry_run:
        write_json(target, data)
        try:
            books[book_id] = entry
            write_json(CATALOG, {"version": 1, "books": sorted(
                books.values(), key=lambda book: (book.get("group", ""), book["title"]))})
        except (OSError, ValueError):
            target.unlink()
            raise
    return {"status": "imported", "book": book_id, "references": len(data["references"])}


def remember_no_verses(item, path):
    data = read_json(NO_VERSES, {"source": "Academia.edu", "items": []})
    data["items"] = [old for old in data["items"] if old.get("id") != str(item["id"])]
    data["items"].append({"id": str(item["id"]), "file": path.name, "title": item["title"],
                          "reason": "no-bible-verses", "verified_by": "academia-importer-v2"})
    write_json(NO_VERSES, data)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", nargs="?", default=str(Path.home() / "Transferências"))
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    folder = Path(args.folder)
    if not folder.is_dir():
        parser.error("A pasta indicada não existe.")
    catalog = read_json(ACADEMIA_CATALOG, {"documents": []})["documents"]
    failures = imported = 0
    for path in sorted(folder.iterdir()):
        if path.suffix.lower() not in (".pdf", ".docx") or not path.is_file():
            continue
        _, item = match_catalog(path, catalog)
        if not item:
            print(f"{path.name}: sem correspondência inequívoca na lista")
            continue
        try:
            result = import_file(path, item, args.dry_run)
            print(f"{path.name}: {result['status']}")
            imported += result["status"] == "imported"
        except verse_filter.NoVerses:
            if not args.dry_run:
                remember_no_verses(item, path)
            print(f"{path.name}: sem versículos")
        except (OSError, ValueError, RuntimeError, subprocess.SubprocessError) as error:
            print(f"{path.name}: erro: {error}")
            failures += 1
    if imported and not args.dry_run:
        subprocess.run(["python3", str(ROOT / "scripts" / "build_theology_index.py")], check=True)
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
