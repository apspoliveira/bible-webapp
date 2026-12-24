"""Loopback-only dev server for the webapp and local PDF resources."""
import http.server
import json
import os
import re
import socketserver
import subprocess
import threading
import time
import unicodedata
from functools import lru_cache
from pathlib import Path
from urllib.parse import urlsplit, parse_qs

import pymupdf
import musixmatch

PDF_PATH = Path.home() / "Downloads" / "en_DA.pdf"
PDF_DOCUMENT = None
COMMENTARY_DIR = Path.home() / "Downloads" / "SdaBibleCommentary1980"
DATA_DIR = Path(__file__).resolve().parent / "data"
STUDY_BOOK_DIR = Path(__file__).resolve().parent / "data" / "study-books"
ROOT = Path(__file__).resolve().parent
STARTED = time.time()


def source_changed_at():
    """Newest change in the server code: later than STARTED means the running server is out of date."""
    newest = 0.0
    for path in [Path(__file__), *(ROOT / "scripts").glob("*.py")]:
        try:
            newest = max(newest, path.stat().st_mtime)
        except OSError:
            pass
    return newest

from study_book_paths import book_path  # noqa: E402  (one folder per collection)
RESOURCE_BOOK_CATALOG = STUDY_BOOK_DIR / "resource-books.json"
MAGAZINE_CATALOG = STUDY_BOOK_DIR / "magazines.json"
YOUTUBE_CATALOG = STUDY_BOOK_DIR / "youtube.json"
POETRY_CATALOG = STUDY_BOOK_DIR / "poetry.json"
YOUTUBE_LISTINGS_DIR = Path(__file__).resolve().parent / "data" / "youtube" / "listings"
DISSERTATION_CATALOG = STUDY_BOOK_DIR / "dissertations.json"
SABBATH_CATALOG = STUDY_BOOK_DIR / "sabbath.json"
LITERATURE_CATALOG = STUDY_BOOK_DIR / "literature.json"  # scripts/import_literature.py
COMMENTARY_FILES = {
    "intro": "SdaBc-1 (00) Introduction.pdf",
    "genesis": "SdaBc-1 (01) Genesis.pdf",
    "exodus": "SdaBc-1 (02) Exodus.pdf",
    "leviticus": "SdaBc-1 (03) Leviticus.pdf",
    "numbers": "SdaBc-1 (04) Numbers.pdf",
    "deuteronomy": "SdaBc-1 (05) Deuteronomy.pdf",
    "intro2": "SdaBc-2 (00) The Ancient World (c.1400-586bc), Heb. Calendar (OT), Bible Chronology; Exodus to Exile.pdf",
    "joshua": "SdaBc-2 (06) Joshua.pdf",
    "judges": "SdaBc-2 (07) Judges.pdf",
    "ruth": "SdaBc-2 (08) Ruth.pdf",
    "1samuel": "SdaBc-2 (09) 1-Samuel.pdf",
    "2samuel": "SdaBc-2 (10) 2-Samuel.pdf",
    "1kings": "SdaBc-2 (11) 1-Kings.pdf",
    "2kings": "SdaBc-2 (12) 2-Kings.pdf",
    "intro3a": "SdaBc-3 (00a) Poetry and Music in the Bible.pdf",
    "intro3b": "SdaBc-3 (00b) The Ancient World (c.586-400bc).pdf",
    "1chronicles": "SdaBc-3 (13) 1-Chronicles.pdf",
    "2chronicles": "SdaBc-3 (14) 2-Chronicles.pdf",
    "ezra": "SdaBc-3 (15) Ezra.pdf",
    "nehemiah": "SdaBc-3 (16) Nehemiah.pdf",
    "esther": "SdaBc-3 (17) Esther.pdf",
    "job": "SdaBc-3 (18) Job.pdf",
    "psalms": "SdaBc-3 (19) Psalms.pdf",
    "proverbs": "SdaBc-3 (20) Proverbs (COMPLETE).pdf",
    "ecclesiastes": "SdaBc-3 (21) Ecclesiastes.pdf",
    "songofsolomon": "SdaBc-3 (22) The Song of Solomon.pdf",
    "intro4": "SdaBc-4 (00) Chronology of Old Testament Prophets.pdf",
    "isaiah": "SdaBc-4 (23) Isaiah.pdf",
    "jeremiah": "SdaBc-4 (24) Jeremiah.pdf",
    "lamentations": "SdaBc-4 (25) Lamentations of Jeremiah.pdf",
    "ezekiel": "SdaBc-4 (26) Ezekiel.pdf",
    "daniel": "SdaBc-4 (27) Daniel.pdf",
    "hosea": "SdaBc-4 (28) Hosea.pdf",
    "joel": "SdaBc-4 (29) Joel.pdf",
    "amos": "SdaBc-4 (30) Amos.pdf",
    "obadiah": "SdaBc-4 (31) Obadiah.pdf",
    "jonah": "SdaBc-4 (32) Jonah.pdf",
    "micah": "SdaBc-4 (33) Micah.pdf",
    "nahum": "SdaBc-4 (34) Nahum.pdf",
    "habakkuk": "SdaBc-4 (35) Habakkuk.pdf",
    "zephaniah": "SdaBc-4 (36) Zephaniah.pdf",
    "haggai": "SdaBc-4 (37) Haggai.pdf",
    "zechariah": "SdaBc-4 (38) Zechariah.pdf",
    "malachi": "SdaBc-4 (39) Malachi.pdf",
    "intro5a": "SdaBc-5 (00a) Between the Testaments ; 1st Cent. Jews ; Ancient Jewish Lit. ; NT Languages, Mss and Canon ; Bible Criticism.pdf",
    "intro5b": "SdaBc-5 (00b) Fourfold Gospel Narrative ; NT Chronology.pdf",
    "matthew": "SdaBc-5 (40) Matthew.pdf",
    "mark": "SdaBc-5 (41) Mark.pdf",
    "luke": "SdaBc-5 (42) Luke.pdf",
    "john": "SdaBc-5 (43) John.pdf",
    "intro6a": "SdaBc-6 (00a) The Early Christian Church.pdf",
    "intro6b": "SdaBc-6 (00b) Roman History in New Testament Times.pdf",
    "intro6c": "SdaBc-6 (00c) Chronology of the Acts and Pauline Epistles.pdf",
    "acts": "SdaBc-6 (44) Acts.pdf",
    "romans": "SdaBc-6 (45) Romans.pdf",
    "1corinthians": "SdaBc-6 (46) 1 Corinthians.pdf",
    "2corinthians": "SdaBc-6 (47) 2 Corinthians.pdf",
    "galatians": "SdaBc-6 (48) Galatians.pdf",
    "ephesians": "SdaBc-6 (49) Ephesians.pdf",
    "intro7a": "SdaBc-7 (00a) The Medieval Church.pdf",
    "intro7b": "SdaBc-7 (00b) John and the Isle of Patmos.pdf",
    "philippians": "SdaBc-7 (50) Phillippians.pdf",
    "colossians": "SdaBc-7 (51) Colossians.pdf",
    "1thessalonians": "SdaBc-7 (52) 1 Thessalonians.pdf",
    "2thessalonians": "SdaBc-7 (53) 2 Thessalonians.pdf",
    "1timothy": "SdaBc-7 (54) 1 Timothy.pdf",
    "2timothy": "SdaBc-7 (55) 2 Timothy.pdf",
    "titus": "SdaBc-7 (56) Titus.pdf",
    "philemon": "SdaBc-7 (57) Philemon.pdf",
    "hebrews": "SdaBc-7 (58) Hebrews.pdf",
    "james": "SdaBc-7 (59) James.pdf",
    "1peter": "SdaBc-7 (60) 1 Peter.pdf",
    "2peter": "SdaBc-7 (61) 2 Peter.pdf",
    "1john": "SdaBc-7 (62) 1 John.pdf",
    "2john": "SdaBc-7 (63-64) 2-3 John.pdf",
    "3john": "SdaBc-7 (63-64) 2-3 John.pdf",
    "jude": "SdaBc-7 (65) Jude.pdf",
    "revelation": "SdaBc-7 (66) Revelation.pdf",
}
COMMENTARY_INTRODUCTIONS = frozenset((
    "intro", "intro2", "intro3a", "intro3b", "intro4", "intro5a", "intro5b",
    "intro6a", "intro6b", "intro6c", "intro7a", "intro7b",
))

SINGLE_CHAPTER_STARTS = {
    "philemon": "1. Paul.",
    "2john": "1. Elder.",
    "3john": "1. The elder.",
    "jude": "1. Jude.",
}

YOUTUBE_INDEX_LOCK = threading.Lock()
YOUTUBE_INDEX = {"stamp": None, "videos": [], "refs": {}}
# references of each imported transcript, by id and file time (see
# youtube_index); kept on disk next to the catalogue so a restart does not read
# every transcript again
YOUTUBE_REFERENCE_CACHE = {"file": None, "items": {}}
YOUTUBE_REF = re.compile(r"\d{1,2}\.\d{1,3}\.\d{1,3}")
SOCIAL_PLATFORMS = frozenset({"instagram", "whatsapp", "facebook"})  # shown in their own tab, not among videos and audios
MAX_NEAR_WINDOW = 6 * 3600  # /youtube-verses?window=: "the whole video"
TRANSLATION_LOCK = threading.Lock()
TRANSLATION_CONDITION = threading.Condition(TRANSLATION_LOCK)
EXCERPT_WAITERS = 0
MAX_BOOK_TRANSLATION_CHARS = 1_000_000


def _split_translation_chunks(text, max_chars=1500):
    if len(text) <= max_chars:
        return [text]
    chunks = []
    current = []
    current_len = 0
    for block in re.split(r"(\n\s*\n)", text):
        if not block:
            continue
        if len(block) > max_chars:
            if current:
                chunks.append("".join(current))
                current = []
                current_len = 0
            for line in block.splitlines(keepends=True):
                if current_len + len(line) > max_chars and current:
                    chunks.append("".join(current))
                    current = []
                    current_len = 0
                current.append(line)
                current_len += len(line)
            continue
        if current_len + len(block) > max_chars and current:
            chunks.append("".join(current))
            current = []
            current_len = 0
        current.append(block)
        current_len += len(block)
    if current:
        chunks.append("".join(current))
    return chunks


PUBLIC_MEDIA_KEYS = ("id", "title", "channel", "language", "videoId", "date", "duration",
                     "platform", "platformName", "source", "speakers", "url", "media", "mediaType", "license",
                     "approximateTiming")


