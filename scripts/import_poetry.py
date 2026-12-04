#!/usr/bin/env python3
"""Import Adventist poetry, each poem with one or more Bible verses.

Each collection is saved in data/poesia/<id>.json and then turned into study
books (data/study-books/poesia/poetry-*.json, catalogue
data/study-books/poetry.json), read in study-library.html?collection=poetry:
one book per hymnal or author, one chapter per poem, with its verses at the end.

Collections:

  practicapoetica  Poems and hymns of practicapoetica.com (Adventist and early
                   American hymnody). Only poems with at least one comment are
                   kept; the comments go with them (shown in the background).
  pioneiros        "Poems: with a Sketch of the Life and Experience of Annie R.
                   Smith" (1871): poems by Rebekah, Annie R. and Uriah Smith,
                   public domain (Project Gutenberg #34752). The book has no
                   comments.

Every poem gets verses from:
  1. «poema» / «comentario»: references written in the poem (or its heading)
     or in its comments, e.g. "Isa. 1:19", "2 Cor 10:4"; consecutive verses
     become one range ("22.41.10-13");
  2. «semelhante»: the King James verses whose words are closest to the poem
     (TF-IDF), since many hymns paraphrase Scripture. The closest one is used
     when nothing is cited; others only if clearly close (>= STRONG_SIMILARITY).

Run: python import_poetry.py [--colecao practicapoetica|pioneiros|todas]
"""

import argparse
import html
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time
import urllib.request

HERE = Path(__file__).resolve().parent.parent
OUTPUT_DIR = HERE / "data" / "poesia"
SOURCES_DIR = OUTPUT_DIR / "fontes"
USER_AGENT = "Mozilla/5.0 (compatible; study-library-importer)"
MAX_SIMILAR = 3
MIN_SIMILARITY = 0.12
STRONG_SIMILARITY = 0.2

PRACTICA = "https://practicapoetica.com"
GUTENBERG_ID = 34752
GUTENBERG_URLS = [
    "https://www.gutenberg.org/cache/epub/34752/pg34752.txt",
    "https://gutenberg.pglaf.org/3/4/7/5/34752/34752.txt",
]

COLLECTIONS = {
    "practicapoetica": {
        "title": "Practica Poetica",
        "description": "Hinos e poemas adventistas e da hinódia americana antiga, com os comentários dos leitores.",
        "source": PRACTICA,
    },
    "pioneiros": {
        "title": "Pioneiros: Annie, Rebekah e Uriah Smith",
        "description": "Poems: with a Sketch of the Life and Experience of Annie R. Smith (1871), domínio público.",
        "source": f"https://www.gutenberg.org/ebooks/{GUTENBERG_ID}",
    },
}

STOPWORDS = set("""
a about above after again against all am an and any are as at be because been before being below between both but by
can could did do does doing down during each few for from further had has have having he her here hers herself him
himself his how i if in into is it its itself just me more most my myself no nor not now of off on once only or other
our ours ourselves out over own same she should so some such than that the their theirs them themselves then there
these they this those through to too under until up very was we were what when where which while who whom why will
with would you your yours yourself yourselves thee thou thy thine ye unto shall hath doth art o oh upon let us one
shalt wilt hast didst saith said also even yea lo behold every may might must come came go went say
""".split())


def fetch(url):
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=120) as response:
        body = response.read()
        headers = response.headers
    time.sleep(0.5)
    return body, headers


# ---------------------------------------------------------------- verses

def explicit_references(texts):
    """Verse keys ('book.chapter.verse', book 0-based) cited in each text, in order."""
    script = ("const { findReferences } = require('./scripts/build_study_book.js');"
              "const texts = JSON.parse(require('fs').readFileSync(0, 'utf8'));"
              "console.log(JSON.stringify(texts.map(t => findReferences(t, 'eng'))));")
    result = subprocess.run(["node", "-e", script], input=json.dumps(texts), cwd=HERE,
                            capture_output=True, text=True, check=True, encoding="utf-8")
    return json.loads(result.stdout)


