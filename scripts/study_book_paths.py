"""Where each study-book JSON lives under data/study-books/ (one folder per collection).

Mirrors study-book-paths.js — keep both in step. Catalogue files
(magazines.json, youtube.json, …) stay at the top of data/study-books/.
"""

from pathlib import Path
import re
import unicodedata

STUDY_BOOK_DIR = Path(__file__).resolve().parent.parent / "data" / "study-books"  # scripts/ -> app folder
MAGAZINES = ("adventist-review", "elders-digest", "jats", "davarlogos", "revista-adventista", "amazing-facts", "novo-tempo",
             "nuevo-tiempo", "internet-archive",
             # journals of Andrews University (download_journal_pdfs.py), several words long
             "andrews-university-seminary-studies",
             "andrews-university-seminary-student-journal",
             "ellen-white-and-current-issues-symposium",
             "ellen-white-issues-symposium",
             "journal-of-adventist-libraries-and-archives",
             "journal-of-adventist-mission-studies",
             "journal-of-adventist-studies",
             "journal-of-adventist-youth-and-young-adult-ministries",
             "journal-of-applied-christian-leadership",
             "perspective-digest",
             "shabbat-shalom",
             # General Conference Archives (download_gc_archives.py)
             "review-and-herald", "signs-of-the-times", "present-truth", "sabbath-school-quarterly",
             "general-conference-bulletin", "youth-s-instructor")


def slugify(text):
    normalized = unicodedata.normalize("NFKD", str(text or "").casefold())
    normalized = "".join(char for char in normalized if not unicodedata.combining(char))
    return "-".join(re.findall(r"[a-z0-9]+", normalized))


def folder(book_id, item=None):
    if book_id.startswith("egw-"):
        return "ellen-white"
    if book_id.startswith("dissertation-"):
        return "dissertacoes"
    if book_id.startswith("literature-"):
        return "literatura"
    if book_id.startswith("lib-"):
        return "biblioteca"
    if book_id.startswith("poetry-"):
        return "poesia"
    if book_id.startswith("music-"):
        return "musica"
    if book_id.startswith("sabbath-"):
        return "escola-sabatina"
    if book_id.startswith(("resource-book-", "fm-planbook-")):
        return "familia"
    if book_id.startswith("magazine-"):
        rest = book_id[len("magazine-"):]
        name = next((slug for slug in MAGAZINES if rest.startswith(slug + "-")), rest.split("-")[0])
        return "revistas/" + name
    if book_id.startswith("youtube-"):
        channel = slugify((item or {}).get("channel"))
        return "youtube/" + (channel or "outros")
    if book_id.startswith("media-"):
        # transcripts from other platforms: media/<platform>/<organisation>
        item = item or {}
        platform = slugify(item.get("platform")) or book_id.split("-")[1]
        return f"media/{platform}/" + (slugify(item.get("source")) or "outros")
    return "livros"


def book_path(book_id, item=None, base=STUDY_BOOK_DIR):
    """The JSON file of a study book (the old flat location if it was not moved yet)."""
    path = Path(base) / folder(book_id, item) / f"{book_id}.json"
    legacy = Path(base) / f"{book_id}.json"
    return legacy if not path.exists() and legacy.exists() else path