def valid_media_entry(item):
    """A catalogue entry: a YouTube video (youtube-…, 11-character videoId) or a
    transcript from another platform (media-…, with its platform and page URL)."""
    if not isinstance(item, dict) or not isinstance(item.get("id"), str):
        return False
    if not isinstance(item.get("title"), str) or not isinstance(item.get("channel"), str):
        return False
    if re.fullmatch(r"youtube-[a-z0-9]+(?:-[a-z0-9]+)*", item["id"]):
        return bool(re.fullmatch(r"[A-Za-z0-9_-]{11}", str(item.get("videoId"))))
    return bool(re.fullmatch(r"media-[a-z0-9]+(?:-[a-z0-9]+)*", item["id"]) and
                isinstance(item.get("platform"), str) and isinstance(item.get("url"), str))


def media_starts(data):
    """Second each transcript line starts at (YouTube or another platform)."""
    block = data.get("youtube") if isinstance(data.get("youtube"), dict) else data.get("media")
    return (block or {}).get("starts") or []


def youtube_catalog_videos():
    """Valid entries of data/study-books/youtube.json (empty when it is missing)."""
    if not YOUTUBE_CATALOG.is_file():
        return []
    with YOUTUBE_CATALOG.open(encoding="utf-8") as source:
        catalog = json.load(source)
    if not isinstance(catalog, dict) or not isinstance(catalog.get("videos"), list):
        return []
    return [item for item in catalog["videos"] if valid_media_entry(item)]


def read_youtube_item(item):
    path = book_path(item["id"], item, STUDY_BOOK_DIR)
    with path.open(encoding="utf-8") as source:
        data = json.load(source)
    if (not isinstance(data, dict) or not isinstance(data.get("lines"), list) or
            not isinstance(data.get("references"), dict) or
            not isinstance(data.get("youtube") or data.get("media"), dict)):
        raise ValueError("Invalid transcript " + item["id"])
    return data


def youtube_index(max_age=0):
    """{"videos": [catalogue entry], "refs": {"b.c.v": [(video index, line)]}} over every
    imported transcript; rebuilt when the catalogue changes, unless it is
    younger than max_age seconds (while transcripts are being imported it changes
    all the time and rebuilding takes seconds). (The transcripts
    themselves are read again only for the lines a request needs)."""
    try:
        stamp = YOUTUBE_CATALOG.stat().st_mtime_ns if YOUTUBE_CATALOG.is_file() else None
    except OSError:
        stamp = None
    with YOUTUBE_INDEX_LOCK:
        if max_age and YOUTUBE_INDEX["videos"] and time.monotonic() - YOUTUBE_INDEX.get("built", -max_age) < max_age:
            return YOUTUBE_INDEX
        if YOUTUBE_INDEX["stamp"] == stamp and (stamp is not None or not YOUTUBE_INDEX["videos"]):
            return YOUTUBE_INDEX
        # keep each transcript's references by id and file time, so a catalogue
        # that grew only reads the new items (and a restart, through the file
        # cache, none of them)
        cache_file = YOUTUBE_CATALOG.with_name("youtube-references.cache.json")
        if YOUTUBE_REFERENCE_CACHE["file"] != cache_file:
            stored = {}
            try:
                with cache_file.open(encoding="utf-8") as source:
                    stored = json.load(source)
            except (OSError, json.JSONDecodeError):
                pass
            YOUTUBE_REFERENCE_CACHE.update(file=cache_file, items={
                key: value for key, value in (stored.items() if isinstance(stored, dict) else [])
                if isinstance(value, dict) and isinstance(value.get("references"), dict)})
        cache = YOUTUBE_REFERENCE_CACHE["items"]
        videos, refs, new = [], {}, 0
        for item in youtube_catalog_videos():
            try:
                mtime = book_path(item["id"], item, STUDY_BOOK_DIR).stat().st_mtime_ns
            except OSError:
                continue
            cached = cache.get(item["id"])
            if cached and cached.get("mtime") == mtime:
                references = cached["references"]
            else:
                try:
                    references = read_youtube_item(item)["references"]
                except (OSError, json.JSONDecodeError, ValueError):
                    continue
                cache[item["id"]] = {"mtime": mtime, "references": references}
                new += 1
            index = len(videos)
            videos.append(item)
            for ref, lines in references.items():
                if YOUTUBE_REF.fullmatch(ref) and isinstance(lines, list):
                    refs.setdefault(ref, []).extend((index, line) for line in lines if isinstance(line, int))
        if new:
            try:
                temporary = cache_file.with_suffix(".tmp")
                temporary.write_text(json.dumps(cache, separators=(",", ":")), encoding="utf-8")
                temporary.replace(cache_file)
            except OSError:
                pass
        YOUTUBE_INDEX.update(stamp=stamp, videos=videos, refs=refs, built=time.monotonic())
        return YOUTUBE_INDEX


def youtube_public(item):
    return {key: item.get(key) for key in PUBLIC_MEDIA_KEYS if item.get(key) not in (None, "", [])}


# ---------- the other collections of the study library, by Bible verse ----------
#
# /library-verses does for the books of one collection (Ellen G. White, study
# books, magazines, dissertations, poetry, song lyrics) what /youtube-verses does
# for the transcripts: the books that cite some verses, with the paragraphs that
# cite them. Used by the verse tabs of escola-sabatina.html.

STUDY_BOOKS_JS = Path(__file__).resolve().parent / "src" / "js" / "study-books.js"
MUSIC_CATALOG = STUDY_BOOK_DIR / "music.json"
# hymnals and songbooks that are grouped as poetry at their source (same list as study-library.js)
SONG_BOOKS = {
    "poetry-practicapoetica-sda-church-hymnal",
    "poetry-practicapoetica-songs-of-hope-and-trust",
    "poetry-practicapoetica-song-in-the-night",
    "poetry-practicapoetica-joyful-sound-with-nature",
    "poetry-practicapoetica-awake-and-sing",
}
LIBRARY_COLLECTIONS = ("prophecy", "study", "magazine", "dissertation", "literature", "poetry", "music")
PRACTICE_CONTEXT_COLLECTIONS = LIBRARY_COLLECTIONS + ("youtube",)
LIBRARY_INDEX_LOCK = threading.Lock()
LIBRARY_INDEX = {}  # collection -> {"stamp", "books", "refs"}
LIBRARY_REFERENCE_CACHE = {"loaded": False, "items": {}}
LIBRARY_REFERENCE_CACHE_FILE = STUDY_BOOK_DIR / "library-references.cache.json"


def _catalog_list(path, key):
    try:
        with path.open(encoding="utf-8") as source:
            catalog = json.load(source)
    except (OSError, json.JSONDecodeError):
        return []
    items = catalog.get(key) if isinstance(catalog, dict) else None
    return [item for item in items if isinstance(item, dict) and isinstance(item.get("id"), str) and
            isinstance(item.get("title"), str)] if isinstance(items, list) else []


def _study_books_js():
    """The entries of src/js/study-books.js: [{id, title, collection}]."""
    try:
        text = STUDY_BOOKS_JS.read_text(encoding="utf-8")
    except OSError:
        return []
    books = []
    for match in re.finditer(r"\{\s*id:\s*'([^']+)',\s*title:\s*(?:'((?:[^'\\]|\\.)*)'|\"((?:[^\"\\]|\\.)*)\")"
                             r"(?:,\s*collection:\s*'([a-z]+)')?", text):
        title = match.group(2) if match.group(2) is not None else match.group(3)
        books.append({"id": match.group(1), "title": re.sub(r"\\(.)", r"\1", title), "collection": match.group(4) or ""})
    return books


def library_sources(collection):
    """The catalogue files a collection is listed in (their times say when to rebuild its index)."""
    return {"prophecy": [STUDY_BOOKS_JS], "study": [STUDY_BOOKS_JS, RESOURCE_BOOK_CATALOG],
            "magazine": [MAGAZINE_CATALOG], "dissertation": [DISSERTATION_CATALOG], "literature": [LITERATURE_CATALOG],
            "poetry": [POETRY_CATALOG, MUSIC_CATALOG], "music": [POETRY_CATALOG, MUSIC_CATALOG]}[collection]


def library_catalog(collection):
    """[{id, title, language?, group?}] of one collection (installed or not)."""
    if collection in ("prophecy", "study"):
        books = [dict(item, group="Espírito de Profecia" if collection == "prophecy" else "")
                 for item in _study_books_js() if (item["collection"] == "prophecy") == (collection == "prophecy")]
        if collection == "study":
            books += _catalog_list(RESOURCE_BOOK_CATALOG, "books")
        return books
    if collection == "magazine":
        return [dict(item, group=item.get("magazine") or "") for item in _catalog_list(MAGAZINE_CATALOG, "issues")]
    if collection == "dissertation":
        return _catalog_list(DISSERTATION_CATALOG, "dissertations")
    if collection == "literature":
        return _catalog_list(LITERATURE_CATALOG, "books")
    books = _catalog_list(POETRY_CATALOG, "books") + _catalog_list(MUSIC_CATALOG, "books")
    return [item for item in books
            if (item["id"].startswith("music-") or item["id"] in SONG_BOOKS) == (collection == "music")]


def read_library_book(item):
    with book_path(item["id"], item, STUDY_BOOK_DIR).open(encoding="utf-8") as source:
        data = json.load(source)
    if (not isinstance(data, dict) or not isinstance(data.get("lines"), list) or
            not isinstance(data.get("references"), dict) or not isinstance(data.get("sections"), list)):
        raise ValueError("Invalid study book " + item["id"])
    return data