def kjv_verses():
    bible = json.loads((HERE / "data" / "bible_kjv.json").read_text(encoding="utf-8-sig"))
    keys, texts = [], []
    for book_index, book in enumerate(bible):
        for chapter_index, chapter in enumerate(book["chapters"]):
            for verse_index, verse in enumerate(chapter):
                verse = re.sub(r"\{[^}]*:[^}]*\}", "", verse).replace("{", "").replace("}", "")
                keys.append(f"{book_index}.{chapter_index + 1}.{verse_index + 1}")
                texts.append(verse)
    return keys, texts


_KJV = None


def similar_verses(poems):
    """For each poem, [(key, score)] of the closest KJV verses, best first."""
    global _KJV
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.metrics.pairwise import linear_kernel

    if _KJV is None:
        keys, texts = kjv_verses()
        vectorizer = TfidfVectorizer(stop_words=list(STOPWORDS), token_pattern=r"(?u)\b[a-zA-Z]{3,}\b",
                                     sublinear_tf=True, min_df=2)
        _KJV = (keys, vectorizer, vectorizer.fit_transform(texts))
    keys, vectorizer, matrix = _KJV
    queries = vectorizer.transform([(poem["title"] + " ") * 2 + poem["text"] for poem in poems])
    results = []
    for row in range(queries.shape[0]):
        scores = linear_kernel(queries[row], matrix).ravel()
        best = scores.argsort()[::-1][:MAX_SIMILAR * 3]
        results.append([(keys[i], float(scores[i])) for i in best if scores[i] >= MIN_SIMILARITY])
    return results


def collapse_ranges(keys):
    """['22.41.10','22.41.11','22.41.12','5.1.1'] -> ['22.41.10-12','5.1.1'] (order kept)."""
    out = []
    for key in keys:
        book, chapter, verse = key.split(".")
        if out:
            last_book, last_chapter, last_verses = out[-1].split(".")
            last_end = int(last_verses.split("-")[-1])
            if (last_book, last_chapter) == (book, chapter) and int(verse) == last_end + 1:
                out[-1] = f"{book}.{chapter}.{last_verses.split('-')[0]}-{verse}"
                continue
        out.append(key)
    return out


def unique(keys):
    seen, out = set(), []
    for key in keys:
        if key not in seen:
            seen.add(key)
            out.append(key)
    return out


def assign_verses(poems, heading_texts=None):
    """Sets poem['verses'] = [{ref, source, score?}] for every poem."""
    heading_texts = heading_texts or [""] * len(poems)
    in_poem = explicit_references([h + "\n" + p["text"] for h, p in zip(heading_texts, poems)])
    in_comments = explicit_references(["\n".join(c["text"] for c in p.get("comments", [])) for p in poems])
    similar = similar_verses(poems)
    for poem, own, others, close in zip(poems, in_poem, in_comments, similar):
        verses = [{"ref": ref, "source": "poema"} for ref in collapse_ranges(unique(own))]
        comment_only = [key for key in unique(others) if key not in own]
        verses += [{"ref": ref, "source": "comentario"} for ref in collapse_ranges(comment_only)]
        cited = {key for key in own + others}
        for rank, (key, score) in enumerate(close):
            if len(verses) >= MAX_SIMILAR or key in cited:
                continue
            if (rank == 0 and not verses) or score >= STRONG_SIMILARITY:
                verses.append({"ref": key, "source": "semelhante", "score": round(score, 3)})
        poem["verses"] = verses


# ---------------------------------------------------------------- practicapoetica

def wp_all(endpoint, fields):
    items, page, total = [], 1, 1
    while page <= total:
        body, headers = fetch(f"{PRACTICA}/wp-json/wp/v2/{endpoint}?per_page=100&page={page}&_fields={fields}")
        items += json.loads(body.decode("utf-8"))
        total = int(headers.get("X-WP-TotalPages") or 1)
        page += 1
    return items


