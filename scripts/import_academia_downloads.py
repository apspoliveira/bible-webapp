#!/usr/bin/env python3
"""Import PDFs/DOCX already downloaded from Academia.edu into the literature library.

Only documents for which the Bible-reference index finds at least one reference
are added. Downloads that are login pages, scanned files or contain no verses
are recorded separately and are never added to the library.
"""

import argparse
import difflib
import json
import re
import unicodedata
from pathlib import Path

from import_literature import CATALOG, build, pdf_book, save_catalog
from import_local_articles import docx_book
from study_book_paths import slugify
from verse_filter import NoVerses, count, require


ROOT = Path(__file__).resolve().parent.parent
ACADEMIA_CATALOG = ROOT / "data" / "academia" / "seventh-day-adventist-theology.json"
NO_VERSES = ROOT / "data" / "academia" / "no-verses.json"
IMPORT_STATUS = ROOT / "data" / "academia" / "import-status.json"


def norm(text):
    ascii_text = unicodedata.normalize("NFKD", str(text)).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^a-z0-9]+", "", ascii_text.lower())


def match_catalog(path, catalog, extracted_title=""):
    candidates = []
    stem = norm(path.stem)
    extracted = norm(extracted_title)
    for item in catalog:
        url_slug = norm(item["url"].rsplit("/", 1)[-1])
        title = norm(item["title"])
        scores = [
            difflib.SequenceMatcher(None, stem, url_slug).ratio(),
            difflib.SequenceMatcher(None, stem, title).ratio(),
            difflib.SequenceMatcher(None, extracted, url_slug).ratio(),
            difflib.SequenceMatcher(None, extracted, title).ratio(),
        ]
        score = max(scores)
        if stem and (stem in url_slug or url_slug.startswith(stem[:28]) or stem.startswith(url_slug[:28])):
            score = max(score, 0.90)
        if extracted and (extracted in url_slug or url_slug.startswith(extracted[:28]) or extracted.startswith(url_slug[:28])):
            score = max(score, 0.92)
        candidates.append((score, item))
    return max(candidates, key=lambda pair: pair[0]) if candidates else (0.0, None)


def cleaned_filename(path):
    title = path.stem.replace("_", " ").replace("-", " ")
    title = re.sub(r"\bPDF\b", "", title, flags=re.I)
    title = re.sub(r"\s+", " ", title).strip(" ._-")
    return title


def title_similarity(left, right):
    left_norm = norm(left)
    right_norm = norm(right)
    if not left_norm or not right_norm:
        return 0.0
    if left_norm == right_norm:
        return 1.0
    return difflib.SequenceMatcher(None, left_norm, right_norm).ratio()


def detect_language(text, pdf_language="eng"):
    lower = text.lower()
    portuguese = len(re.findall(r"\b(?:não|para|uma|com|que|também|mais|como|esta|pelo|pelos|dos|das)\b", lower))
    spanish = len(re.findall(r"\b(?:el|los|las|del|para|una|con|que|también|más|como|esta|pero|se)\b", lower))
    accents = len(re.findall(r"[áàãâéêíóôõúç]", lower))
    enie = len(re.findall(r"[ñ¿¡]", lower))
    if enie or (spanish > portuguese * 1.15 and spanish >= 20):
        return "spa"
    if accents or portuguese >= 20:
        return "por"
    if pdf_language in ("por", "spa"):
        return pdf_language
    return "eng"


def read_download(path):
    if path.suffix.lower() == ".pdf":
        title, author, language, sections = pdf_book(path)
        return title, author, language, sections
    if path.suffix.lower() == ".docx":
        sections = docx_book(path)
        return cleaned_filename(path), "", "eng", sections
    return None


def read_json(path, default):
    if path.is_file():
        return json.loads(path.read_text(encoding="utf-8"))
    return default


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", nargs="?", default=str(Path.home() / "Transferências"))
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    folder = Path(args.folder)

    academia = read_json(ACADEMIA_CATALOG, {"documents": []})
    catalog_docs = academia.get("documents") or []
    literature = read_json(CATALOG, {"version": 1, "books": []})
    books = {b["id"]: b for b in literature.get("books", []) if isinstance(b, dict) and "id" in b}
    no_verses = read_json(NO_VERSES, {"source": "Academia.edu", "items": []})
    status = read_json(IMPORT_STATUS, {"source": "Academia.edu", "documents": {}})

    imported = 0
    rejected = 0
    unreadable = 0
    for path in sorted(list(folder.glob("*.pdf")) + list(folder.glob("*.docx")), key=lambda p: p.name.lower()):
        try:
            extracted = read_download(path)
        except Exception as error:
            unreadable += 1
            status["documents"][path.name] = {"status": "unreadable", "reason": str(error)}
            continue
        if not extracted:
            continue
        metadata_title, author, pdf_language, sections = extracted
        paragraphs = [paragraph for _title, items in sections for paragraph in items]
        text = "\n".join(paragraphs)
        if len(text.strip()) < 100:
            unreadable += 1
            status["documents"][path.name] = {"status": "unreadable", "reason": "Texto insuficiente ou ficheiro digitalizado."}
            continue

        score, matched = match_catalog(path, catalog_docs, metadata_title)
        title = matched["title"] if score >= 0.78 and matched else cleaned_filename(path)
        source = matched["url"] if matched and score >= 0.78 else ""
        matched_id = matched["id"] if matched and score >= 0.78 else ""
        language = detect_language(text, pdf_language)

        try:
            require(text, f"artigo {title}")
            references = count(text)
        except NoVerses:
            rejected += 1
            item = {"file": path.name, "title": title, "reason": "no-bible-verses"}
            no_verses["items"] = [x for x in no_verses["items"] if x.get("file") != path.name]
            no_verses["items"].append(item)
            if matched_id:
                status["documents"][matched_id] = {"status": "no-verses", "file": path.name, "title": title}
            status["documents"][path.name] = {"status": "no-verses", "title": title}
            continue
        except Exception:
            rejected += 1
            status["documents"][path.name] = {"status": "no-verses", "reason": "Falha ao contar referências bíblicas."}
            continue

        existing = None
        for book in books.values():
            if title_similarity(book["title"], title) >= 0.82:
                existing = book
                break
        if existing:
            existing["origin"] = "Academia.edu"
            existing["source"] = source or existing.get("source", "")
            existing["language"] = language
            if args.dry_run:
                continue
            books[existing["id"]] = existing
        else:
            book_id = "literature-academia-" + slugify(title)[:70]
            entry = {
                "id": book_id,
                "title": title,
                "author": author,
                "group": "Academia.edu",
                "language": language,
                "origin": "Academia.edu",
                "source": source,
                "mtime": int(path.stat().st_mtime),
            }
            if not args.dry_run:
                build([(entry, sections)])
                books[book_id] = entry

        imported += 1
        status["documents"][matched_id or path.name] = {
            "status": "imported",
            "file": path.name,
            "title": title,
            "references": references,
        }

    if not args.dry_run:
        save_catalog(books)
        write_json(NO_VERSES, no_verses)
        write_json(IMPORT_STATUS, status)
        if matched_id:
            pass

    print(f"{imported} artigo(s) com referências bíblicas.")
    print(f"{rejected} artigo(s) sem referências.")
    print(f"{unreadable} ficheiro(s) ilegível/is ou digitalizado(s).")


if __name__ == "__main__":
    main()
