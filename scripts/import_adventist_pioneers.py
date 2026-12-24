#!/usr/bin/env python3
"""Works of the Adventist pioneers (public domain: printed before 1929) from the Internet Archive.

One book each, with a section per chapter and the Bible references found in the text (same builder and catalogue as
import_literature.py: data/study-books/literature.json). The OCR text of the archive (djvu.txt) is cleaned of page numbers
and running heads. Run again after adding an identifier to PIONEERS; books already imported are skipped.

  PYTHONPATH=scripts .venv/bin/python scripts/import_adventist_pioneers.py
"""

import json
import re
import sys
import urllib.parse
import time
import urllib.error

from import_article_sites import read_json
from import_literature import CACHE_DIR, CATALOG, build, fetch, log, save_catalog
from study_book_paths import book_path

# (Internet Archive identifier, title as shown, author, language)
PIONEERS = [
    ("danielrevelation", "Daniel and the Revelation", "Uriah Smith", "eng"),
    ("thoughtscritica00smitgoog", "Thoughts, Critical and Practical, on the Book of Daniel", "Uriah Smith", "eng"),
    ("awordforsabbath00smitgoog", "A Word for the Sabbath: or, False Theories Exposed", "Uriah Smith", "eng"),
    ("mans-nature-and-destiny-1884-review-and-herald", "Man's Nature and Destiny", "Uriah Smith", "eng"),
    ("synopsisofpresen00smit", "Synopsis of the Present Truth", "Uriah Smith", "eng"),
    ("sermonsonsabbat00andrgoog", "Sermons on the Sabbath and Law", "J. N. Andrews", "eng"),
    ("firstdaysabbath00andrgoog", "The First-day Sabbath (Preble and Andrews)", "J. N. Andrews", "eng"),
    ("autobiographyel00bategoog", "The Autobiography of Elder Joseph Bates", "Joseph Bates", "eng"),
    ("earlylifeandlat00whitgoog", "The Early Life and Later Experience and Labors of Elder Joseph Bates", "Joseph Bates", "eng"),
    ("TheSecondComingOfChristJamesWhite", "The Second Coming of Christ", "James White", "eng"),
    ("hisgloriousappea0000unse", "His Glorious Appearing: an Exposition of Matthew Twenty-Four", "James White", "eng"),
    ("lifesketchesanc00whitgoog", "Life Sketches: Ancestry, Early Life, Christian Experience and Extensive Labors", "James White", "eng"),
    ("bwb_T3-CBR-277", "The National Sunday Law", "A. T. Jones", "eng"),
    ("christ-and-his-righteousness-1893-echo-publishing", "Christ and His Righteousness", "E. J. Waggoner", "eng"),
    ("riseprogressofse0000loug", "Rise and Progress of the Seventh-day Adventists", "J. N. Loughborough", "eng"),
    ("isbn_9781162920146", "The Story of the Seer of Patmos", "S. N. Haskell", "eng"),
    ("evidencefromscr00millgoog", "Evidence from Scripture and History of the Second Coming of Christ about the Year 1843", "William Miller", "eng"),
    ("afamiliarexposi00millgoog", "A Familiar Exposition of the Twenty-fourth Chapter of Matthew", "William Miller", "eng"),
    ("abriefhistorywi00socigoog", "A Brief History of William Miller, the Great Pioneer in Adventual Faith", "William Miller", "eng"),
    ("statementfactsd00himegoog", "Statement of Facts Demonstrating the Rapid and Universal Spread of Second Advent Doctrines", "Joshua V. Himes", "eng"),
    ("lettertorevjlit00litcgoog", "Letter to Rev. J. Litch, on the Second Coming of Christ", "Charles Fitch", "eng"),
    ("creation-not-evolution", "Creation, Not Evolution", "Alonzo L. Baker and F. D. Nichol", "eng"),
    ("biblereadingsfor00tororich", "Bible Readings for the Home Circle", "Vários autores adventistas", "eng"),
]