def library_index(collection):
    """{"books": [catalogue entry], "refs": {"b.c.v": [(book index, line)]}} of the
    installed books of a collection; rebuilt when its catalogue changes (each
    book's references are kept by id and file time, also on disk)."""
    stamp = []
    for path in library_sources(collection):
        try:
            stamp.append(path.stat().st_mtime_ns)
        except OSError:
            stamp.append(None)
    stamp = tuple(stamp)
    with LIBRARY_INDEX_LOCK:
        current = LIBRARY_INDEX.get(collection)
        if current and current["stamp"] == stamp:
            return current
        if not LIBRARY_REFERENCE_CACHE["loaded"]:
            try:
                with LIBRARY_REFERENCE_CACHE_FILE.open(encoding="utf-8") as source:
                    stored = json.load(source)
            except (OSError, json.JSONDecodeError):
                stored = {}
            LIBRARY_REFERENCE_CACHE.update(loaded=True, items={
                key: value for key, value in (stored.items() if isinstance(stored, dict) else [])
                if isinstance(value, dict) and isinstance(value.get("references"), dict)})
        cache = LIBRARY_REFERENCE_CACHE["items"]
        books, refs, new, seen = [], {}, 0, set()
        for item in library_catalog(collection):
            if item["id"] in seen:
                continue
            seen.add(item["id"])
            try:
                mtime = book_path(item["id"], item, STUDY_BOOK_DIR).stat().st_mtime_ns
            except OSError:
                continue  # listed, but not installed on this computer
            cached = cache.get(item["id"])
            if cached and cached.get("mtime") == mtime:
                references = cached["references"]
                language = cached.get("language")
            else:
                try:
                    data = read_library_book(item)
                except (OSError, json.JSONDecodeError, ValueError):
                    continue
                references, language = data["references"], data.get("language")
                cache[item["id"]] = {"mtime": mtime, "references": references, "language": language}
                new += 1
            index = len(books)
            books.append(dict(item, language=item.get("language") or language or ""))
            for ref, lines in references.items():
                if YOUTUBE_REF.fullmatch(ref) and isinstance(lines, list):
                    refs.setdefault(ref, []).extend((index, line) for line in lines if isinstance(line, int))
        if new:
            try:
                temporary = LIBRARY_REFERENCE_CACHE_FILE.with_suffix(".tmp")
                temporary.write_text(json.dumps(cache, separators=(",", ":")), encoding="utf-8")
                temporary.replace(LIBRARY_REFERENCE_CACHE_FILE)
            except OSError:
                pass
        LIBRARY_INDEX[collection] = {"stamp": stamp, "books": books, "refs": refs}
        return LIBRARY_INDEX[collection]


VERSE_RANKING_SOURCES = ("prophecy", "study", "magazine", "dissertation", "literature", "poetry", "music",
                         "video", "audio", "social", "sabbath", "commentary", "theology", "nave", "torrey", "tcr", "tsk")
VERSE_RANKING_CACHE = {}


def verse_ranking_counts(source):
    """{"b.c.v": [items, mentions]} of one source (cached while its catalogue/files do not change)."""
    import verse_ranking
    if source in LIBRARY_COLLECTIONS:
        index = library_index(source)
        stamp = id(index)
        build = lambda: verse_ranking.from_book_refs(index["books"], index["refs"])
    elif source in ("video", "audio", "social"):
        index = youtube_index(max_age=300)
        stamp = id(index["refs"])
        social = source == "social"
        keep = lambda item: (item.get("platform") in SOCIAL_PLATFORMS) == social and (
            social or (item.get("mediaType") or "video") == source)
        build = lambda: verse_ranking.from_videos(index["videos"], index["refs"], keep)
    elif source == "sabbath":
        stamp = SABBATH_CATALOG.stat().st_mtime_ns
        build = lambda: verse_ranking.from_sabbath(book_path, _catalog_list(SABBATH_CATALOG, "books"))
    elif source == "commentary":
        stamp = max(p.stat().st_mtime_ns for p in (DATA_DIR / "commentary").glob("*.json"))
        def build():
            bible = json.loads((DATA_DIR / "bible_pt.json").read_text(encoding="utf-8-sig"))
            return verse_ranking.from_commentary(DATA_DIR / "commentary", [[len(c) for c in b["chapters"]] for b in bible])
    else:
        files = {"theology": DATA_DIR / "study-books" / "theology-index.json", "nave": DATA_DIR / "nave_refs.js",
                 "torrey": DATA_DIR / "torrey_refs.js", "tcr": DATA_DIR / "tcr_refs.js", "tsk": DATA_DIR / "tsk_refs.js"}
        stamp = files[source].stat().st_mtime_ns
        build = {"theology": verse_ranking.from_theology, "tsk": verse_ranking.from_tsk}.get(
            source) or (lambda: verse_ranking.from_topic_file(source, source.upper()))
    cached = VERSE_RANKING_CACHE.get(source)
    if cached and cached[0] == stamp:
        return cached[1]
    counts = build()
    VERSE_RANKING_CACHE[source] = (stamp, counts)
    return counts


# Extra verse suggestions for paragraphs (meaning + verses cited together in
# the library): scripts/verse_embeddings.py. The model loads on first use.
SUGGESTER = None
SUGGESTER_LOCK = threading.Lock()
SUGGESTION_CACHE = {}
SUGGESTION_CACHE_MAX = 5000


def verse_suggestions(paragraphs, language):
    """[{text, cited: [[b, c, v]]}] -> [{semantic, cocited}] (see verse_embeddings.Suggester)."""
    global SUGGESTER
    clean = []
    for p in paragraphs:
        cited = [[int(n) for n in c][:3] for c in (p.get("cited") or [])[:60]
                 if isinstance(c, list) and len(c) == 3 and all(isinstance(n, int) for n in c)]
        book = p.get("book") if isinstance(p.get("book"), str) and len(p.get("book")) <= 200 else ""
        clean.append({"text": str(p.get("text") or "")[:4000], "cited": cited, "book": book})
    keys = [json.dumps([language, p["text"], p["cited"], p["book"]], ensure_ascii=False) for p in clean]
    missing = [i for i, key in enumerate(keys) if key not in SUGGESTION_CACHE]
    if missing:
        with SUGGESTER_LOCK:
            if SUGGESTER is None:
                from verse_embeddings import Suggester
                SUGGESTER = Suggester()
            found = SUGGESTER.suggest([clean[i] for i in missing], language)
        if len(SUGGESTION_CACHE) > SUGGESTION_CACHE_MAX:
            SUGGESTION_CACHE.clear()
        for i, result in zip(missing, found):
            SUGGESTION_CACHE[keys[i]] = result
    return [SUGGESTION_CACHE[key] for key in keys]


VERSE_VECTORS = {}


def similar_verses(lang, key, n, only=None):
    """The `n` verses whose meaning vectors are closest to verse `key` (b, c, v) -> [((b, c, v), cosine)]."""
    import numpy as np
    if lang not in VERSE_VECTORS:
        base = Path(__file__).parent / "data" / "models"
        vectors = np.load(base / f"verses-{lang}.npy").astype(np.float32)
        keys = [tuple(k) for k in json.loads((base / f"verses-{lang}.keys.json").read_text(encoding="utf-8"))]
        VERSE_VECTORS[lang] = (vectors, keys, {k: i for i, k in enumerate(keys)}, np.array([k[0] for k in keys]))
    vectors, keys, index, books = VERSE_VECTORS[lang]
    if key not in index:
        return []
    scores = vectors @ vectors[index[key]]
    scores[index[key]] = -2.0
    if only is not None:
        scores = np.where(books == only, scores, -2.0)
    top = np.argsort(-scores)[:n]
    return [(keys[i], float(scores[i])) for i in top if scores[i] > -1.0]


NEAR_DATA = {}
NEAR_LOCK = threading.Lock()


def near_refs(b, c, v):
    """{"b.c.v": [Adventist sources, works]} citing each verse close to this one (scripts/near_verses.py)."""
    import numpy as np
    import near_verses
    path = Path(__file__).parent / "data" / "models" / "near-verses.npz"
    with NEAR_LOCK:
        stamp = path.stat().st_mtime_ns
        if NEAR_DATA.get("stamp") != stamp:
            with np.load(path) as stored:
                NEAR_DATA.update(data={key: stored[key] for key in stored.files}, stamp=stamp)
        data = NEAR_DATA["data"]
    found = near_verses.near(data, near_verses.code(b, c, v))
    return {f"{k // 1_000_000}.{k // 1000 % 1000}.{k % 1000}": n for k, n in found.items()}


PHRASE_EMBEDDER = None
BIBLE_PT_NAMES = None


def _plain(text):
    import unicodedata
    return re.sub(r"[^a-z0-9]+", "", unicodedata.normalize("NFKD", str(text)).encode("ascii", "ignore").decode().lower())


def parse_reference(text):
    """'João 3:16-18' / '1 Coríntios 13' -> (book index from 0, chapter, first verse, last verse)."""
    global BIBLE_PT_NAMES
    bible = json.loads((ROOT / "data" / "bible_pt.json").read_text(encoding="utf-8-sig"))
    if BIBLE_PT_NAMES is None:
        BIBLE_PT_NAMES = {_plain(b["name"]): i for i, b in enumerate(bible)}
        BIBLE_PT_NAMES.update({_plain(b.get("abbrev", "")): i for i, b in enumerate(bible) if b.get("abbrev")})
    found = re.match(r"^\s*(.+?)\s+(\d{1,3})(?:\s*[:.,]\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?\s*$", str(text))
    book = BIBLE_PT_NAMES.get(_plain(found.group(1))) if found else None
    if book is None:
        raise ValueError("Referência não reconhecida: " + str(text)[:60])
    chapter = int(found.group(2))
    chapters = bible[book]["chapters"]
    if not 1 <= chapter <= len(chapters):
        raise ValueError("Capítulo inexistente.")
    first = int(found.group(3) or 1)
    last = int(found.group(4) or (found.group(3) or len(chapters[chapter - 1])))
    last = min(max(last, first), len(chapters[chapter - 1]), first + 11)
    return book, chapter, first, last


