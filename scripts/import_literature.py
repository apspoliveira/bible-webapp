#!/usr/bin/env python3
"""Christian literature for the study library (study-library.html?collection=literature).

Two sources, one book each, a section per chapter, with the Bible references
found in the text (build_study_book.js):

  * public-domain classics from Project Gutenberg (the list in CLASSICS:
    Augustine, Bunyan, Spurgeon, Andrew Murray, Moody, Tozer, MacDonald,
    Chesterton, Maclaren…), downloaded once;
  * your own ebooks (EPUB or PDF: Max Lucado, C. S. Lewis… that you bought),
    read from a local folder (default ~/Transferências/literatura-crista).
    Nothing of them leaves this computer.

Catalogue: data/study-books/literature.json; books: data/study-books/literatura/.

  PYTHONPATH=scripts .venv/bin/python scripts/import_literature.py            # classics + folder
  PYTHONPATH=scripts .venv/bin/python scripts/import_literature.py --local ~/Livros --no-classics
"""

import argparse
import html
import http.client
import json
import os
from pathlib import Path
import posixpath
import re
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile

from import_article_sites import chapters_of, clean, paragraphs_of, read_json, write_json, USER_AGENT
from study_book_paths import STUDY_BOOK_DIR, book_path, slugify

CATALOG = STUDY_BOOK_DIR / "literature.json"
BUILDER = Path(__file__).resolve().parent / "build_study_book.js"
LOCAL_DIR = Path.home() / "Transferências" / "literatura-crista"
GUTENBERG = "https://www.gutenberg.org"

# (Gutenberg ebook number, author as shown, language)
CLASSICS = [
    # the early Church and the Reformation
    (3296, "Agostinho de Hipona", "eng"), (45304, "Agostinho de Hipona", "eng"), (45305, "Agostinho de Hipona", "eng"),
    (62447, "João Crisóstomo", "eng"), (1653, "Tomás de Kempis", "eng"),
    (1549, "Martinho Lutero", "eng"), (1911, "Martinho Lutero", "eng"), (418, "Martinho Lutero", "eng"),
    (45001, "João Calvino", "eng"), (64392, "João Calvino", "eng"),
    (18269, "Blaise Pascal", "eng"), (5657, "Irmão Lourenço", "eng"), (52057, "Jean-Pierre de Caussade", "eng"),
    # Puritans and the 18th century
    (131, "John Bunyan", "eng"), (654, "John Bunyan", "eng"), (395, "John Bunyan", "eng"), (3270, "John Bunyan", "eng"),
    (1885, "Alexander Whyte", "eng"), (1886, "Alexander Whyte", "eng"), (2308, "Alexander Whyte", "eng"),
    (58135, "Richard Baxter", "eng"), (42557, "Samuel Rutherford", "eng"),
    (34632, "Jonathan Edwards", "eng"), (65066, "Jonathan Edwards", "eng"),
    (68742, "John Wesley", "eng"), (71946, "John Wesley", "eng"), (73261, "John Wesley", "eng"),
    # the 19th century
    (79723, "C. H. Spurgeon", "eng"), (79727, "C. H. Spurgeon", "eng"), (60669, "C. H. Spurgeon", "eng"),
    (42558, "C. H. Spurgeon", "eng"), (42518, "C. H. Spurgeon", "eng"),
    (38162, "J. C. Ryle", "eng"), (62001, "J. C. Ryle", "eng"), (15251, "Andrew Bonar", "eng"),
    (27288, "George Müller", "eng"), (25891, "George Müller", "eng"),
    (31647, "Frances Ridley Havergal", "eng"), (10630, "Frances Ridley Havergal", "eng"),
    (9057, "George MacDonald", "eng"),
    (16739, "Henry Drummond", "eng"), (30876, "Henry Drummond", "eng"), (61665, "Henry Drummond", "por"),
    (30449, "D. L. Moody", "eng"), (33341, "D. L. Moody", "eng"), (36655, "D. L. Moody", "eng"),
    (30740, "D. L. Moody", "eng"), (33340, "D. L. Moody", "eng"), (33015, "D. L. Moody", "eng"),
    (30768, "D. L. Moody", "eng"), (37292, "D. L. Moody", "eng"),
    (26709, "Andrew Murray", "eng"), (33247, "Andrew Murray", "eng"), (57121, "Andrew Murray", "eng"),
    (29296, "Andrew Murray", "eng"), (12854, "Andrew Murray", "eng"), (26003, "Andrew Murray", "eng"),
    (26990, "Andrew Murray", "eng"), (41994, "Andrew Murray", "eng"),
    # expositors
    (7069, "Alexander Maclaren", "eng"), (8068, "Alexander Maclaren", "eng"), (7883, "Alexander Maclaren", "eng"),
    (7925, "Alexander Maclaren", "eng"), (8069, "Alexander Maclaren", "eng"), (15836, "Alexander Maclaren", "eng"),
    (7351, "Alexander Maclaren", "eng"), (8071, "Alexander Maclaren", "eng"), (8200, "Alexander Maclaren", "eng"),
    (8070, "Alexander Maclaren", "eng"), (8381, "Alexander Maclaren", "eng"), (8397, "Alexander Maclaren", "eng"),
    (13601, "Alexander Maclaren", "eng"), (21190, "Alexander Maclaren", "eng"), (24674, "Alexander Maclaren", "eng"),
    (21872, "Alexander Maclaren", "eng"),
    (22376, "F. B. Meyer", "eng"), (25904, "F. B. Meyer", "eng"),
    # around 1900
    (65115, "E. M. Bounds", "eng"), (4540, "Charles M. Sheldon", "eng"),
    (30241, "R. A. Torrey", "eng"), (52648, "R. A. Torrey", "eng"), (55743, "R. A. Torrey", "eng"), (51931, "R. A. Torrey", "eng"),
    (13196, "S. D. Gordon", "eng"), (12809, "S. D. Gordon", "eng"), (20731, "S. D. Gordon", "eng"),
    (12529, "S. D. Gordon", "eng"), (18486, "S. D. Gordon", "eng"), (15185, "S. D. Gordon", "eng"),
    (23038, "S. D. Gordon", "eng"), (28416, "A. B. Simpson", "eng"),
    (130, "G. K. Chesterton", "eng"), (470, "G. K. Chesterton", "eng"),
    (25141, "A. W. Tozer", "eng"),
    # Adventist pioneers (public domain): the state of the dead, prophecy, the Sabbath, the advent movement, righteousness by faith
    (54373, "Uriah Smith", "eng"), (12364, "Uriah Smith", "eng"), (27197, "Uriah Smith", "eng"),
    (63636, "E. J. Waggoner", "eng"), (68714, "J. N. Andrews", "eng"), (55818, "J. N. Andrews", "eng"),
    (73721, "James White", "eng"), (61394, "James White", "eng"), (61071, "W. H. Littlejohn", "eng"),
    (25833, "Ellen G. White", "eng"), (16878, "Isaac Newton", "eng"),
]