def html_to_text(markup):
    """Poem HTML -> text keeping its lines and stanzas."""
    text = re.sub(r"(?is)<(script|style|audio|figure)[^>]*>.*?</\1>", "", markup)
    text = re.sub(r"(?i)<br\s*/?>", "\n", text)
    text = re.sub(r"(?i)</(p|div|h\d|li)>", "\n\n", text)
    text = html.unescape(re.sub(r"<[^>]+>", "", text)).replace("\xa0", " ")
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.split("\n")]
    lines = [line for line in lines if not re.fullmatch(r"(https?://\S+|Download:.*|Instrumentation:.*)", line)]
    text = re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip()
    # Sites that put each line in its own <p> give one-line "stanzas": then the
    # lines belong together, and a numbered verse ("2. O Shepherd…") or a
    # chorus label starts a new stanza.
    blocks = text.split("\n\n")
    if len(blocks) > 4 and sum(1 for b in blocks if "\n" not in b) > 0.8 * len(blocks):
        text = re.sub(r"\n(?=\d+\.\s|(?:Chorus|Refrain)\b)", "\n\n", "\n".join(blocks))
    return text


def practicapoetica_poems():
    pages = wp_all("pages", "id,parent,title,link,content")
    comments = wp_all("comments", "id,post,author_name,date,content")
    parents = {page["parent"] for page in pages if page.get("parent")}
    by_page = {}
    for comment in comments:
        text = html_to_text(comment["content"]["rendered"])
        if text:
            by_page.setdefault(comment["post"], []).append({
                "author": html.unescape(comment.get("author_name") or "Anónimo"),
                "date": (comment.get("date") or "")[:10],
                "text": text,
            })
    poems = []
    for page in pages:
        link = page.get("link") or ""
        title = html.unescape(page["title"]["rendered"]).strip()
        # Articles, section pages (parents of others) and the year-titled
        # pages that introduce a hymnal ("1843: The Millennial Harp") are not poems.
        if (page["id"] not in by_page or "/articles/" in link or page["id"] in parents
                or re.match(r"\d{4}\b", title)):
            continue
        markup = page["content"]["rendered"]
        text = html_to_text(markup)
        if len(text) < 40:
            continue
        section = link.replace(PRACTICA, "").strip("/").split("/")[:-1]
        poems.append({
            "id": f"pp-{page['id']}",
            "title": title,
            "link": link,
            "section": " / ".join(part.replace("-", " ").title() for part in section),
            "text": text,
            "comments": sorted(by_page[page["id"]], key=lambda c: c["date"]),
        })
    print(f"practicapoetica: {len(pages)} páginas, {len(comments)} comentários")
    return poems, None


# ---------------------------------------------------------------- pioneiros (Gutenberg)

def gutenberg_text():
    cache = SOURCES_DIR / f"pg{GUTENBERG_ID}.txt"
    if not cache.exists():
        for url in GUTENBERG_URLS:
            try:
                body, _ = fetch(url)
            except OSError as error:
                print(f"  {url}: {error}")
                continue
            if b"START OF TH" in body:
                SOURCES_DIR.mkdir(parents=True, exist_ok=True)
                cache.write_bytes(body)
                break
        else:
            raise SystemExit("Não foi possível descarregar o livro do Project Gutenberg.")
    return cache.read_text(encoding="utf-8", errors="replace").replace("\r", "")


AUTHOR_HEADINGS = {
    "POEMS.": "Rebekah Smith",
    "POEMS, BY ANNIE R. SMITH.": "Annie R. Smith",
    "POEMS, BY URIAH SMITH.": "Uriah Smith",
}


