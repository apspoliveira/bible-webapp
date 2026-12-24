"""Most cited verses per source of the app: library collections, videos/audios/social posts, the theology library,
topical dictionaries (Nave, Torrey, Thompson) and cross references (TSK).

Every function returns {"ref": "b.c.v" (book from 0, chapter and verse from 1): [items, mentions]}: `items` = how many different
books/videos/topics cite the verse, `mentions` = how many times (paragraph or moment). Nothing is stored; the callers cache.
"""
import json
import re
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
REF = re.compile(r"\d+\.\d+\.\d+")


def from_book_refs(books, refs):
    """library_index() shape: refs {"b.c.v": [(book index, line)]}."""
    out = {}
    for ref, hits in refs.items():
        if REF.fullmatch(ref) and hits:
            out[ref] = [len({book for book, _ in hits}), len(hits)]
    return out


def from_videos(videos, refs, keep):
    """youtube_index() shape; `keep(item)` chooses the entries of a scope."""
    allowed = [keep(v) for v in videos]
    out = {}
    for ref, hits in refs.items():
        hits = [h for h in hits if allowed[h[0]]]
        if REF.fullmatch(ref) and hits:
            out[ref] = [len({video for video, _ in hits}), len(hits)]
    return out


def from_topic_file(name, prefix):
    """data/<name>_refs.js: window.<PREFIX>_VERSES = {"b.c.v": [topic index…]}."""
    text = (DATA / f"{name}_refs.js").read_text(encoding="utf-8")
    start = text.index(f"window.{prefix}_VERSES=") + len(f"window.{prefix}_VERSES=")
    verses = json.loads(text[start:].rstrip().rstrip(";"))
    return {ref: [len(set(topics)), len(topics)] for ref, topics in verses.items() if REF.fullmatch(ref) and topics}


def from_tsk():
    """data/tsk_refs.js: how many verses point to each verse (cross-reference targets, ranges expanded)."""
    text = (DATA / "tsk_refs.js").read_text(encoding="utf-8")
    table = json.loads(text[text.index("window.TSK_REFS =") + 17:].rstrip().rstrip(";"))
    counts = {}
    for book in table:
        for c_index, chapter in enumerate(book):
            for v_index, targets in enumerate(chapter):
                for tb, tc, v1, v2 in targets:
                    for v in range(v1, min(v2, v1 + 30) + 1):
                        key = f"{tb}.{tc}.{v}"
                        counts[key] = counts.get(key, 0) + 1
    return {ref: [n, n] for ref, n in counts.items()}


def from_theology():
    """data/study-books/theology-index.json: the verses cited by each work of the theology library."""
    items = json.loads((DATA / "study-books" / "theology-index.json").read_text(encoding="utf-8"))["items"]
    counts = {}
    for item in items:
        for ref in set(item.get("v") or []):
            if REF.fullmatch(ref):
                counts[ref] = counts.get(ref, 0) + 1
    return {ref: [n, n] for ref, n in counts.items()}


def from_sabbath(book_path, catalog):
    """Sabbath School lesson books (data/study-books/sabbath.json): [{id, …}] -> verses cited by lesson book."""
    counts = {}
    for item in catalog:
        try:
            data = json.loads(book_path(item["id"], item, DATA / "study-books").read_text(encoding="utf-8"))
        except (OSError, ValueError, KeyError):
            continue
        for ref, lines in (data.get("references") or {}).items():
            if REF.fullmatch(ref) and isinstance(lines, list) and lines:
                c = counts.setdefault(ref, [0, 0])
                c[0] += 1
                c[1] += len(lines)
    return counts


_NAMES = ("Genesis|Gen Exodus|Ex|Exod Leviticus|Lev Numbers|Num Deuteronomy|Deut Joshua|Josh Judges|Judg Ruth "
          "1Samuel|1Sam 2Samuel|2Sam 1Kings|1Kgs 2Kings|2Kgs 1Chronicles|1Chron|1Chr 2Chronicles|2Chron|2Chr Ezra "
          "Nehemiah|Neh Esther|Esth Job Psalms|Psalm|Ps Proverbs|Prov Ecclesiastes|Eccl Song|Cant Isaiah|Isa "
          "Jeremiah|Jer Lamentations|Lam Ezekiel|Eze|Ezek Daniel|Dan Hosea|Hos Joel Amos Obadiah|Obad Jonah Micah|Mic "
          "Nahum|Nah Habakkuk|Hab Zephaniah|Zeph Haggai|Hag Zechariah|Zech Malachi|Mal Matthew|Matt Mark Luke John "
          "Acts Romans|Rom 1Corinthians|1Cor 2Corinthians|2Cor Galatians|Gal Ephesians|Eph Philippians|Phil "
          "Colossians|Col 1Thessalonians|1Thess 2Thessalonians|2Thess 1Timothy|1Tim 2Timothy|2Tim Titus "
          "Philemon|Phlm Hebrews|Heb James|Jas 1Peter|1Pet 2Peter|2Pet 1John 2John 3John Jude Revelation|Rev").split()
BOOK_NAMES = {}
for _i, _group in enumerate(_NAMES):
    for _name in _group.split("|"):
        BOOK_NAMES[_name.lower()] = _i
CITATION = re.compile(r"\b((?:[123]\s)?[A-Z][a-z]+)\.?\s+(\d{1,3}):(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?")


def from_commentary(directory, bible_chapters):
    """SDA Bible Commentary (data/commentary/*.json): verses cited in the text of its paragraphs.
    items = commentary entries (a book/chapter/verse's comment) that cite the verse; mentions = times cited."""
    counts = {}
    for path in sorted(Path(directory).glob("*.json")):
        try:
            entries = json.loads(path.read_text(encoding="utf-8")).get("entries") or {}
        except (OSError, ValueError):
            continue
        for chapter, verses in entries.items():
            for verse, blocks in verses.items():
                seen = set()
                for block in blocks:
                    for paragraph in block.get("paragraphs") or []:
                        for m in CITATION.finditer(paragraph if isinstance(paragraph, str) else ""):
                            book = BOOK_NAMES.get(m.group(1).lower().replace(" ", ""))
                            c, v1 = int(m.group(2)), int(m.group(3))
                            if book is None or not 1 <= c <= len(bible_chapters[book]):
                                continue
                            v2 = min(int(m.group(4) or v1), v1 + 30, bible_chapters[book][c - 1])
                            for v in range(v1, max(v1, v2) + 1):
                                if v > bible_chapters[book][c - 1]:
                                    break
                                key = f"{book}.{c}.{v}"
                                entry = counts.setdefault(key, [0, 0])
                                entry[1] += 1
                                if (key, path.name, chapter, verse) not in seen:
                                    seen.add((key, path.name, chapter, verse))
                                    entry[0] += 1
    return counts
