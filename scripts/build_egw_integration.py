#!/usr/bin/env python3
"""Build EGW cross-references index using multiple data sources.

This comprehensive tool integrates:
1. EGW writings from a.egwwritings.org (via web scraping)
2. YouTube sermon transcripts (using youtube_transcript_api)
3. Local PDF indices (like egw-index-scripture.pdf)

The output creates JavaScript indices for the bible-webapp that map Bible verses
to their references in the Spirit of Prophecy writings and related sermons.

Installation:
    pip install youtube-transcript-api yt-dlp pymupdf

Usage:
    python build_egw_integration.py --all
    python build_egw_integration.py --source youtube --channel-url "https://www.youtube.com/@channelname"
    python build_egw_integration.py --source egw-writings
    python build_egw_integration.py --source pdf --pdf-path "path/to/pdf"
"""

import argparse
import json
import os
import re
import sys
import time
import urllib.request
from collections import defaultdict
from pathlib import Path
from typing import Dict, List, Set, Tuple, Optional
from datetime import datetime

# Optional imports - will warn if missing
try:
    from youtube_transcript_api import YouTubeTranscriptApi
    HAS_YOUTUBE_API = True
except ImportError:
    HAS_YOUTUBE_API = False

try:
    import yt_dlp
    HAS_YT_DLP = False
except ImportError:
    HAS_YT_DLP = False

try:
    import pymupdf
    HAS_PYMUPDF = True
except ImportError:
    HAS_PYMUPDF = False

HERE = Path(__file__).resolve().parent.parent
DATA_DIR = HERE / "data"
OUTPUT_FILE = DATA_DIR / "egw_crossrefs.js"
CACHE_DIR = DATA_DIR / ".cache" / "egw"
YOUTUBE_CACHE = CACHE_DIR / "youtube"
LOG_FILE = HERE / "egw_integration.log"

USER_AGENT = "Mozilla/5.0 (compatible; biblia-webapp-egw-importer)"
RATE_LIMIT_DELAY = 2  # seconds between requests
REQUEST_TIMEOUT = 30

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

# Abbreviation mappings
ABBREV_MAP = {
    "gen": "Genesis", "ex": "Exodus", "lev": "Leviticus",
    "num": "Numbers", "deut": "Deuteronomy", "josh": "Joshua",
    "judg": "Judges", "ruth": "Ruth", "sam": "Samuel", "kgs": "Kings",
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
    "pet": "Peter", "jude": "Jude", "rev": "Revelation"
}

# Regex patterns for Bible verse matching
# Matches: "Matt. 1:3", "Genesis 2:1-5", "Rom 3:3", "1 Cor 13:4-7", etc.
VERSE_PATTERN = re.compile(
    r'\b(?:' +
    '|'.join(re.escape(b) for b in BIBLE_BOOKS) + '|' +
    '|'.join(ABBREV_MAP.keys()) +
    r')\b\.?\s*(\d+)(?::|\.)(\d+)(?:\s*(?:[-–—]|to)\s*(\d+))?',
    re.IGNORECASE
)

class Logger:
    """Simple logger to file and console."""
    
    def __init__(self, log_file: Path):
        self.log_file = log_file
        self.log_file.parent.mkdir(parents=True, exist_ok=True)
    
    def log(self, message: str, level: str = "INFO"):
        timestamp = datetime.now().isoformat()
        formatted = f"[{timestamp}] {level}: {message}"
        print(formatted)
        with open(self.log_file, 'a', encoding='utf-8') as f:
            f.write(formatted + "\n")
    
    def info(self, message: str):
        self.log(message, "INFO")
    
    def warning(self, message: str):
        self.log(message, "WARN")
    
    def error(self, message: str):
        self.log(message, "ERROR")


class BibleVerseExtractor:
    """Extract Bible verse references from text."""
    
    def __init__(self):
        self.bible_book_set = set(BIBLE_BOOKS)
        self.abbrev_map = ABBREV_MAP
    
    def normalize_book_name(self, book: str) -> Optional[str]:
        """Convert abbreviated or partial book names to full names."""
        if book in self.bible_book_set:
            return book
        
        book_lower = book.lower().rstrip('.')
        
        # Try exact match (case-insensitive)
        for b in self.bible_book_set:
            if b.lower() == book_lower:
                return b
        
        # Try abbreviation map
        for abbrev, full in self.abbrev_map.items():
            if book_lower.startswith(abbrev):
                return full
        
        return None
    
    def get_book_index(self, book: str) -> int:
        """Get 0-based book index."""
        full_name = self.normalize_book_name(book)
        if full_name and full_name in BIBLE_BOOKS:
            return BIBLE_BOOKS.index(full_name)
        return -1
    
    def extract_verses(self, text: str) -> List[str]:
        """Extract Bible verse references from text.
        
        Returns list of verse keys like "0.1.1" (book.chapter.verse, 0-based book)
        """
        verses = []
        matches = VERSE_PATTERN.finditer(text)
        
        for match in matches:
            book_abbrev = match.group(0).split()[0].rstrip('.:')
            chapter = int(match.group(1))
            verse = int(match.group(2))
            end_verse = int(match.group(3)) if match.group(3) else verse
            
            book_idx = self.get_book_index(book_abbrev)
            if book_idx >= 0:
                # Cap at reasonable chapter/verse numbers
                if chapter > 150 or verse > 300:
                    continue
                
                for v in range(verse, min(end_verse + 1, verse + 50)):
                    verse_key = f"{book_idx}.{chapter}.{v}"
                    if verse_key not in verses:
                        verses.append(verse_key)
        
        return verses