def assistant_tools():
    def verse_text(args):
        book, chapter, first, last = parse_reference(args.get("reference"))
        bible = json.loads((ROOT / "data" / "bible_pt.json").read_text(encoding="utf-8-sig"))
        verses = bible[book]["chapters"][chapter - 1][first - 1:last]
        text = " ".join(re.sub(r"\{[^}]*\}", "", v).strip() for v in verses)
        return {"referencia": f"{bible[book]['name']} {chapter}:{first}" + (f"-{last}" if last > first else ""), "texto": text}, None

    def navigate(args):
        pages = {"inicio": "index.html", "biblia": "biblia.html", "licao": "escola-sabatina.html",
                 "referencias": "crossrefs.html", "maratona": "daily-crossrefs.html", "cadeia": "tcr-chain.html",
                 "comentario": "commentary.html", "comentarios_ranking": "commentary-ranking.html",
                 "livros": "study-library.html", "escola_sabatina": "study-library.html?collection=sabbath",
                 "espirito_profecia": "study-library.html?collection=prophecy",
                 "revistas": "study-library.html?collection=magazine",
                 "dissertacoes": "study-library.html?collection=dissertation",
                 "literatura": "study-library.html?collection=literature",
                 "videos": "study-library.html?collection=youtube", "poesia": "study-library.html?collection=poetry",
                 "musicas": "study-library.html?collection=music", "marcar": "mark-bible.html",
                 "palavras_ranking": "highlight-ranking.html"}
        target = pages.get(args.get("page"))
        if not target:
            raise ValueError("página desconhecida")
        if args.get("reference") and target in ("biblia.html", "crossrefs.html"):
            book, chapter, first, _ = parse_reference(args["reference"])
            target += f"?book={book}&chapter={chapter}&verse={first}"
        return {"aberto": args.get("page")}, {"type": "navigate", "url": "/" + target}

    def free_practice(args):
        refs = [r for r in (args.get("references") or []) if isinstance(r, str)][:60]
        bible = json.loads((ROOT / "data" / "bible_pt.json").read_text(encoding="utf-8-sig"))
        lines = []
        for ref in refs:
            book, chapter, first, last = parse_reference(ref)
            lines += [f"{bible[book]['name']} {chapter}:{v}" for v in range(first, last + 1)]
        if not lines:
            raise ValueError("Sem versículos válidos.")
        return {"aberto": len(lines)}, {"type": "practice", "lines": list(dict.fromkeys(lines))[:300]}

    def library_phrase(args):
        book, chapter, first, _ = parse_reference(args.get("reference"))
        key = f"{book}.{chapter}.{first}"
        index = youtube_index(max_age=300)
        best = None
        for video, line in index["refs"].get(key, [])[:12]:
            item = index["videos"][video]
            try:
                data = read_youtube_item(item)
            except (OSError, json.JSONDecodeError, ValueError):
                continue
            lines = data["lines"]
            sentences = [x for text in lines[max(0, line - 1):line + 2]
                         for x in re.split(r"(?<=[.!?…])\s+", re.sub(r"\s+", " ", str(text))) if len(x.split()) >= 6]
            if sentences:
                starts = media_starts(data)
                best = best or (item, sentences, starts[line] if line < len(starts) else None)
        if not best:
            return {"resultado": "sem frases na biblioteca para este versículo"}, None
        item, sentences, start = best
        bible = json.loads((ROOT / "data" / "bible_pt.json").read_text(encoding="utf-8-sig"))
        verse = re.sub(r"\{[^}]*\}", "", bible[book]["chapters"][chapter - 1][first - 1])
        scores = phrase_similarity(verse, sentences[:30])
        phrase = sentences[max(range(len(scores)), key=scores.__getitem__)][:240]
        return {"resultado": "frase mostrada ao utilizador"}, {"type": "phrase", "phrase": phrase, "title": item["title"],
                                                              "start": start if isinstance(start, int) else None}

    return {"navigate": navigate, "verse_text": verse_text, "free_practice": free_practice, "library_phrase": library_phrase}


def phrase_similarity(verse, sentences):
    """How close in meaning each sentence is to the verse (local multilingual-e5, no network)."""
    global PHRASE_EMBEDDER
    with SUGGESTER_LOCK:
        if PHRASE_EMBEDDER is None:
            from verse_embeddings import Embedder
            PHRASE_EMBEDDER = Embedder()
        vectors = PHRASE_EMBEDDER.encode([verse] + sentences, "query")
    return [round(float(x), 4) for x in vectors[1:] @ vectors[0]]


def library_verses(collection, wanted, limit=30, per_book=8):
    """The books of a collection that cite any of the verses `wanted`, best first
    (most of the verses, then most paragraphs), each with those paragraphs: its
    section, the text and every verse the paragraph cites."""
    index = library_index(collection)
    found = {}
    for ref in dict.fromkeys(wanted):
        for book, line in index["refs"].get(ref, []):
            entry = found.setdefault(book, {"refs": [], "lines": {}})
            if ref not in entry["refs"]:
                entry["refs"].append(ref)
            entry["lines"].setdefault(line, []).append(ref)
    ranked = sorted(found.items(), key=lambda kv: (-len(kv[1]["refs"]), -len(kv[1]["lines"]),
                                                  index["books"][kv[0]]["title"]))

    def clip(text, size=1500):
        text = str(text)
        return text if len(text) <= size else text[:size - 3] + "…"

    books = []
    for number, entry in ranked[:limit]:
        item = index["books"][number]
        try:
            data = read_library_book(item)
        except (OSError, json.JSONDecodeError, ValueError):
            continue
        lines = data["lines"]
        sections = sorted((s for s in data["sections"] if isinstance(s, dict) and isinstance(s.get("start"), int)),
                          key=lambda s: s["start"])
        line_refs = {}
        for ref, numbers in data["references"].items():
            if YOUTUBE_REF.fullmatch(ref) and isinstance(numbers, list):
                for line in numbers:
                    if isinstance(line, int):
                        line_refs.setdefault(line, []).append(ref)
        hits = []
        for line in sorted(n for n in entry["lines"] if 0 <= n < len(lines))[:per_book]:
            section = ""
            for candidate in sections:
                if candidate["start"] > line:
                    break
                section = str(candidate.get("title") or "")
            hits.append({"line": line, "section": section, "refs": entry["lines"][line],
                         "allRefs": line_refs.get(line, [])[:300], "text": clip(lines[line])})
        books.append({"id": item["id"], "title": item["title"], "group": item.get("group") or "",
                      "language": data.get("language") or item.get("language") or "",
                      "refs": entry["refs"], "lineCount": len(entry["lines"]), "hits": hits})
    return {"collection": collection, "books": books, "total": len(found), "imported": len(index["books"])}


def practice_source_context(collection, book_id, reference):
    """All paragraphs of one installed library book that cite one exact verse."""
    if collection not in PRACTICE_CONTEXT_COLLECTIONS or not isinstance(book_id, str) or not book_id:
        raise ValueError("Documento de origem inválido.")
    if not isinstance(reference, str) or not YOUTUBE_REF.fullmatch(reference):
        raise ValueError("Referência bíblica inválida.")
    if collection == "youtube":
        item = next((entry for entry in youtube_index()["videos"] if entry["id"] == book_id), None)
    else:
        item = next((entry for entry in library_catalog(collection) if entry["id"] == book_id), None)
    if item is None:
        return None
    data = read_youtube_item(item) if collection == "youtube" else read_library_book(item)
    target_lines = data["references"].get(reference, [])
    if not isinstance(target_lines, list):
        return {"source": {"collection": collection, "id": book_id, "title": item["title"]},
                "reference": reference, "paragraphs": []}

    line_refs = {}
    for ref, numbers in data["references"].items():
        if YOUTUBE_REF.fullmatch(ref) and isinstance(numbers, list):
            for number in numbers:
                if isinstance(number, int):
                    line_refs.setdefault(number, []).append(ref)

    sections = sorted(
        (section for section in data.get("sections") or []
         if isinstance(section, dict) and isinstance(section.get("start"), int)),
        key=lambda section: section["start"],
    )
    paragraphs = []
    for number in sorted(set(n for n in target_lines if isinstance(n, int))):
        if not 0 <= number < len(data["lines"]):
            continue
        section = ""
        for candidate in sections:
            if candidate["start"] > number:
                break
            section = str(candidate.get("title") or "")
        paragraphs.append({
            "line": number,
            "section": section,
            "text": str(data["lines"][number]),
            "references": sorted(set(line_refs.get(number, []))),
        })
    return {
        "source": {"collection": collection, "id": book_id, "title": item["title"]},
        "reference": reference,
        "paragraphs": paragraphs,
    }


def translate_local(text):
    try:
        import argostranslate.translate as argos
        import argostranslate.settings as argos_settings
    except ImportError as error:
        import local_translate  # the Argos model run directly, without argostranslate (scripts/local_translate.py)
        if local_translate.available():
            return local_translate.translate(text)
        raise RuntimeError("O tradutor local Argos Translate não está instalado.") from error
    if argos_settings.model_provider != argos_settings.ModelProvider.OPENNMT:
        raise RuntimeError("O Argos Translate não está configurado para usar um modelo local.")
    languages = {language.code: language for language in argos.get_installed_languages()}
    if "en" not in languages or "pt" not in languages:
        raise RuntimeError("O modelo local de tradução inglês–português não está instalado.")
    translation = languages["en"].get_translation(languages["pt"])
    if translation is None:
        raise RuntimeError("O modelo local de tradução inglês–português não está instalado.")
    return translation.translate(text)


@lru_cache(maxsize=256)
def translate_excerpt(text):
    return translate_local(text)


@lru_cache(maxsize=2)
def translate_book(text):
    parts = []
    for chunk in _split_translation_chunks(text):
        if not chunk.strip():
            parts.append(chunk)
            continue
        with TRANSLATION_CONDITION:
            while EXCERPT_WAITERS > 0:
                TRANSLATION_CONDITION.wait()
            parts.append(translate_local(chunk))
    return "".join(parts)


def commentary_chapter(path, text, book, page_number):
    if (book == "genesis" and page_number == 276 and text == "chapter 23."):
        return None
    if book in SINGLE_CHAPTER_STARTS and text.startswith(SINGLE_CHAPTER_STARTS[book]):
        return 1
    if Path(path).name == COMMENTARY_FILES.get("obadiah") and text.startswith("1. The vision."):
        return 1
    if book == "1john" and text == "CHATER 2":
        return 2
    match = re.fullmatch(r"C\s*HAPTER\s+(\d+)\.?", text, re.I)
    if not match and Path(path).name == COMMENTARY_FILES.get("psalms"):
        match = re.match(r"^PSALM\s+(\d+)(?:\s*$|(?=INTRODUCTION\b))", text, re.I)
    return int(match.group(1)) if match else None


def duplicated_psalm_53_heading(path, page_number, text):
    # This first heading precedes a duplicated Psalm 52; Psalm 53 starts on the next page.
    return (Path(path).name == COMMENTARY_FILES.get("psalms") and page_number == 139
            and text == "PSALM 53")


@lru_cache(maxsize=80)
def commentary_index(path, modified_ns, size, book):
    with pymupdf.open(path) as document:
        chapters = {}
        for page_number, page in enumerate(document, 1):
            for line in page.get_text().splitlines():
                text = line.strip()
                if duplicated_psalm_53_heading(path, page_number, text):
                    continue
                chapter = commentary_chapter(path, text, book, page_number)
                if chapter is not None:
                    chapters.setdefault(chapter, page_number)
        return {"pages": document.page_count, "chapters": chapters}


