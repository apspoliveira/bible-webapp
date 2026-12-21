#!/usr/bin/env python3
"""Theology articles that the user downloaded (PDF or Word) into ~/Transferências: added to the library as «Os meus livros».

The files are only read, never moved. Titles and authors come from the table ARTICLES (the file names are cut short). Same
catalogue as import_literature.py (data/study-books/literature.json); the Bible references are indexed, and the works show
in the theology library (run build_theology_index.py afterwards).

  PYTHONPATH=scripts .venv/bin/python scripts/import_local_articles.py [pasta]
"""

import re
import sys
import zipfile
from pathlib import Path

from import_article_sites import read_json
from import_literature import CATALOG, build, log, pdf_book, save_catalog
from study_book_paths import book_path, slugify

FOLDER = Path.home() / "Transferências"

# file name -> (title, author, language)
ARTICLES = {
    "A_Common_Sense_Call_to_Affirm_Ellen_Whit.pdf": ("A Common Sense Call to Affirm Ellen White…", "", "eng"),
    "Church_as_Community_Religiosity_and_Quee.pdf": ("Church as Community: Religiosity and Queer Identity Among Emerging Adults in Adventist Higher Education", "Chris N. Ngugi", "eng"),
    "Ellen_G_White_s_Trinitarian_Thoughts.pdf": ("Ellen G. White's Trinitarian Thoughts", "", "eng"),
    "Ellen_White_s_First_Message_About_the_Ap.pdf": ("Rediscovering the Forgotten Vision of 1845: Ellen White's First Message About the Apocrypha", "Matthew J. Korpman", "eng"),
    "From_Orthodoxy_to_Orthopraxis_A_Theologi.pdf": ("From Orthodoxy to Orthopraxis: A Theological Analysis of the Seventh-day Adventist Engagement with Development, Relief and Humanitarian Crises in Zimbabwe in the 21st Century", "Morris Mlambo", "eng"),
    "Is_the_Apocrypha_Scripture_for_Adventist.pdf": ("Is the Apocrypha Scripture for Adventists?", "", "eng"),
    "Jewelry_Adventist_Identity_and_Life_in_t.pdf": ("Jewelry, Adventist Identity and Life in t…", "", "eng"),
    "O_principio_da_articulacao_na_teologia_a.pdf": ("O princípio da articulação na teologia a… (Festschrift em homenagem a Alberto Timm)", "", "por"),
    "Satan_s_Captives_are_Burning_the_Bible_D.pdf": ("Satan's Captives are Burning the Bible: Did Ellen White Endorse the Apocrypha in 1849?", "Matthew J. Korpman", "eng"),
    "THE_IMPACT_OF_LUTHERAN_CHRISTOLOGY_ON_NU.pdf": ("The Impact of Lutheran Christology on Nurturing Discipleship", "Toma Naivalu", "eng"),
    "THE_STRUCTURAL_IMPOSSIBILITY_OF_RECONCIL.pdf": ("The Structural Impossibility of Reconciliation: William Miller's Rejection of Sabbath Doctrine as a Multi-Level Systemic Incompatibility, 1844–1849", "Osée Kamgang Toho", "eng"),
    "The_Apocrypha_Has_Light_for_the_Remnant.pdf": ("The Apocrypha Has «Light for the Remnant»: Have We Discovered a Lost Statement of Ellen White?", "Matthew J. Korpman", "eng"),
    "The_History_and_Development_of_Seventh_d.pdf": ("The History and Development of Seventh-day Adventist… in Thailand", "Osée Kamgang Toho", "eng"),
    "The_Nature_and_Necessity_Of_Systematic_T.pdf": ("The Nature and Necessity of Systematic Theology", "Yuanna R. J. Chany", "eng"),
    "The_Sanctuary_and_the_Mission_of_the_Chu.pdf": ("The Sanctuary and the Mission of the Church", "Justin Kim", "eng"),
    "Jesus_Christ_as_Lord_of_History.docx": ("Jesus Christ as Lord of History", "", "eng"),
    "A_BRIEF_ANALYSIS_OF_TIME_FACTS_IN_THE_AP.docx": ("A Brief Analysis of Time-Facts in the Apocalypse", "Morrison Lee", "eng"),
}
# not imported: 49_10_2_LA_SANTE… (in French, the verse finder knows eng/por/spa only), Chaij_Fernando_1966… (scanned; its text is unreadable), The_Apocalypse_as_Prophecy_Vol_3… (only the Academia login page),
# From_Orthodoxy…(1).pdf (copy of an article above), download_file(N).html (login pages)


def docx_book(path):
    xml = zipfile.ZipFile(path).read("word/document.xml").decode("utf-8", "replace")
    paragraphs = []
    for block in re.findall(r"<w:p[ >].*?</w:p>", xml, flags=re.S):
        text = "".join(re.findall(r"<w:t[^>]*>([^<]*)</w:t>", block))
        text = re.sub(r"\s+", " ", text.replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", '"')).strip()
        if text:
            paragraphs.append(text)
    return [("", paragraphs)]


def parts(sections, title):
    """Long single-section texts are cut into parts of 40 paragraphs so the reader has something to navigate by."""
    out = []
    for name, paragraphs in sections:
        if len(paragraphs) <= 60:
            out.append((name or title, paragraphs))
        else:
            out.extend((f"{name or title} — parte {n // 40 + 1}", paragraphs[n:n + 40]) for n in range(0, len(paragraphs), 40))
    return out


def main():
    folder = Path(sys.argv[1]) if len(sys.argv) > 1 else FOLDER
    catalog = read_json(CATALOG, {"version": 1, "books": []})
    books = {b["id"]: b for b in catalog.get("books", []) if isinstance(b, dict) and "id" in b}
    new = 0
    for name, (title, author, language) in ARTICLES.items():
        path = folder / name
        if not path.is_file():
            log(f"não encontrado: {name}")
            continue
        book_id = "literature-local-" + slugify(title)[:70]
        if book_id in books and book_path(book_id, books[book_id]).is_file():
            continue
        sections = docx_book(path) if path.suffix == ".docx" else pdf_book(path)[3]
        sections = parts(sections, title)
        if sum(len(p) for _, p in sections) < 5:
            log(f"sem texto legível: {name}")
            continue
        entry = {"id": book_id, "title": title, "author": author, "group": author or "Os meus livros", "language": language,
                 "origin": "Os meus livros", "source": "", "mtime": int(path.stat().st_mtime)}
        build([(entry, sections)])
        books[book_id] = entry
        save_catalog(books)
        new += 1
        log(f"{author or '—'} — {title[:70]}: {len(sections)} secções")
    log(f"{new} artigo(s) novo(s).")


if __name__ == "__main__":
    main()