class YouTubeTranscriptCollector:
    """Collect transcripts from YouTube channels."""
    
    def __init__(self, logger: Logger, cache_dir: Path):
        self.logger = logger
        self.cache_dir = cache_dir
        self.cache_dir.mkdir(parents=True, exist_ok=True)
        self.verse_extractor = BibleVerseExtractor()
        
        if not HAS_YOUTUBE_API:
            self.logger.warning("youtube_transcript_api not installed. "
                              "Install with: pip install youtube-transcript-api")
    
    def extract_video_id(self, url: str) -> Optional[str]:
        """Extract video ID from YouTube URL."""
        patterns = [
            r'(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)',
            r'([a-zA-Z0-9_-]{11})'  # Direct 11-char ID
        ]
        
        for pattern in patterns:
            match = re.search(pattern, url)
            if match:
                return match.group(1)
        return None
    
    def get_transcript(self, video_id: str, video_title: str = "") -> Optional[Dict]:
        """Download transcript for a single video.
        
        Returns dict with 'text', 'verses', and 'metadata'
        """
        if not HAS_YOUTUBE_API:
            self.logger.error("youtube_transcript_api not available")
            return None
        
        try:
            self.logger.info(f"Downloading transcript: {video_id} ({video_title})")
            transcript_list = YouTubeTranscriptApi.get_transcript(video_id)
            
            # Combine all transcript segments
            full_text = " ".join([seg['text'] for seg in transcript_list])
            
            # Extract verses
            verses = self.verse_extractor.extract_verses(full_text)
            
            return {
                'video_id': video_id,
                'title': video_title,
                'text': full_text,
                'verses': verses,
                'url': f"https://www.youtube.com/watch?v={video_id}",
                'timestamp': datetime.now().isoformat()
            }
        
        except Exception as e:
            self.logger.error(f"Failed to get transcript for {video_id}: {e}")
            return None
    
    def collect_from_channel(self, channel_url: str) -> List[Dict]:
        """Collect transcripts from all videos in a channel.
        
        Requires yt-dlp to be installed.
        """
        if not HAS_YT_DLP:
            self.logger.error("yt-dlp not installed. "
                            "Install with: pip install yt-dlp")
            return []
        
        transcripts = []
        
        try:
            self.logger.info(f"Fetching videos from channel: {channel_url}")
            
            # Use yt-dlp to get all videos
            ydl_opts = {
                'quiet': True,
                'extract_flat': True,
                'playlistend': None,
                'socket_timeout': REQUEST_TIMEOUT
            }
            
            with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                info = ydl.extract_info(channel_url + "/videos", download=False)
                
                if 'entries' in info:
                    for i, entry in enumerate(info['entries']):
                        if not entry or 'id' not in entry:
                            continue
                        
                        video_id = entry['id']
                        title = entry.get('title', 'Unknown')
                        
                        # Get transcript
                        transcript = self.get_transcript(video_id, title)
                        if transcript:
                            transcripts.append(transcript)
                        
                        # Rate limiting
                        time.sleep(1 + (i % 3))
        
        except Exception as e:
            self.logger.error(f"Failed to collect from channel: {e}")
        
        self.logger.info(f"Collected {len(transcripts)} transcripts from channel")
        return transcripts


class EGWWritingsCollector:
    """Collect cross-references from EGW writings website."""
    
    def __init__(self, logger: Logger, cache_dir: Path):
        self.logger = logger
        self.cache_dir = cache_dir
        self.cache_dir.mkdir(parents=True, exist_ok=True)
        self.verse_extractor = BibleVerseExtractor()
    
    def search_verses_in_egw(self, verse_key: str) -> List[Dict]:
        """Search for a specific Bible verse in EGW writings.
        
        Returns list of references with book, location, and snippet.
        """
        # Parse verse key
        parts = verse_key.split('.')
        if len(parts) != 3:
            return []
        
        book_idx, chapter, verse = int(parts[0]), int(parts[1]), int(parts[2])
        if book_idx < 0 or book_idx >= len(BIBLE_BOOKS):
            return []
        
        book_name = BIBLE_BOOKS[book_idx]
        verse_ref = f"{book_name} {chapter}:{verse}"
        
        # This would require actual API access or scraping
        # For now, return empty list as placeholder
        self.logger.info(f"Would search EGW writings for: {verse_ref}")
        return []