def log(message):
    print(time.strftime("[%H:%M:%S] ") + message, flush=True)


def fetch(url, attempts=4):
    for attempt in range(attempts):
        try:
            request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(request, timeout=120) as response:
                return response.read()
        except (urllib.error.URLError, TimeoutError, ConnectionError, http.client.HTTPException) as error:
            if attempt == attempts - 1 or (isinstance(error, urllib.error.HTTPError) and error.code == 404):
                raise
            time.sleep(20 * (attempt + 1))


# ------------------------------------------------------------- the books

# Older books number the chapters in Roman numerals ("Psalm xciv. 12",
# "1 Cor. XIII. 4"): written as "Psalm 94:12" the reference finder knows them.
BIBLE_BOOK = (r"(?:(?:[1-3]|I{1,3}|First|Second|Third)\s?)?(?:Genesis|Gen|Exodus|Exod|Ex|Leviticus|Lev|Numbers|Num|"
              r"Deuteronomy|Deut|Joshua|Josh|Judges|Judg|Ruth|Samuel|Sam|Kings|Kgs|Chronicles|Chron|Ezra|Nehemiah|Neh|"
              r"Esther|Esth|Job|Psalms?|Psa|Ps|Proverbs|Prov|Ecclesiastes|Eccles|Eccl|Song of Solomon|Canticles|Cant|"
              r"Isaiah|Isa|Jeremiah|Jer|Lamentations|Lam|Ezekiel|Ezek|Daniel|Dan|Hosea|Hos|Joel|Amos|Obadiah|Obad|"
              r"Jonah|Micah|Mic|Nahum|Nah|Habakkuk|Hab|Zephaniah|Zeph|Haggai|Hag|Zechariah|Zech|Malachi|Mal|"
              r"Matthew|Matt|Mark|Luke|John|Acts|Romans|Rom|Corinthians|Cor|Galatians|Gal|Ephesians|Eph|"
              r"Philippians|Phil|Colossians|Col|Thessalonians|Thess|Timothy|Tim|Titus|Philemon|Philem|Hebrews|Heb|"
              r"James|Jas|Peter|Pet|Jude|Revelation|Rev)")
