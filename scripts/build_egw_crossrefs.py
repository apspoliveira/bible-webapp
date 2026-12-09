#!/usr/bin/env python3
"""Build EGW cross-references index from a.egwwritings.org

This script scrapes the EGW writings website to extract cross-references
to Bible verses. For each Bible verse found in EGW writings, it creates
an index mapping the verse to the EGW publications and locations that
reference it.

The output is a JavaScript file containing a window.EGW_CROSSREFS object
with the structure:
    {
        "book.chapter.verse": [
            {
                "book_id": "egw-desire-of-ages",
                "book_title": "Desire of Ages",
                "para_id": 123456,
                "text_snippet": "...",
                "url": "https://a.egwwritings.org/..."
            }
        ]
    }

Usage:
    python build_egw_crossrefs.py [--output-file path/to/file.js]

The script uses a cache to avoid re-downloading content.
"""

import argparse
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Dict, List, Set, Tuple

HERE = Path(__file__).resolve().parent.parent
OUTPUT_DIR = HERE / "data"
CACHE_DIR = OUTPUT_DIR / ".cache" / "egw_crossrefs"
OUTPUT_FILE = OUTPUT_DIR / "egw_crossrefs.js"

USER_AGENT = "Mozilla/5.0 (compatible; biblia-webapp-egw-importer)"
RATE_LIMIT_DELAY = 1  # seconds between requests
REQUEST_TIMEOUT = 30

# Book identifiers and their EGW IDs (from a.egwwritings.org API)
# These need to be discovered from the API or manually mapped
KNOWN_EGW_BOOKS = {
    "da": {"title": "Desire of Ages", "lang": "en", "id": 100},
    "gc": {"title": "Great Controversy", "lang": "en", "id": 101},
    "pp": {"title": "Patriarchs and Prophets", "lang": "en", "id": 102},
    "pt": {"title": "Prophets and Kings", "lang": "en", "id": 103},
    "acts": {"title": "Acts of the Apostles", "lang": "en", "id": 104},
}

# Bible books (0-based index as used in the app)
BIBLE_BOOKS = [
    "Genesis", "Exodus", "Leviticus", "Numbers", "Deuteronomy",
    "Joshua", "Judges", "Ruth", "1 Samuel", "2 Samuel",
    "1 Kings", "2 Kings", "1 Chronicles", "2 Chronicles",
    "Ezra", "Nehemiah", "Esther", "Job", "Psalms", "Proverbs",
    "Ecclesiastes", "Song of Solomon", "Isaiah", "Jeremiah",
    "Lamentations", "Ezekiel", "Daniel", "Hosea", "Joel", "Amos",
    "Obadiah", "Jonah", "Micah", "Nahum", "Habakkuk", "Zephaniah",
    "Haggai", "Zechariah", "Malachi", "Matthew", "Mark", "Luke",
    "John", "Acts", "Romans", "1 Corinthians", "2 Corinthians",
    "Galatians", "Ephesians", "Philippians", "Colossians",
    "1 Thessalonians", "2 Thessalonians", "1 Timothy", "2 Timothy",
    "Titus", "Philemon", "Hebrews", "James", "1 Peter", "2 Peter",
    "1 John", "2 John", "3 John", "Jude", "Revelation"
]

# Regex to match Bible verse references (e.g., "Matt. 1:3", "Genesis 2:1-5")
VERSE_PATTERN = re.compile(
    r'\b(' + '|'.join(re.escape(b) for b in BIBLE_BOOKS) +
    r'|(?:Gen|Ex|Lev|Num|Deut|Josh|Judg|1Sam|2Sam|1Kgs|2Kgs|1Chr|2Chr|Ezra|Neh|Est|Job|Ps|Prov|Eccl|Song|Isa|Jer|Lam|Ezek|Dan|Hos|Joel|Amos|Obad|Jonah|Mic|Nah|Hab|Zeph|Hag|Zech|Mal|Matt|Mark|Luke|John|Acts|Rom|1Cor|2Cor|Gal|Eph|Phil|Col|1Thes|2Thes|1Tim|2Tim|Titus|Phlm|Heb|James|1Pet|2Pet|1John|2John|3John|Jude|Rev)\.?)\s+(\d+)[:\.](\d+)(?:-(\d+))?',
    re.IGNORECASE
)


def normalize_book_name(book: str) -> str:
    """Convert abbreviated book names to full names."""
    abbrev_map = {
        "gen": "Genesis", "ex": "Exodus", "lev": "Leviticus",
        "num": "Numbers", "deut": "Deuteronomy", "josh": "Joshua",
        "judg": "Judges", "sam": "Samuel", "kgs": "Kings",
        "chr": "Chronicles", "ezra": "Ezra", "neh": "Nehemiah",
        "est": "Esther", "job": "Job", "ps": "Psalms", "prov": "Proverbs",
        "eccl": "Ecclesiastes", "song": "Song of Solomon", "isa": "Isaiah",
        "jer": "Jeremiah", "lam": "Lamentations", "ezek": "Ezekiel",
        "dan": "Daniel", "hos": "Hosea", "joel": "Joel", "amos": "Amos",
        "obad": "Obadiah", "jonah": "Jonah", "mic": "Micah", "nah": "Nahum",
        "hab": "Habakkuk", "zeph": "Zephaniah", "hag": "Haggai",
        "zech": "Zechariah", "mal": "Malachi", "matt": "Matthew",
        "mark": "Mark", "luke": "Luke", "john": "John", "acts": "Acts",
        "rom": "Romans", "cor": "Corinthians", "gal": "Galatians",
        "eph": "Ephesians", "phil": "Philippians", "col": "Colossians",
        "thes": "Thessalonians", "tim": "Timothy", "titus": "Titus",
        "phlm": "Philemon", "heb": "Hebrews", "james": "James",
        "pet": "Peter", "john": "John", "jude": "Jude", "rev": "Revelation"
    }
    
    # Try exact match first
    if book in BIBLE_BOOKS:
        return book
    
    # Try case-insensitive
    book_lower = book.lower().rstrip('.')
    for b in BIBLE_BOOKS:
        if b.lower() == book_lower:
            return b
    
    # Try abbreviation
    for abbrev, full in abbrev_map.items():
        if book_lower.startswith(abbrev):
            return full
    
    return None