class CrossReferenceIndexBuilder:
    """Build cross-reference index from multiple sources."""
    
    def __init__(self, logger: Logger):
        self.logger = logger
        self.index = defaultdict(list)
        self.verse_extractor = BibleVerseExtractor()
    
    def add_youtube_transcripts(self, transcripts: List[Dict]):
        """Add YouTube transcripts to the index."""
        for transcript in transcripts:
            for verse_key in transcript['verses']:
                ref = {
                    'type': 'youtube',
                    'source': 'YouTube Sermon',
                    'title': transcript['title'],
                    'url': transcript['url'],
                    'snippet': transcript['text'][:200] + "...",
                    'timestamp': transcript['timestamp']
                }
                self.index[verse_key].append(ref)
        
        self.logger.info(f"Added {len(transcripts)} YouTube transcripts to index")
    
    def add_egw_references(self, references: List[Dict]):
        """Add EGW references to the index."""
        for ref in references:
            verse_key = ref.get('verse_key')
            if verse_key:
                self.index[verse_key].append({
                    'type': 'egw',
                    'source': 'Spirit of Prophecy',
                    **ref
                })
        
        self.logger.info(f"Added {len(references)} EGW references to index")
    
    def build_summary(self) -> Dict:
        """Build summary statistics."""
        total_verses = len(self.index)
        total_refs = sum(len(refs) for refs in self.index.values())
        
        by_type = defaultdict(int)
        for refs in self.index.values():
            for ref in refs:
                by_type[ref.get('type', 'unknown')] += 1
        
        return {
            'total_verses': total_verses,
            'total_references': total_refs,
            'by_type': dict(by_type),
            'generated_at': datetime.now().isoformat()
        }
    
    def save(self, output_file: Path):
        """Save index as JavaScript file."""
        output_file.parent.mkdir(parents=True, exist_ok=True)
        
        # Convert defaultdict to regular dict for JSON serialization
        index_dict = {k: v for k, v in self.index.items()}
        summary = self.build_summary()
        
        with open(output_file, 'w', encoding='utf-8') as f:
            f.write("// Generated by build_egw_integration.py\n")
            f.write("// EGW Cross-references: Bible verses -> YouTube sermons & Spirit of Prophecy\n")
            f.write("// Format: { 'book.chapter.verse': [{ type, source, title, url, snippet }, ...] }\n\n")
            f.write("window.EGW_CROSSREFS = " + 
                    json.dumps(index_dict, ensure_ascii=False, separators=(',', ':')) + ";\n\n")
            f.write("window.EGW_CROSSREFS_META = " +
                    json.dumps(summary, ensure_ascii=False, separators=(',', ':')) + ";\n")
        
        self.logger.info(f"Index saved to {output_file} ({summary['total_verses']} verses)")


def main():
    parser = argparse.ArgumentParser(
        description="Build EGW cross-references index from multiple sources"
    )
    
    parser.add_argument(
        '--source',
        choices=['youtube', 'egw-writings', 'pdf', 'all'],
        default='youtube',
        help='Data source to use'
    )
    
    parser.add_argument(
        '--channel-url',
        help='YouTube channel URL (for --source youtube)'
    )
    
    parser.add_argument(
        '--pdf-path',
        type=Path,
        help='Path to EGW Index PDF (for --source pdf)'
    )
    
    parser.add_argument(
        '--output-file', '-o',
        type=Path,
        default=OUTPUT_FILE,
        help='Output file for the generated index'
    )
    
    parser.add_argument(
        '--clear-cache',
        action='store_true',
        help='Clear the cache before building'
    )
    
    args = parser.parse_args()
    
    # Setup
    logger = Logger(LOG_FILE)
    logger.info(f"Starting EGW cross-references builder")
    logger.info(f"Source: {args.source}")
    
    if args.clear_cache and CACHE_DIR.exists():
        import shutil
        shutil.rmtree(CACHE_DIR)
        logger.info("Cache cleared")
    
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    
    # Build index
    builder = CrossReferenceIndexBuilder(logger)
    
    if args.source in ('youtube', 'all'):
        if not args.channel_url:
            logger.warning("No YouTube channel URL provided. Skipping YouTube source.")
        else:
            collector = YouTubeTranscriptCollector(logger, YOUTUBE_CACHE)
            transcripts = collector.collect_from_channel(args.channel_url)
            builder.add_youtube_transcripts(transcripts)
    
    if args.source in ('egw-writings', 'all'):
        collector = EGWWritingsCollector(logger, CACHE_DIR)
        logger.info("EGW Writings source: implementation pending API access")
    
    if args.source in ('pdf', 'all'):
        if args.pdf_path:
            logger.info(f"PDF source: {args.pdf_path} (implementation pending)")
        else:
            logger.warning("No PDF path provided. Skipping PDF source.")
    
    # Save
    builder.save(args.output_file)
    
    summary = builder.build_summary()
    logger.info(f"Build complete: {summary['total_verses']} verses, "
              f"{summary['total_references']} references")


if __name__ == "__main__":
    main()