ROMAN_REF = re.compile(rf"\b({BIBLE_BOOK})(\.?)\s+([ivxlc]+|[IVXLC]+)\.?,?\s*(\d+)")
ROMAN = {"i": 1, "v": 5, "x": 10, "l": 50, "c": 100}


def roman(text):
    values = [ROMAN[ch] for ch in text.lower()]
    return sum(-v if i + 1 < len(values) and v < values[i + 1] else v for i, v in enumerate(values))


def arabic_refs(paragraph):
    def replace(match):
        book, dot, numeral, verse = match.groups()
        chapter = roman(numeral)
        if not 1 <= chapter <= 150:
            return match.group(0)
        book = re.sub(r"^(I{1,3})\s?", lambda m: f"{len(m.group(1))} ", book)
        return f"{book}{dot} {chapter}:{verse}"
    return ROMAN_REF.sub(replace, paragraph)


NOT_TEXT = re.compile(r"^(?:table of )?contents?\.?$|^index\.?$|^(?:list of )?illustrations\.?$|^footnotes?\.?$"
                      r"|^transcriber'?s? notes?\.?$|^[íi]ndice\.?$|^sum[áa]rio\.?$", re.I)


def words(paragraphs):
    return sum(len(p.split()) for p in paragraphs)


def is_contents(paragraphs):
    """A table of contents: many short lines ("CHAPTER XI Of the fewness…", "Page 12")."""
    short = [p for p in paragraphs if len(p.split()) <= 14]
    return len(paragraphs) >= 5 and len(short) >= 0.75 * len(paragraphs)


def sections_from_html(fragment, fallback_title):
    """[(title, paragraphs)] at the book's chapter headings, without the page
    numbers, the title page, the table of contents or the index. A heading with
    almost no text of its own ("BOOK FIRST." before "ARGUMENT.") is joined to
    the next one."""
    fragment = re.sub(r'<span class="pagenum[^"]*">.*?</span>', " ", fragment, flags=re.S)
    fragment = re.sub(r'<a [^>]*class="[^"]*fnanchor[^"]*"[^>]*>.*?</a>', "", fragment, flags=re.S)
    out, pending = [], None
    for title, paragraphs in chapters_of(fragment):
        paragraphs = [re.sub(r"\s*\[(?:Pg|Page|p\.)\s*[\divxlcIVXLC]+\]\s*", " ", p) for p in paragraphs]
        paragraphs = [re.sub(r"(?<=\S)\[\d{1,4}\]", "", p).strip() for p in paragraphs]  # footnote marks
        title = re.sub(r"\[\d{1,4}\]", "", title)
        paragraphs = [p for p in paragraphs if p and not re.fullmatch(r"[\W\d_]*", p)]
        title = title.strip()
        if NOT_TEXT.match(title.strip(" .")) or (paragraphs and is_contents(paragraphs) and words(paragraphs) < 2500
                                                 and re.search(r"content|chapter|[íi]ndice|sum[áa]rio", title, re.I)):
            continue
        if pending and not out and not re.match(r"(?:book|part|chapter|livro|parte|cap)", pending[0], re.I):
            pending = None  # the title page ("The Imitation of Christ", "by Thomas à Kempis")
        if pending:
            title = " — ".join(t for t in (pending[0], title) if t)
            paragraphs = pending[1] + paragraphs
            pending = None
        if words(paragraphs) < 40:
            pending = (title, paragraphs)
            continue
        # "CHAPTER XXV" followed by its subtitle ("Of the zealous amendment of our whole life")
        if paragraphs and len(paragraphs) > 1 and len(paragraphs[0].split()) <= 16 and not re.search(r"[.!?:;]$", paragraphs[0]) \
                and re.match(r"(?:chapter|book|part|section|cap[ií]tulo|parte|livro|[IVXLC]+\.?$)", title, re.I):
            title, paragraphs = f"{title} — {paragraphs[0]}", paragraphs[1:]
        out.append((title or (fallback_title if not out else f"{fallback_title} ({len(out) + 1})"), paragraphs))
    if pending and pending[1] and out:
        out[-1][1].extend(pending[1])
    # the title page and its kin before the first real chapter
    while len(out) > 1 and words(out[0][1]) < 120 and not re.search(r"preface|introduc|pref[áa]cio|introdu", out[0][0], re.I):
        out.pop(0)
    return out


CACHE_DIR = STUDY_BOOK_DIR / ".literature-cache"  # the downloaded pages, to rebuild without downloading again