@lru_cache(maxsize=66)
def commentary_verses(path, modified_ns, size, book):
    entries = {}
    chapter = None
    current = None
    with pymupdf.open(path) as document:
        for page_number, page in enumerate(document, 1):
            for block in page.get_text("dict")["blocks"]:
                paragraph = []

                def flush():
                    if current is not None and paragraph:
                        current["paragraphs"].append(" ".join(paragraph))
                    paragraph.clear()

                for line in block.get("lines", []):
                    spans = line["spans"]
                    text = "".join(span["text"] for span in spans).strip()
                    if not text:
                        continue
                    if duplicated_psalm_53_heading(path, page_number, text):
                        flush()
                        chapter = None
                        current = None
                        continue
                    chapter_number = commentary_chapter(path, text, book, page_number)
                    if chapter_number is not None:
                        flush()
                        chapter = chapter_number
                        current = None
                        if not re.match(r"^\d+\.", text):
                            continue
                    if re.match(r"^(?:ELLEN G\. WHITE COMMENTS|ADDITIONAL NOTES?\b)", text, re.I):
                        flush()
                        current = None
                        chapter = None
                        continue
                    if chapter is None:
                        continue
                    heading = None
                    if spans and spans[0]["flags"] & 18 == 18:
                        heading = re.match(r"^(\d+)(?:\.\s+|\s+)\S", text)
                    if heading:
                        flush()
                        verse = int(heading.group(1))
                        current = {"page": page_number, "paragraphs": []}
                        if (Path(path).name == COMMENTARY_FILES.get("exodus") and chapter == 4
                                and page_number == 23 and text.startswith("13. It became a serpent.")):
                            verse = 3
                            current["source_note"] = (
                                "O PDF numera este comentário como 13, mas o seu texto corresponde a Êxodo 4:3."
                            )
                        if (Path(path).name == COMMENTARY_FILES.get("2kings") and chapter == 24
                                and page_number == 131 and text.startswith("3. All the treasures.")):
                            verse = 13
                            current["source_note"] = (
                                "O PDF numera este comentário como 3, mas o seu texto corresponde a 2 Reis 24:13."
                            )
                        if (Path(path).name == COMMENTARY_FILES.get("luke") and chapter == 17
                                and page_number == 185 and text.startswith("4. Shew yourselves.")):
                            verse = 14
                            current["source_note"] = (
                                "O PDF numera este comentário como 4, mas o seu texto corresponde a Lucas 17:14."
                            )
                        if (Path(path).name == COMMENTARY_FILES.get("2corinthians") and chapter == 11
                                and page_number == 100 and text.startswith("1. Satan.")):
                            verse = 14
                            current["source_note"] = (
                                "O PDF numera este comentário como 1, mas o seu texto corresponde a 2 Coríntios 11:14."
                            )
                        if (book == "philemon" and page_number == 8 and text.startswith("4. Mind.")):
                            verse = 14
                            current["source_note"] = (
                                "O PDF numera este comentário como 4, mas o seu texto corresponde a Filemom 1:14."
                            )
                        entries.setdefault(chapter, {}).setdefault(verse, []).append(current)
                    if current is not None:
                        paragraph.append(text)
                flush()
    return entries