HEADING = re.compile(r"^(?:CHAPTER|CHAP\.|LECTURE|SERMON|DISCOURSE|PART|SECTION|BOOK)\s+[IVXLC\d]+\b.*$", re.I)


def ocr_paragraphs(raw):
    """Paragraphs of an OCR text: the lines of a paragraph joined, hyphens at line ends mended, page numbers and running heads gone."""
    text = raw.replace("\r", "")
    text = re.sub(r"-\n(?=[a-z])", "", text)
    paragraphs = []
    for block in re.split(r"\n\s*\n", text):
        lines = [ln.strip() for ln in block.split("\n") if ln.strip()]
        lines = [ln for ln in lines if not re.fullmatch(r"[\divxlcIVXLC .\-–—_*]{1,8}", ln)]  # page numbers
        joined = re.sub(r"\s+", " ", " ".join(lines)).strip()
        if len(joined) < 3 or re.fullmatch(r"[\W\d_]*", joined):
            continue
        paragraphs.append(joined)
    # a running head repeats on many pages: a short line seen more than five times is dropped
    counts = {}
    for p in paragraphs:
        if len(p) < 60:
            counts[p] = counts.get(p, 0) + 1
    return [p for p in paragraphs if counts.get(p, 0) <= 5]


def sections_of(paragraphs, title):
    sections, current, heading = [], [], title
    for p in paragraphs:
        if len(p) < 90 and HEADING.match(p):
            if len(current) >= 3:
                sections.append((heading, current))
                current = []
            heading = p
            continue
        current.append(p)
    if current:
        sections.append((heading, current))
    if len(sections) < 3 and sum(len(s[1]) for s in sections) > 80:  # no chapter headings found: parts of about 60 paragraphs
        flat = [p for _, ps in sections for p in ps]
        sections = [(f"{title} — parte {n // 60 + 1}", flat[n:n + 60]) for n in range(0, len(flat), 60)]
    return sections


def main():
    catalog = read_json(CATALOG, {"version": 1, "books": []})
    books = {b["id"]: b for b in catalog.get("books", []) if isinstance(b, dict) and "id" in b}
    new = 0
    for ident, title, author, language in PIONEERS:
        book_id = "literature-archive-" + re.sub(r"[^a-z0-9]+", "-", ident.lower()).strip("-")
        if book_id in books and book_path(book_id, books[book_id]).is_file():
            continue
        cache = CACHE_DIR / f"archive-{ident}.txt"
        try:
            if cache.is_file():
                raw = cache.read_text(encoding="utf-8")
            else:
                try:
                    raw = fetch(f"https://archive.org/download/{ident}/{ident}_djvu.txt").decode("utf-8", "replace")
                except urllib.error.HTTPError:  # the OCR file is not always named after the identifier
                    files = json.loads(fetch(f"https://archive.org/metadata/{ident}"))["files"]
                    name = next(f["name"] for f in files if f["name"].endswith("_djvu.txt"))
                    raw = fetch(f"https://archive.org/download/{ident}/{urllib.parse.quote(name)}").decode("utf-8", "replace")
                CACHE_DIR.mkdir(parents=True, exist_ok=True)
                cache.write_text(raw, encoding="utf-8")
                time.sleep(2)
        except (urllib.error.URLError, TimeoutError, ConnectionError) as error:
            log(f"falhou {ident}: {error}")
            continue
        sections = sections_of(ocr_paragraphs(raw), title)
        if not sections:
            log(f"sem texto: {ident}")
            continue
        entry = {"id": book_id, "title": title, "author": author, "group": author, "language": language,
                 "origin": "Internet Archive (domínio público)", "source": f"https://archive.org/details/{ident}"}
        build([(entry, sections)])
        books[book_id] = entry
        save_catalog(books)
        new += 1
        log(f"{author} — {title}: {len(sections)} secções, {sum(len(p) for _, p in sections)} parágrafos")
    log(f"{new} livro(s) novo(s); {len(books)} na coleção.")


if __name__ == "__main__":
    sys.exit(main())