def gutenberg_book(number):
    """(title, sections) of one Gutenberg ebook, without the licence header and footer."""
    cached = CACHE_DIR / f"gutenberg-{number}.html"
    if cached.is_file():
        page = cached.read_text(encoding="utf-8")
    else:
        page = fetch(f"{GUTENBERG}/cache/epub/{number}/pg{number}-images.html").decode("utf-8", "replace")
        CACHE_DIR.mkdir(parents=True, exist_ok=True)
        cached.write_text(page, encoding="utf-8")
    title = re.search(r'<meta name="dc.title" content="([^"]*)"', page) or re.search(r"<title>(.*?)</title>", page, re.S)
    title = clean(html.unescape(title.group(1))) if title else f"Gutenberg {number}"
    title = re.sub(r"\s*\|\s*Project Gutenberg\s*$", "", re.sub(r"^The Project Gutenberg eBook of\s*", "", title))
    body = page
    start = re.search(r"\*\*\*\s*START OF (?:THE|THIS) PROJECT GUTENBERG[^*]*\*\*\*", body, re.I)
    end = re.search(r"\*\*\*\s*END OF (?:THE|THIS) PROJECT GUTENBERG", body, re.I)
    if start:
        body = body[start.end():end.start() if end else None]
    body = re.sub(r'<section class="pg-boilerplate.*?</section>', " ", body, flags=re.S)
    body = re.sub(r'<div[^>]*id="pg-(?:header|footer)".*?</div>', " ", body, flags=re.S)
    return title, sections_from_html(body, title)


def epub_book(path):
    """(title, author, language, sections) of an EPUB, in reading order."""
    with zipfile.ZipFile(path) as book:
        container = book.read("META-INF/container.xml").decode("utf-8", "replace")
        opf_path = re.search(r'full-path="([^"]+)"', container).group(1)
        opf = book.read(opf_path).decode("utf-8", "replace")
        meta = lambda tag: clean(html.unescape((re.search(rf"<dc:{tag}[^>]*>(.*?)</dc:{tag}>", opf, re.S) or [None, ""])[1]))
        manifest = {m.group(1): m.group(2) for m in re.finditer(
            r'<item\b(?=[^>]*\bid="([^"]+)")(?=[^>]*\bhref="([^"]+)")[^>]*>', opf)}
        base = posixpath.dirname(opf_path)
        sections = []
        for idref in re.findall(r'<itemref\b[^>]*\bidref="([^"]+)"', opf):
            href = manifest.get(idref)
            if not href:
                continue
            try:
                text = book.read(posixpath.normpath(posixpath.join(base, urllib.parse.unquote(href)))).decode("utf-8", "replace")
            except KeyError:
                continue
            body = re.search(r"<body[^>]*>(.*)</body>", text, re.S | re.I)
            for title, paragraphs in sections_from_html(body.group(1) if body else text, ""):
                if title:
                    sections.append((title, paragraphs))
                elif sections:
                    sections[-1][1].extend(paragraphs)
                else:
                    sections.append((meta("title") or path.stem, paragraphs))
        language = {"pt": "por", "es": "spa"}.get(meta("language")[:2].lower(), "eng")
        return meta("title") or path.stem, meta("creator"), language, sections


def pdf_book(path):
    """(title, author, language, sections) of a PDF with text: its bookmarks as chapters."""
    import pymupdf
    with pymupdf.open(path) as document:
        pages = []
        for page in document:
            blocks = [clean(b[4]) for b in page.get_text("blocks") if b[6] == 0]
            pages.append([b for b in blocks if b and not re.fullmatch(r"\d{1,4}", b)])
        toc = [(page, title) for level, title, page in document.get_toc() if level == 1 and 1 <= page <= len(pages)]
        metadata = document.metadata or {}
    starts = toc or [(1, metadata.get("title") or path.stem)]
    sections = []
    for i, (page, title) in enumerate(starts):
        last = starts[i + 1][0] - 1 if i + 1 < len(starts) else len(pages)
        paragraphs = [b for p in pages[page - 1:last] for b in p]
        if paragraphs:
            sections.append((clean(title), paragraphs))
    if toc and toc[0][0] > 1:
        front = [b for p in pages[:toc[0][0] - 1] for b in p]
        if front:
            sections.insert(0, ("Início", front))
    text = " ".join(" ".join(p) for _, p in sections[:3])[:20000].lower()
    language = "por" if len(re.findall(r"\b(?:que|não|para|uma|com)\b", text)) > len(re.findall(r"\b(?:the|and|that|with)\b", text)) else "eng"
    return metadata.get("title") or path.stem, metadata.get("author") or "", language, sections


# ------------------------------------------------------------- the library