class Handler(http.server.SimpleHTTPRequestHandler):
    def translation_response(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        request_path = urlsplit(self.path).path
        if request_path not in ("/translate", "/translate-book", "/musixmatch/search", "/musixmatch/lyrics",
                                "/verse-suggestions", "/phrase-similarity", "/assistant", "/assistant-key",
                                "/assess-answer", "/practice-context-summary"):
            self.send_error(404)
            return
        host = self.headers.get("Host", "")
        if urlsplit("http://" + host).hostname not in ("127.0.0.1", "localhost"):
            self.translation_response(403, {"error": "Servidor local não autorizado."})
            return
        origin = self.headers.get("Origin")
        if origin:
            parsed = urlsplit(origin)
            if parsed.scheme != "http" or parsed.netloc != host:
                self.translation_response(403, {"error": "Origem não autorizada."})
                return
        if self.headers.get_content_type() != "application/json":
            self.translation_response(415, {"error": "O pedido deve conter JSON."})
            return
        length = self.headers.get("Content-Length", "")
        max_body = 5 * 1024 * 1024 if request_path in ("/translate-book", "/verse-suggestions") \
            else 32768
        if not length.isdigit() or not 1 <= int(length) <= max_body:
            self.translation_response(400, {"error": "Tamanho do pedido inválido."})
            return
        try:
            request = json.loads(self.rfile.read(int(length)).decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            self.translation_response(400, {"error": "JSON inválido."})
            return
        if request_path == "/assess-answer":
            import assistant
            if not isinstance(request, dict) or not all(isinstance(request.get(k, ""), str) for k in ("question", "passage", "model", "answer")):
                self.translation_response(400, {"error": "Pedido inválido."})
                return
            if len(request.get("answer", "").strip()) < 3:
                self.translation_response(400, {"error": "Escreva uma resposta primeiro."})
                return
            try:
                self.translation_response(200, assistant.assess(
                    request.get("question", "")[:1500], request.get("passage", "")[:3000], request.get("model", "")[:1500],
                    request["answer"][:6000], int(request.get("minWords") or 0), int(request.get("maxWords") or 0)))
            except assistant.AssistantError as error:
                self.translation_response(502, {"error": str(error)})
            return
        if request_path == "/practice-context-summary":
            import assistant
            if (not isinstance(request, dict) or not isinstance(request.get("reference"), str) or
                    not isinstance(request.get("paragraphs"), list)):
                self.translation_response(400, {"error": "Pedido inválido."})
                return
            try:
                summary = assistant.summarize_source_context(request["reference"], request["paragraphs"])
            except ValueError as error:
                self.translation_response(400, {"error": str(error)})
                return
            except assistant.AssistantError as error:
                self.translation_response(502, {"error": str(error)})
                return
            self.translation_response(200, {"summary": summary})
            return
        if request_path in ("/assistant", "/assistant-key"):
            import assistant
            if not isinstance(request, dict):
                self.translation_response(400, {"error": "Pedido inválido."})
                return
            try:
                if request_path == "/assistant-key":
                    if request.get("forget"):
                        assistant.forget_key()
                    else:
                        assistant.save_key(request.get("key"))
                    self.translation_response(200, {"configured": assistant.configured()})
                    return
                messages = [{"role": "user" if m.get("role") == "user" else "assistant", "text": str(m.get("text") or "")[:4000]}
                            for m in (request.get("messages") or [])[-12:] if isinstance(m, dict)]
                if not messages or messages[-1]["role"] != "user":
                    raise ValueError("Falta a pergunta.")
                self.translation_response(200, assistant.chat(messages, assistant_tools()))
            except ValueError as error:
                self.translation_response(400, {"error": str(error)})
            except assistant.AssistantError as error:
                self.translation_response(502, {"error": str(error)})
            return
        if request_path == "/phrase-similarity":
            verse = request.get("verse") if isinstance(request, dict) else None
            sentences = request.get("sentences") if isinstance(request, dict) else None
            if (not isinstance(verse, str) or not isinstance(sentences, list) or not 1 <= len(sentences) <= 40 or
                    not all(isinstance(x, str) for x in sentences)):
                self.translation_response(400, {"error": "Pedido inválido."})
                return
            try:
                scores = phrase_similarity(verse[:1000], [x[:600] for x in sentences])
            except (OSError, RuntimeError, ValueError, ImportError) as error:
                self.log_error("Phrase similarity failed: %s", error)
                self.translation_response(503, {"error": str(error)})
                return
            self.translation_response(200, {"scores": scores})
            return
        if request_path == "/verse-suggestions":
            paragraphs = request.get("paragraphs") if isinstance(request, dict) else None
            language = request.get("language") if isinstance(request, dict) else None
            if (not isinstance(paragraphs, list) or not 1 <= len(paragraphs) <= 200 or
                    not all(isinstance(p, dict) for p in paragraphs) or language not in ("por", "eng", "spa")):
                self.translation_response(400, {"error": "Pedido inválido."})
                return
            try:
                result = verse_suggestions(paragraphs, language)
            except (OSError, RuntimeError, ValueError, ImportError) as error:
                self.log_error("Verse suggestions failed: %s", error)
                self.translation_response(503, {"error": str(error)})
                return
            self.translation_response(200, {"results": result})
            return
        if request_path.startswith("/musixmatch/"):
            if not isinstance(request, dict):
                self.translation_response(400, {"error": "Pedido inválido."})
                return
            try:
                if request_path == "/musixmatch/search":
                    result = musixmatch.search_tracks(request.get("artist", ""), request.get("title", ""),
                                                      request.get("page", 1))
                else:
                    result = musixmatch.get_lyrics(request.get("id"))
            except musixmatch.MusixmatchError as error:
                self.log_error("Musixmatch request failed: %s", error)
                self.translation_response(error.status, {"error": str(error)})
                return
            self.translation_response(200, result)
            return
        max_chars = MAX_BOOK_TRANSLATION_CHARS if request_path == "/translate-book" else 16000
        if (not isinstance(request, dict) or not isinstance(request.get("text"), str) or
                not request["text"].strip() or len(request["text"]) > max_chars):
            self.translation_response(400, {"error": "Texto vazio ou demasiado longo para tradução."})
            return
        try:
            if request_path == "/translate-book":
                translated = translate_book(request["text"])
            else:
                global EXCERPT_WAITERS
                with TRANSLATION_CONDITION:
                    EXCERPT_WAITERS += 1
                    try:
                        translated = translate_excerpt(request["text"])
                    finally:
                        EXCERPT_WAITERS -= 1
                        TRANSLATION_CONDITION.notify_all()
            if not isinstance(translated, str) or not translated.strip():
                raise RuntimeError("O tradutor devolveu um resultado vazio.")
        except (OSError, RuntimeError, ValueError) as error:
            self.log_error("Local translation failed: %s", error)
            self.translation_response(503, {"error": str(error)})
            return
        self.translation_response(200, {"text": translated})

    def do_GET(self):
        request = urlsplit(self.path)
        if request.path == "/app-health":
            payload = json.dumps({"service": "biblia-webapp", "version": 10, "startedAt": STARTED, "sourceChangedAt": source_changed_at()}).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
            return
        # The React app (built from frontend/ into app/) is the default entry.
        if request.path == "/":
            self.send_response(302)
            self.send_header("Location", "/app/")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        # Client-side routes such as /app/maratona-tsk all load app/index.html;
        # real files (assets with an extension) are served as usual.
        if request.path == "/app" or (
            request.path.startswith("/app/") and "." not in request.path.rsplit("/", 1)[-1]
        ):
            self.path = "/app/index.html"
            return super().do_GET()
        if request.path == "/resource-books":
            self.serve_resource_books()
            return
        if request.path == "/magazines":
            self.serve_magazines()
            return
        if request.path == "/dissertations":
            self.serve_dissertations()
            return
        if request.path == "/literature":
            self.serve_literature()
            return
        if request.path == "/youtube":
            self.serve_youtube()
            return
        if request.path == "/poetry":
            self.serve_poetry()
            return
        if request.path == "/sabbath-lessons":
            self.serve_sabbath()
            return
        if request.path == "/assistant-status":
            import assistant
            self.json_response({"configured": assistant.configured(), "free": True})
            return
        if request.path == "/youtube-refs":
            self.serve_youtube_refs(request)
            return
        if request.path == "/youtube-verses":
            self.serve_youtube_verses(request)
            return
        if request.path == "/youtube-item":
            self.serve_youtube_item(request)
            return
        if request.path == "/library-verses":
            self.serve_library_verses(request)
            return
        if request.path == "/verse-ranking":
            self.serve_verse_ranking(request)
            return
        if request.path == "/near-verses":
            self.serve_near_verses(request)
            return
        if request.path == "/similar-verses":
            self.serve_similar_verses(request)
            return
        if request.path == "/practice-context":
            self.serve_practice_context(request)
            return
        if request.path == "/youtube-listings":
            self.serve_youtube_listings(request)
            return
        if request.path in ("/commentary-index", "/commentary-pdf", "/commentary-verse", "/commentary-page"):
            self.serve_commentary(request)
            return
        if request.path != "/da-page":
            return super().do_GET()

        page_values = parse_qs(request.query).get("page", [])
        if not page_values or not page_values[0].isdigit():
            self.send_error(400, "A numeric PDF page parameter is required")
            return
        if not PDF_PATH.is_file():
            self.send_error(404, "The Desire of Ages PDF was not found in Downloads")
            return

        global PDF_DOCUMENT
        if PDF_DOCUMENT is None:
            PDF_DOCUMENT = pymupdf.open(PDF_PATH)
        page_number = int(page_values[0])
        if page_number < 1 or page_number > PDF_DOCUMENT.page_count:
            self.send_error(404, "The requested PDF page does not exist")
            return

        try:
            payload = json.dumps(
                {"text": PDF_DOCUMENT[page_number - 1].get_text().strip()},
                ensure_ascii=False,
            ).encode("utf-8")
        except (OSError, RuntimeError) as error:
            self.log_error("Could not extract PDF page %s: %s", page_number, error)
            self.send_error(500, "Could not extract the requested PDF page")
            return

        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def serve_resource_books(self):
        if not RESOURCE_BOOK_CATALOG.is_file():
            books = []
        else:
            try:
                with RESOURCE_BOOK_CATALOG.open(encoding="utf-8") as source:
                    catalog = json.load(source)
                if not isinstance(catalog, dict) or catalog.get("version") != 1 or not isinstance(catalog.get("books"), list):
                    raise ValueError("Invalid resource book catalog")
                books = []
                seen = set()
                for item in catalog["books"]:
                    if not isinstance(item, dict):
                        raise ValueError("Invalid resource book catalog entry")
                    book_id = item.get("id")
                    match = re.fullmatch(r"resource-book-(202[1-7])", book_id) if isinstance(book_id, str) else None
                    if (not match or book_id in seen or not isinstance(item.get("title"), str) or
                            item.get("language") not in ("eng", "por") or
                            not book_path(book_id, item, STUDY_BOOK_DIR).is_file()):
                        raise ValueError("Invalid or missing resource book data")
                    seen.add(book_id)
                    books.append({
                        "id": book_id,
                        "title": item["title"],
                        "language": item["language"],
                    })
            except (OSError, json.JSONDecodeError, ValueError) as error:
                self.log_error("Could not read resource book catalog: %s", error)
                self.send_error(500, "Could not read resource book catalog")
                return

        payload = json.dumps(books, ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def serve_magazines(self):
        issues = []
        if MAGAZINE_CATALOG.is_file():
            try:
                with MAGAZINE_CATALOG.open(encoding="utf-8") as source:
                    catalog = json.load(source)
                if not isinstance(catalog, dict) or catalog.get("version") != 1 or not isinstance(catalog.get("issues"), list):
                    raise ValueError("Invalid magazine catalog")
                seen = set()
                for item in catalog["issues"]:
                    if not isinstance(item, dict):
                        raise ValueError("Invalid magazine catalog entry")
                    issue_id = item.get("id")
                    if (not isinstance(issue_id, str) or
                            not re.fullmatch(r"magazine-[a-z0-9]+(?:-[a-z0-9]+)*", issue_id) or
                            issue_id in seen or not isinstance(item.get("title"), str) or
                            not isinstance(item.get("magazine"), str) or
                            item.get("language") not in ("eng", "por", "spa") or
                            not book_path(issue_id, item, STUDY_BOOK_DIR).is_file()):
                        raise ValueError("Invalid or missing magazine data")
                    seen.add(issue_id)
                    issues.append({
                        "id": issue_id,
                        "title": item["title"],
                        "magazine": item["magazine"],
                        "language": item["language"],
                    })
            except (OSError, json.JSONDecodeError, ValueError) as error:
                self.log_error("Could not read magazine catalog: %s", error)
                self.send_error(500, "Could not read magazine catalog")
                return

        payload = json.dumps(issues, ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def serve_youtube(self):
        """Catalogue of imported video transcripts (import_youtube_channel.py)."""
        videos = []
        if YOUTUBE_CATALOG.is_file():
            try:
                with YOUTUBE_CATALOG.open(encoding="utf-8") as source:
                    catalog = json.load(source)
                if not isinstance(catalog, dict) or catalog.get("version") != 1 or not isinstance(catalog.get("videos"), list):
                    raise ValueError("Invalid YouTube catalog")
                seen = set()
                for item in catalog["videos"]:
                    if (not valid_media_entry(item) or item["id"] in seen or
                            item.get("language") not in ("eng", "por", "spa")):
                        raise ValueError("Invalid YouTube catalog entry")
                    seen.add(item["id"])
                    videos.append(youtube_public(item))
            except (OSError, json.JSONDecodeError, ValueError) as error:
                self.log_error("Could not read YouTube catalog: %s", error)
                self.send_error(500, "Could not read YouTube catalog")
                return

        payload = json.dumps(videos, ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def serve_youtube_listings(self, request):
        """Channel video listings (data/youtube/listings/*.json), filtered by title.

        Each `contains` parameter is a lowercase, accent-free fragment; a video is
        returned when its title contains any of them. Used by escola-sabatina.html
        to find the videos about a Sabbath School lesson.
        """
        terms = [unicodedata.normalize("NFKD", term).encode("ascii", "ignore").decode().lower().strip()
                 for term in parse_qs(request.query).get("contains", [])][:20]
        terms = [term for term in terms if len(term) >= 3]
        videos = []
        imported = youtube_index()["videos"] if terms else []
        for item in imported:
            title = unicodedata.normalize("NFKD", item["title"]).encode("ascii", "ignore").decode().lower()
            if any(term in title for term in terms):
                entry = youtube_public(item)
                entry.pop("id", None)
                entry.update(duration=item.get("duration") if isinstance(item.get("duration"), (int, float)) else None,
                             transcript=item["id"])
                videos.append(entry)
        seen_ids = {video["videoId"] for video in videos if video.get("videoId")}
        if terms and YOUTUBE_LISTINGS_DIR.is_dir():
            for path in sorted(YOUTUBE_LISTINGS_DIR.glob("*.json")):
                try:
                    with path.open(encoding="utf-8") as source:
                        listing = json.load(source)
                except (OSError, json.JSONDecodeError) as error:
                    self.log_error("Could not read YouTube listing %s: %s", path.name, error)
                    continue
                if not isinstance(listing, dict) or not isinstance(listing.get("videos"), list):
                    continue
                channel = str(listing.get("channel") or path.stem)
                for item in listing["videos"]:
                    if (not isinstance(item, dict) or not isinstance(item.get("title"), str) or
                            not re.fullmatch(r"[A-Za-z0-9_-]{11}", str(item.get("videoId")))):
                        continue
                    title = unicodedata.normalize("NFKD", item["title"]).encode("ascii", "ignore").decode().lower()
                    if item["videoId"] not in seen_ids and any(term in title for term in terms):
                        seen_ids.add(item["videoId"])
                        duration = item.get("duration")
                        videos.append({
                            "channel": channel,
                            "videoId": item["videoId"],
                            "title": item["title"],
                            "duration": duration if isinstance(duration, (int, float)) else None,
                        })
        payload = json.dumps(videos, ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def json_response(self, data, status=200):
        payload = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def serve_near_verses(self, request):
        """{"refs": {"b.c.v": [Adventist sources, works]}}: how many cite each verse close to `ref` = "b.c.v"."""
        ref = parse_qs(request.query).get("ref", [""])[0]
        if not re.fullmatch(r"\d{1,2}\.\d{1,3}\.\d{1,3}", ref):
            self.json_response({"error": "Pedido inválido."}, 400)
            return
        try:
            self.json_response({"refs": near_refs(*map(int, ref.split(".")))})
        except (OSError, ValueError, KeyError) as error:
            self.json_response({"error": "Falta o índice (scripts/near_verses.py): " + str(error)[:120]}, 500)

    def serve_similar_verses(self, request):
        """Verses close in meaning to one verse (`ref` = "b.c.v"; `lang` pt|kjv; `n` up to 100; `book` limits to one book):
        [{ref, score}], best first. Uses the verse vectors of scripts/verse_embeddings.py (no model is run)."""
        query = parse_qs(request.query)
        lang = query.get("lang", ["pt"])[0]
        try:
            b, c, v = [int(x) for x in query.get("ref", [""])[0].split(".")]
            n = min(100, max(1, int(query.get("n", ["100"])[0])))
            only = int(query["book"][0]) if query.get("book", [""])[0] != "" else None
        except (ValueError, IndexError):
            self.json_response({"error": "Pedido inválido."}, 400)
            return
        if lang not in ("pt", "kjv"):
            self.json_response({"error": "Língua desconhecida."}, 400)
            return
        try:
            found = similar_verses(lang, (b, c, v), n, only)
        except (OSError, ValueError, ImportError) as error:
            self.json_response({"error": "Não foi possível calcular: " + str(error)[:120]}, 500)
            return
        self.json_response({"verses": [{"ref": f"{k[0]}.{k[1]}.{k[2]}", "score": round(sc, 4)} for k, sc in found]})

    def serve_verse_ranking(self, request):
        """The verses most cited in one source of the app (`source`, see VERSE_RANKING_SOURCES): [{ref, items, mentions}], best first.
        `items` = different works/videos/topics that cite the verse; `mentions` = how many times."""
        query = parse_qs(request.query)
        source = query.get("source", [""])[0]
        by_mentions = query.get("sort", [""])[0] == "mentions"
        if source not in VERSE_RANKING_SOURCES:
            self.json_response({"error": "Fonte desconhecida."}, 400)
            return
        try:
            counts = verse_ranking_counts(source)
        except (OSError, ValueError, KeyError) as error:
            self.json_response({"error": "Não foi possível calcular: " + str(error)[:120]}, 500)
            return
        order = (lambda kv: (-kv[1][1], -kv[1][0], kv[0])) if by_mentions else (lambda kv: (-kv[1][0], -kv[1][1], kv[0]))
        rows = sorted(counts.items(), key=order)[:1500]
        self.json_response({"source": source, "total": len(counts),
                            "verses": [{"ref": ref, "items": n[0], "mentions": n[1]} for ref, n in rows]})

    def serve_youtube_refs(self, request):
        """Every verse ("b.c.v") cited in the videos of a scope: `channel` (one origin), `type` (audio/video),
        `group=social` (posts of social networks; otherwise they are left out). Feeds the verse selectors."""
        query = parse_qs(request.query)
        channel, kind = query.get("channel", [""])[0], query.get("type", [""])[0]
        want_social = query.get("group", [""])[0] == "social"
        youtube_only = query.get("platform", [""])[0] == "youtube"  # YouTube entries have no "platform"
        index = youtube_index(max_age=300)
        passes = []
        for item in index["videos"]:
            passes.append((item.get("platform") in SOCIAL_PLATFORMS) == want_social and
                          (not youtube_only or not item.get("platform")) and
                          (not channel or item.get("channel") == channel) and
                          (kind not in ("audio", "video") or (item.get("mediaType") or "video") == kind))
        refs = [ref for ref, hits in index["refs"].items() if any(passes[video] for video, _ in hits)]
        self.json_response({"refs": refs})

    def serve_youtube_verses(self, request):
        """Imported transcripts that cite any of the verses in `refs`
        ("b.c.v,b.c.v", book index from 0), best first: the videos citing most
        of the verses, each with the moments (line, second, text) they are cited.

        With `window` (seconds; MAX_NEAR_WINDOW = the whole video) each moment also brings what is said
        just before and after it and `near`: the other moments within that many
        seconds that cite Bible verses (the verses discussed together with the
        requested ones). Videos are then ranked by how many such verses they
        cite near the requested ones."""
        query = parse_qs(request.query)
        wanted = [ref for ref in ",".join(query.get("refs", [])).split(",") if YOUTUBE_REF.fullmatch(ref)][:3000]
        try:
            limit = max(1, min(100, int(query.get("limit", ["30"])[0])))
            per_video = max(1, min(50, int(query.get("hits", ["12"])[0])))
            window = max(0, min(MAX_NEAR_WINDOW, int(query.get("window", ["0"])[0])))
        except ValueError:
            limit, per_video, window = 30, 12, 0
        index = youtube_index(max_age=300)
        found = {}
        for ref in dict.fromkeys(wanted):
            for video, line in index["refs"].get(ref, []):
                entry = found.setdefault(video, {"refs": [], "lines": {}})
                if ref not in entry["refs"]:
                    entry["refs"].append(ref)
                entry["lines"].setdefault(line, []).append(ref)
        kind = query.get("type", [""])[0]  # "audio" / "video" (YouTube entries have no mediaType: video)
        if kind in ("audio", "video"):
            found = {k: v for k, v in found.items() if (index["videos"][k].get("mediaType") or "video") == kind}
        # social networks (Instagram…) are their own tab: "group=social" asks for them, otherwise they are left out
        want_social = query.get("group", [""])[0] == "social"
        found = {k: v for k, v in found.items() if (index["videos"][k].get("platform") in SOCIAL_PLATFORMS) == want_social}
        if query.get("platform", [""])[0] == "youtube":  # only YouTube's own videos
            found = {k: v for k, v in found.items() if not index["videos"][k].get("platform")}
        channel = query.get("channel", [""])[0]  # only the videos of this channel / origin
        if channel:
            found = {k: v for k, v in found.items() if index["videos"][k].get("channel") == channel}
        ranked = sorted(found.items(), key=lambda kv: (-len(kv[1]["refs"]), -len(kv[1]["lines"]),
                                                      index["videos"][kv[0]]["title"]))

        def clip(text, size=700):
            text = str(text)
            return text if len(text) <= size else text[:size - 3] + "…"

        wanted_set = set(wanted)
        videos = []
        # with a window, read more candidates and rank them by the verses cited near
        for video, entry in ranked[:max(limit, 300) if window else limit]:
            item = index["videos"][video]
            try:
                data = read_youtube_item(item)
            except (OSError, json.JSONDecodeError, ValueError):
                continue
            starts = media_starts(data)
            lines = data["lines"]

            def start_of(number):
                return starts[number] if number < len(starts) and isinstance(starts[number], int) else None
            # every verse cited at each moment, not only the requested ones
            line_refs = {}
            for ref, numbers in data["references"].items():
                if YOUTUBE_REF.fullmatch(ref) and isinstance(numbers, list):
                    for number in numbers:
                        if isinstance(number, int):
                            line_refs.setdefault(number, []).append(ref)
            hit_lines = sorted(number for number in entry["lines"] if 0 <= number < len(lines))[:per_video]
            hits, near_refs = [], set()
            for line in hit_lines:
                hit = {"line": line, "refs": entry["lines"][line], "allRefs": line_refs.get(line, [])[:40],
                       "start": start_of(line), "text": clip(lines[line])}
                near_refs.update(ref for ref in hit["allRefs"] if ref not in wanted_set)
                if window:
                    hit["before"] = clip(lines[line - 1], 500) if line > 0 else ""
                    hit["after"] = clip(lines[line + 1], 500) if line + 1 < len(lines) else ""
                    here = hit["start"] or 0
                    near = []
                    for number in sorted(line_refs, key=lambda n: abs(n - line)):
                        when = start_of(number)
                        if number != line and number not in entry["lines"] and \
                                when is not None and abs(when - here) <= window and 0 <= number < len(lines):
                            refs = [ref for ref in line_refs[number] if ref not in wanted_set][:60]
                            if refs:
                                near.append({"line": number, "start": when, "refs": refs, "text": clip(lines[number])})
                                near_refs.update(refs)
                        if len(near) >= 400:
                            break
                    hit["near"] = sorted(near, key=lambda n: n["line"])
                hits.append(hit)
            videos.append(dict(youtube_public(item), refs=entry["refs"], lineCount=len(entry["lines"]), hits=hits,
                               nearCount=len(near_refs)))
        if window:
            videos.sort(key=lambda v: (-v["nearCount"], -v["lineCount"], v["title"]))
            videos = videos[:limit]
        self.json_response({"videos": videos, "total": len(found), "imported": len(index["videos"])})

    def serve_library_verses(self, request):
        """Books of one study-library collection (`collection`) that cite any of
        the verses in `refs` ("b.c.v,b.c.v", book index from 0): see library_verses."""
        query = parse_qs(request.query)
        collection = query.get("collection", [""])[0]
        if collection not in LIBRARY_COLLECTIONS:
            self.send_error(400, "Unknown collection")
            return
        wanted = [ref for ref in ",".join(query.get("refs", [])).split(",") if YOUTUBE_REF.fullmatch(ref)][:3000]
        try:
            limit = max(1, min(100, int(query.get("limit", ["30"])[0])))
            per_book = max(1, min(50, int(query.get("hits", ["8"])[0])))
        except ValueError:
            limit, per_book = 30, 8
        self.json_response(library_verses(collection, wanted, limit, per_book))

    def serve_practice_context(self, request):
        query = parse_qs(request.query)
        collection = query.get("collection", [""])[0]
        book_id = query.get("id", [""])[0]
        reference = query.get("ref", [""])[0]
        if collection not in PRACTICE_CONTEXT_COLLECTIONS or not book_id or not YOUTUBE_REF.fullmatch(reference):
            self.translation_response(400, {"error": "Documento de origem ou referência inválidos."})
            return
        try:
            result = practice_source_context(collection, book_id, reference)
        except (OSError, json.JSONDecodeError, ValueError) as error:
            self.log_error("Could not read practice source %s/%s: %s", collection, book_id, error)
            self.translation_response(500, {"error": "Não foi possível ler o documento de origem."})
            return
        if result is None:
            self.translation_response(404, {"error": "Documento de origem não encontrado."})
            return
        self.translation_response(200, result)

    def serve_youtube_item(self, request):
        """One imported transcript (by `id` or `videoId`): lines, start seconds, references."""
        query = parse_qs(request.query)
        item_id, video_id = query.get("id", [""])[0], query.get("videoId", [""])[0]
        item = next((video for video in youtube_index()["videos"]
                     if (item_id and video["id"] == item_id) or (video_id and video.get("videoId") == video_id)), None)
        if item is None:
            self.json_response({"error": "Transcrição não importada."}, 404)
            return
        try:
            data = read_youtube_item(item)
        except (OSError, json.JSONDecodeError, ValueError) as error:
            self.log_error("Could not read transcript %s: %s", item["id"], error)
            self.json_response({"error": "Não foi possível ler a transcrição."}, 500)
            return
        self.json_response(dict(youtube_public(item), lines=data["lines"], starts=media_starts(data),
                                sections=data.get("sections") or [], references=data["references"]))

    def serve_poetry(self):
        """Catalogue of the poetry collections (import_poetry.py): one study book per hymnal or author."""
        books = []
        if POETRY_CATALOG.is_file():
            try:
                with POETRY_CATALOG.open(encoding="utf-8") as source:
                    catalog = json.load(source)
                if not isinstance(catalog, dict) or catalog.get("version") != 1 or not isinstance(catalog.get("books"), list):
                    raise ValueError("Invalid poetry catalog")
                seen = set()
                for item in catalog["books"]:
                    if (not isinstance(item, dict) or not isinstance(item.get("id"), str) or
                            not re.fullmatch(r"poetry-[a-z0-9]+(?:-[a-z0-9]+)*", item["id"]) or
                            item["id"] in seen or not isinstance(item.get("title"), str) or
                            item.get("language") not in ("eng", "por", "spa")):
                        raise ValueError("Invalid poetry catalog entry")
                    seen.add(item["id"])
                    books.append({key: item.get(key) for key in ("id", "title", "language", "group", "poems")})
            except (OSError, json.JSONDecodeError, ValueError) as error:
                self.log_error("Could not read poetry catalog: %s", error)
                self.send_error(500, "Could not read poetry catalog")
                return
        payload = json.dumps(books, ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def serve_literature(self):
        """Catalogue of the Christian literature collection (scripts/import_literature.py)."""
        books = []
        for item in _catalog_list(LITERATURE_CATALOG, "books"):
            if (re.fullmatch(r"literature-[a-z0-9]+(?:-[a-z0-9]+)*", item["id"]) and
                    item.get("language") in ("eng", "por", "spa") and book_path(item["id"], item, STUDY_BOOK_DIR).is_file()):
                books.append({key: item.get(key) for key in ("id", "title", "language", "author", "group", "origin", "source")})
        self.json_response(books)

    def serve_dissertations(self):
        dissertations = []
        if DISSERTATION_CATALOG.is_file():
            try:
                with DISSERTATION_CATALOG.open(encoding="utf-8") as source:
                    catalog = json.load(source)
                if not isinstance(catalog, dict) or catalog.get("version") != 1 or not isinstance(catalog.get("dissertations"), list):
                    raise ValueError("Invalid dissertation catalog")
                seen = set()
                for item in catalog["dissertations"]:
                    if not isinstance(item, dict):
                        raise ValueError("Invalid dissertation catalog entry")
                    dis_id = item.get("id")
                    if (not isinstance(dis_id, str) or
                            not re.fullmatch(r"dissertation-[a-z0-9]+(?:-[a-z0-9]+)*", dis_id) or
                            dis_id in seen or not isinstance(item.get("title"), str) or
                            item.get("language") not in ("eng", "por") or
                            not book_path(dis_id, item, STUDY_BOOK_DIR).is_file()):
                        raise ValueError("Invalid or missing dissertation data")
                    seen.add(dis_id)
                    dissertations.append({
                        "id": dis_id,
                        "title": item["title"],
                        "language": item["language"],
                    })
            except (OSError, json.JSONDecodeError, ValueError) as error:
                self.log_error("Could not read dissertation catalog: %s", error)
                self.send_error(500, "Could not read dissertation catalog")
                return

        payload = json.dumps(dissertations, ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def serve_sabbath(self):
        lessons = []
        if SABBATH_CATALOG.is_file():
            try:
                with SABBATH_CATALOG.open(encoding="utf-8") as source:
                    catalog = json.load(source)
                if not isinstance(catalog, dict) or catalog.get("version") != 1 or not isinstance(catalog.get("books"), list):
                    raise ValueError("Invalid sabbath catalog")
                seen = set()
                for item in catalog["books"]:
                    if not isinstance(item, dict):
                        raise ValueError("Invalid sabbath catalog entry")
                    book_id = item.get("id")
                    if (not isinstance(book_id, str) or
                            not re.fullmatch(r"sabbath-[a-z0-9]+(?:-[a-z0-9]+)*", book_id) or
                            book_id in seen or not isinstance(item.get("title"), str) or
                            item.get("language") not in ("eng", "por", "spa") or
                            not book_path(book_id, item, STUDY_BOOK_DIR).is_file()):
                        raise ValueError("Invalid or missing sabbath lesson data")
                    seen.add(book_id)
                    lessons.append({
                        "id": book_id,
                        "title": item["title"],
                        "language": item["language"],
                    })
            except (OSError, json.JSONDecodeError, ValueError) as error:
                self.log_error("Could not read sabbath catalog: %s", error)
                self.send_error(500, "Could not read sabbath catalog")
                return

        payload = json.dumps(lessons, ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def serve_commentary(self, request):
        book = parse_qs(request.query).get("book", [""])[0]
        filename = COMMENTARY_FILES.get(book)
        if not filename:
            self.send_error(400, "Unknown commentary book")
            return
        path = COMMENTARY_DIR / filename
        if not path.is_file():
            self.send_error(404, "Commentary PDF not found in Downloads/SdaBibleCommentary1980")
            return
        try:
            if request.path == "/commentary-page":
                page_number = parse_qs(request.query).get("page", [""])[0]
                if not page_number.isdigit() or int(page_number) < 1:
                    self.send_error(400, "A valid PDF page is required")
                    return
                with pymupdf.open(path) as document:
                    if int(page_number) > document.page_count:
                        self.send_error(404, "Commentary page not found")
                        return
                    payload = json.dumps(
                        {"text": document[int(page_number) - 1].get_text().strip()},
                        ensure_ascii=False,
                    ).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)
            elif request.path == "/commentary-verse":
                params = parse_qs(request.query)
                chapter = params.get("chapter", [""])[0]
                verse = params.get("verse", [""])[0]
                if book in COMMENTARY_INTRODUCTIONS or not chapter.isdigit() or not verse.isdigit() or not (1 <= int(chapter) <= 150 and 1 <= int(verse) <= 176):
                    self.send_error(400, "A valid chapter and verse are required")
                    return
                stat = path.stat()
                index = commentary_index(str(path), stat.st_mtime_ns, stat.st_size, book)
                if int(chapter) not in index["chapters"]:
                    self.send_error(404, "Commentary chapter not found")
                    return
                entries = commentary_verses(str(path), stat.st_mtime_ns, stat.st_size, book)
                payload = json.dumps(
                    {"entries": entries.get(int(chapter), {}).get(int(verse), [])},
                    ensure_ascii=False,
                ).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)
            elif request.path == "/commentary-index":
                stat = path.stat()
                index = commentary_index(str(path), stat.st_mtime_ns, stat.st_size, book)
                payload = json.dumps(index).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)
            else:
                self.serve_commentary_pdf(path)
        except (OSError, RuntimeError, ValueError) as error:
            self.log_error("Could not read commentary PDF %s: %s", filename, error)
            self.send_error(500, "Could not read commentary PDF")

    def serve_commentary_pdf(self, path):
        with path.open("rb") as pdf:
            size = path.stat().st_size
            start, end = 0, size - 1
            range_header = self.headers.get("Range")
            if range_header:
                match = re.fullmatch(r"bytes=(\d*)-(\d*)", range_header.strip())
                if not match or not (match.group(1) or match.group(2)):
                    self.send_error(416, "Invalid byte range")
                    return
                if not match.group(1):
                    suffix = int(match.group(2))
                    start = max(0, size - suffix)
                else:
                    start = int(match.group(1))
                    if match.group(2):
                        end = min(end, int(match.group(2)))
                if start >= size or start > end:
                    self.send_response(416)
                    self.send_header("Content-Range", "bytes */%s" % size)
                    self.send_header("Content-Length", "0")
                    self.end_headers()
                    return
            self.send_response(206 if range_header else 200)
            self.send_header("Content-Type", "application/pdf")
            self.send_header("Accept-Ranges", "bytes")
            self.send_header("Content-Length", str(end - start + 1))
            if range_header:
                self.send_header("Content-Range", "bytes %s-%s/%s" % (start, end, size))
            self.end_headers()
            pdf.seek(start)
            remaining = end - start + 1
            while remaining:
                chunk = pdf.read(min(65536, remaining))
                if not chunk:
                    break
                self.wfile.write(chunk)
                remaining -= len(chunk)

    # ---- static files: gzip for text, revalidation with ETag, long cache for the hashed React assets
    COMPRESSIBLE = ("text/", "application/javascript", "text/javascript", "application/json", "image/svg+xml", "application/xml")
    GZIP_CACHE = {}

    def send_head(self):
        self._cache_control = None
        path = self.translate_path(self.path)
        if not os.path.isfile(path) or "Range" in self.headers:
            return super().send_head()
        info = os.stat(path)
        etag = '"%x-%x"' % (info.st_mtime_ns, info.st_size)
        hashed = urlsplit(self.path).path.startswith("/app/assets/")
        self._cache_control = "public, max-age=31536000, immutable" if hashed else "no-cache"
        if self.headers.get("If-None-Match") == etag:
            self.send_response(304)
            self.send_header("ETag", etag)
            self.end_headers()
            return None
        content_type = self.guess_type(path)
        wants_gzip = "gzip" in self.headers.get("Accept-Encoding", "") and info.st_size > 1024 and content_type.startswith(self.COMPRESSIBLE)
        if not wants_gzip:
            return super().send_head()
        import gzip
        import io
        cached = self.GZIP_CACHE.get(path)
        if not cached or cached[0] != etag:
            with open(path, "rb") as source:
                cached = (etag, gzip.compress(source.read(), compresslevel=6))
            self.GZIP_CACHE[path] = cached
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Encoding", "gzip")
        self.send_header("Vary", "Accept-Encoding")
        self.send_header("ETag", etag)
        self.send_header("Last-Modified", self.date_time_string(info.st_mtime))
        self.send_header("Content-Length", str(len(cached[1])))
        self.end_headers()
        return io.BytesIO(cached[1])

    def end_headers(self):
        self.send_header("Cache-Control", getattr(self, "_cache_control", None) or "no-store")
        super().end_headers()


class ThreadingTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    daemon_threads = True
    # Linux: rebind at once after a restart (connections in TIME_WAIT); it never lets a
    # second server listen on the port. Windows' SO_REUSEADDR would, so not there.
    allow_reuse_address = os.name != "nt"
    # The default backlog (5) makes Windows refuse connections when a page
    # (and the React app with an embedded page) requests many files at once.
    request_queue_size = 128


if __name__ == "__main__":
    with ThreadingTCPServer(("127.0.0.1", 8791), Handler) as httpd:
        httpd.serve_forever()