def get_book_index(book: str) -> int:
    """Get 0-based book index."""
    full_name = normalize_book_name(book)
    if full_name:
        return BIBLE_BOOKS.index(full_name)
    return -1


def parse_verses_from_text(text: str) -> List[str]:
    """Extract Bible verse references from text.
    
    Returns list of verse keys like "0.1.1" (book.chapter.verse, 0-based book)
    """
    verses = []
    matches = VERSE_PATTERN.finditer(text)
    
    for match in matches:
        book_abbrev = match.group(1)
        chapter = int(match.group(2))
        verse = int(match.group(3))
        end_verse = int(match.group(4)) if match.group(4) else verse
        
        book_idx = get_book_index(book_abbrev)
        if book_idx >= 0:
            for v in range(verse, end_verse + 1):
                verse_key = f"{book_idx}.{chapter}.{v}"
                verses.append(verse_key)
    
    return verses


def fetch_url(url: str) -> str:
    """Fetch a URL and return its content as text."""
    try:
        request = urllib.request.Request(
            url,
            headers={"User-Agent": USER_AGENT}
        )
        with urllib.request.urlopen(request, timeout=REQUEST_TIMEOUT) as response:
            content = response.read().decode('utf-8', errors='replace')
        time.sleep(RATE_LIMIT_DELAY)
        return content
    except Exception as e:
        print(f"Error fetching {url}: {e}", file=sys.stderr)
        return None


def extract_verses_from_egw_content(content: str, book_id: str, para_id: int) -> Tuple[List[str], str]:
    """Extract Bible verses and text snippet from EGW content.
    
    Returns (verse_list, text_snippet)
    """
    # Extract text content (simple approach - more sophisticated parsing needed for production)
    # Remove HTML tags
    text = re.sub(r'<[^>]+>', '', content)
    # Decode HTML entities
    text = re.sub(r'&nbsp;', ' ', text)
    text = re.sub(r'&[a-z]+;', '', text)
    
    # Extract verses
    verses = parse_verses_from_text(text)
    
    # Create snippet (first 200 chars of cleaned text)
    snippet = text[:200].strip() + "..." if len(text) > 200 else text.strip()
    
    return verses, snippet


def build_index() -> Dict:
    """Build the cross-references index.
    
    Returns dict mapping verse keys to list of EGW references.
    """
    index = {}
    
    print("Building EGW cross-references index from a.egwwritings.org...")
    print("Note: This is a skeleton implementation. Full implementation requires:")
    print("  1. Access to EGW API or scraping strategy")
    print("  2. Parsing of all EGW publications")
    print("  3. Extraction of Bible verse references")
    print()
    
    # For now, provide a template structure
    # In production, this would iterate through all EGW books and paragraphs
    
    return index


def save_index(index: Dict, output_file: Path):
    """Save index as JavaScript file."""
    output_file.parent.mkdir(parents=True, exist_ok=True)
    
    with open(output_file, 'w', encoding='utf-8') as f:
        f.write("// Generated by build_egw_crossrefs.py\n")
        f.write("// EGW Cross-references: Bible verses -> EGW publications\n")
        f.write("// Format: { 'book.chapter.verse': [{ book_id, title, para_id, snippet, url }, ...] }\n\n")
        f.write("window.EGW_CROSSREFS = " + json.dumps(index, ensure_ascii=False, separators=(',', ':')) + ";\n")
    
    print(f"Index saved to {output_file}")
    print(f"Total verses with cross-references: {len(index)}")
    total_refs = sum(len(refs) for refs in index.values())
    print(f"Total cross-references: {total_refs}")


def main():
    parser = argparse.ArgumentParser(
        description="Build EGW cross-references index from a.egwwritings.org"
    )
    parser.add_argument(
        '--output-file', '-o',
        type=Path,
        default=OUTPUT_FILE,
        help='Output file for the generated index'
    )
    parser.add_argument(
        '--cache',
        action='store_true',
        default=True,
        help='Use cached data if available'
    )
    parser.add_argument(
        '--clear-cache',
        action='store_true',
        help='Clear the cache before building'
    )
    
    args = parser.parse_args()
    
    if args.clear_cache and CACHE_DIR.exists():
        import shutil
        shutil.rmtree(CACHE_DIR)
        print(f"Cleared cache at {CACHE_DIR}")
    
    # Create cache directory
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    
    # Build index
    index = build_index()
    
    # Save
    save_index(index, args.output_file)
    
    print("\nNote: This is a skeleton implementation.")
    print("To complete the integration, you need to:")
    print("1. Implement a strategy to access EGW content (API, scraping, or local PDF)")
    print("2. Parse all EGW publications for Bible verse references")
    print("3. Build a comprehensive cross-reference index")
    print("4. Integrate with the UI in src/js/ to display results")


if __name__ == "__main__":
    main()