def build(entries):
    """entries: [(catalogue entry, sections)] -> study books (build_study_book.js)."""
    jobs = []
    for entry, sections in entries:
        articles = [{"title": title, "author": entry.get("author", ""), "date": "", "url": entry.get("source", ""),
                     "paragraphs": [arabic_refs(p) for p in paragraphs]} for title, paragraphs in sections]
        jobs.append({"id": entry["id"], "title": entry["title"], "output": str(book_path(entry["id"], entry)),
                     "source": {"language": entry["language"], "articles": articles}})
    script = ("const fs=require('fs'),path=require('path');const b=require(process.argv[1]);"
              "const jobs=JSON.parse(fs.readFileSync(0,'utf8'));for(const j of jobs){"
              "const data=b.buildArticlesBook(j.id,j.title,j.source);fs.mkdirSync(path.dirname(j.output),{recursive:true});"
              "fs.writeFileSync(j.output+'.tmp',JSON.stringify(data));fs.renameSync(j.output+'.tmp',j.output);}")
    subprocess.run(["node", "-e", script, str(BUILDER)], input=json.dumps(jobs), text=True, check=True,
                   stdout=subprocess.DEVNULL)


def save_catalog(books):
    books = sorted(books.values(), key=lambda b: (b.get("group", ""), b["title"]))
    write_json(CATALOG, {"version": 1, "books": books})


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--local", type=Path, default=LOCAL_DIR, help="pasta com os teus EPUB/PDF")
    parser.add_argument("--no-classics", action="store_true", help="não descarregar os clássicos do Gutenberg")
    parser.add_argument("--pause", type=float, default=2.0, help="segundos entre pedidos ao Gutenberg")
    parser.add_argument("--rebuild", action="store_true", help="reconstruir os livros já importados (usa as cópias guardadas)")
    args = parser.parse_args()

    catalog = read_json(CATALOG, {"version": 1, "books": []})
    books = {b["id"]: b for b in catalog.get("books", []) if isinstance(b, dict) and "id" in b}
    done = 0

    if not args.no_classics:
        for number, author, language in CLASSICS:
            book_id = f"literature-gutenberg-{number}"
            if book_id in books and book_path(book_id, books[book_id]).is_file() and not args.rebuild:
                continue
            cached = (CACHE_DIR / f"gutenberg-{number}.html").is_file()
            try:
                title, sections = gutenberg_book(number)
            except (urllib.error.URLError, TimeoutError, ConnectionError) as error:
                log(f"falhou Gutenberg {number}: {error}")
                continue
            finally:
                if not cached:
                    time.sleep(args.pause)
            if not sections:
                log(f"sem texto: Gutenberg {number}")
                continue
            entry = {"id": book_id, "title": title, "author": author, "group": author, "language": language,
                     "origin": "Project Gutenberg (domínio público)", "source": f"{GUTENBERG}/ebooks/{number}"}
            build([(entry, sections)])
            books[book_id] = entry
            save_catalog(books)
            done += 1
            log(f"{author} — {title}: {len(sections)} capítulos")

    if args.local.is_dir():
        for path in sorted(list(args.local.rglob("*.epub")) + list(args.local.rglob("*.pdf"))):
            book_id = "literature-local-" + (slugify(path.stem)[:80] or "livro")
            if book_id in books and book_path(book_id, books[book_id]).is_file() and not args.rebuild and \
                    books[book_id].get("mtime") == int(path.stat().st_mtime):
                continue
            try:
                title, author, language, sections = epub_book(path) if path.suffix.lower() == ".epub" else pdf_book(path)
            except Exception as error:  # a damaged or protected (DRM) file must not stop the others
                log(f"não foi possível ler {path.name}: {type(error).__name__}: {error}")
                continue
            if not sections or sum(len(p) for _, p in sections) < 5:
                log(f"sem texto legível (DRM ou digitalizado?): {path.name}")
                continue
            author = re.sub(r"\s+", " ", author).strip()
            entry = {"id": book_id, "title": title, "author": author, "group": author or "Os meus livros",
                     "language": language, "origin": "Os meus livros", "source": "", "mtime": int(path.stat().st_mtime)}
            build([(entry, sections)])
            books[book_id] = entry
            save_catalog(books)
            done += 1
            log(f"(meu) {author} — {title}: {len(sections)} capítulos")
    else:
        log(f"Pasta dos teus livros não encontrada: {args.local} (cria-a e põe lá os EPUB/PDF)")
    save_catalog(books)
    log(f"{done} livro(s) novo(s); {len(books)} na coleção.")


if __name__ == "__main__":
    sys.exit(main())