def parse_pioneer_book(text):
    """The 1871 book -> [{title, subtitle, author, text}]. Titles are centred
    lines after two or more blank lines; the life sketch and index are skipped."""
    body = text.split("*** START OF", 1)[1].split("\n", 1)[1].split("*** END OF", 1)[0]
    lines = body.split("\n")
    centred = lambda line: len(line) - len(line.lstrip(" ")) >= 8 and line.strip()
    poems, author, current = [], None, None
    for i, line in enumerate(lines):
        blank_before = i >= 2 and not lines[i - 1].strip() and not lines[i - 2].strip()
        stripped = line.strip()
        if len(line) - len(line.lstrip(" ")) >= 12 and stripped and blank_before:
            if stripped in AUTHOR_HEADINGS:
                author, current = AUTHOR_HEADINGS[stripped], None
                continue
            if stripped in ("A BRIEF SKETCH", "INDEX."):
                author, current = None, None
                continue
            if author:
                current = {"title": stripped.rstrip("."), "head": [], "body": [], "author": author,
                           "in_head": True}
                poems.append(current)
                continue
        if not current:
            continue
        if current["in_head"]:
            # Subtitle lines follow the title until two blank lines in a row.
            if stripped:
                current["head"].append(stripped)
            elif not lines[i - 1].strip():
                current["in_head"] = False
            continue
        if centred(line) and len(line) - len(line.lstrip(" ")) >= 12 and current["body"] and current["body"][-1].strip():
            current["body"][-1] = current["body"][-1].rstrip() + " " + stripped   # wrapped long line
            continue
        current["body"].append(line.rstrip())
    out = []
    for poem in poems:
        subtitle = " ".join(poem["head"])
        by = re.match(r"BY (.+?)\.?$", subtitle)
        author = poem["author"]
        if by:
            author, subtitle = by.group(1).title(), ""
        stanzas = "\n".join(line[2:] if line.startswith("  ") else line for line in poem["body"])
        stanzas = re.sub(r"\n{3,}", "\n\n", stanzas).strip()
        title = poem["title"].strip('"').rstrip(".,").strip()
        if title == "Lines" and subtitle:
            title, subtitle = f"Lines: {subtitle.rstrip('.')}", ""
        if len(stanzas) >= 40:
            out.append({"title": title, "subtitle": subtitle, "author": author, "text": stanzas})
    return out


def roman_to_arabic(text):
    """'Rev. xii, 12' -> 'Rev. 12:12' so the reference finder sees it."""
    values = {"i": 1, "v": 5, "x": 10, "l": 50, "c": 100}

    def convert(match):
        numeral, total = match.group(2).lower(), 0
        for a, b in zip(numeral, numeral[1:] + " "):
            total += -values[a] if b != " " and values[b] > values[a] else values[a]
        return f"{match.group(1)} {total}:{match.group(3)}"
    return re.sub(r"([A-Z][a-z]+\.?)\s+([ivxlc]+),\s*(\d+)", convert, text)


def pioneer_poems():
    poems, headings = [], []
    for index, poem in enumerate(parse_pioneer_book(gutenberg_text()), 1):
        slug = re.sub(r"[^a-z0-9]+", "-", poem["title"].lower()).strip("-")[:50]
        poems.append({
            "id": f"smith-{index:03d}-{slug}",
            "title": poem["title"],
            "subtitle": poem["subtitle"],
            "author": poem["author"],
            "link": COLLECTIONS["pioneiros"]["source"],
            "section": f"Poems (1871) / {poem['author']}",
            "text": poem["text"],
            "comments": [],
        })
        headings.append(roman_to_arabic(poem["subtitle"]))
    return poems, headings


# ---------------------------------------------------------------- output

def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    os.replace(temporary, path)


KJV_NAMES = None


def kjv_name(book_index):
    global KJV_NAMES
    if KJV_NAMES is None:
        bible = json.loads((HERE / "data" / "bible_kjv.json").read_text(encoding="utf-8-sig"))
        # "Song of Solomon" is not recognised by the reference finder; "Song" is.
        KJV_NAMES = ["Song" if book["name"] == "Song of Solomon" else book["name"] for book in bible]
    return KJV_NAMES[book_index]


def verse_label(ref):
    """'38.3.16-17' -> 'Malachi 3:16-17' (English, so the reader links it)."""
    book, chapter, verses = ref.split(".")
    return f"{kjv_name(int(book))} {chapter}:{verses}"


def nice_title(text):
    """'Songs Of Hope And Trust' -> 'Songs of Hope and Trust', 'Sda' -> 'SDA'."""
    words = re.sub(r"\bSda\b", "SDA", text).split(" ")
    small = {"of", "and", "the", "in", "with", "a", "for", "to"}
    return " ".join(w.lower() if i and w.lower() in small else w for i, w in enumerate(words))


def poetry_books(collection_id, poems):
    """Groups a collection's poems into books: one per hymnal (practicapoetica)
    or per author (pioneiros). -> [(book_id, title, [poem, ...])]"""
    groups = {}
    for poem in poems:
        if collection_id == "pioneiros":
            name = poem["author"]
        else:
            parts = poem["section"].split(" / ")
            name = nice_title(parts[1] if len(parts) > 1 else parts[0] or "Practica Poetica")
        groups.setdefault(name, []).append(poem)
    books = []
    for name, items in groups.items():
        if collection_id != "pioneiros":       # the 1871 book keeps its own order
            items.sort(key=lambda p: (p["section"], p["title"].casefold()))
        slug = re.sub(r"[^a-z0-9]+", "-", name.casefold()).strip("-")
        books.append((f"poetry-{collection_id}-{slug}", name, items))
    return books


def build_study_book(book_id, title, poems):
    """Study-book JSON (as build_study_book.js makes): one section per poem;
    its lines are the poem and, at the end, its Bible verses."""
    lines, sections, used = [], [], {}
    for poem in poems:
        heading = poem["title"]
        used[heading] = used.get(heading, 0) + 1
        if used[heading] > 1:
            heading += f" ({used[heading]})"
        sections.append({"title": heading, "start": len(lines)})
        if poem.get("subtitle"):
            lines += [poem["subtitle"], ""]
        lines += poem["text"].split("\n")
        lines.append("")
        for sources, label in [
            ({"poema", "fonte"}, "Referências indicadas no texto ou na fonte"),
            ({"comentario"}, "Referências indicadas nos comentários"),
            ({"semelhante"}, "Sugestões automáticas por semelhança de palavras (não confirmadas)"),
        ]:
            refs = [verse_label(v["ref"]) for v in poem["verses"] if v["source"] in sources]
            if refs:
                lines.append(f"{label}: " + "; ".join(refs))
        lines.append("")
    references = {}
    for index, keys in enumerate(explicit_references(lines)):
        for key in keys:
            references.setdefault(key, []).append(index)
    return {"version": 1, "id": book_id, "title": title, "language": "eng",
            "lines": lines, "sections": sections, "references": references}


def write_study_books():
    """data/poesia/<collection>.json -> data/study-books/poesia/poetry-*.json and
    the catalogue data/study-books/poetry.json (study-library.html?collection=poetry)."""
    sys.path.insert(0, str(HERE))
    from study_book_paths import STUDY_BOOK_DIR, book_path

    catalog = []
    for collection_id, info in COLLECTIONS.items():
        path = OUTPUT_DIR / f"{collection_id}.json"
        if not path.exists():
            continue
        poems = json.loads(path.read_text(encoding="utf-8"))["poems"]
        for book_id, name, items in poetry_books(collection_id, poems):
            title = f"{name} ({info['title']})" if collection_id == "practicapoetica" else f"Poemas de {name} (1871)"
            write_json(book_path(book_id), build_study_book(book_id, title, items))
            catalog.append({"id": book_id, "title": title, "language": "eng",
                            "group": info["title"], "poems": len(items)})
    write_json(STUDY_BOOK_DIR / "poetry.json", {"version": 1, "books": catalog})
    print(f"{len(catalog)} livros de poesia em data/study-books/poesia")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--colecao", choices=[*COLLECTIONS, "todas"], default="todas")
    args = parser.parse_args()
    loaders = {"practicapoetica": practicapoetica_poems, "pioneiros": pioneer_poems}
    for collection_id in (COLLECTIONS if args.colecao == "todas" else [args.colecao]):
        poems, headings = loaders[collection_id]()
        assign_verses(poems, headings)
        poems = [poem for poem in poems if poem["verses"]]
        info = COLLECTIONS[collection_id]
        write_json(OUTPUT_DIR / f"{collection_id}.json",
                   {"version": 1, "id": collection_id, "title": info["title"], "source": info["source"],
                    "poems": poems})
        cited = sum(1 for p in poems if any(v["source"] != "semelhante" for v in p["verses"]))
        print(f"{collection_id}: {len(poems)} poesias ({cited} com versículos citados no poema ou nos comentários)")
    write_study_books()


if __name__ == "__main__":
    main()
