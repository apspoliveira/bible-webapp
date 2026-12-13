#!/usr/bin/env python3
"""Build EGW cross-references index from YouTube sermons and EGW writings.

This is an improved version that uses the existing channels.txt file
and implements the sermon-transcripts approach for collecting and indexing
Bible verse references from YouTube sermons and Spirit of Prophecy writings.

Usage:
    # Build from all channels in channels.txt
    python3 build_egw_youtube_index.py

    # Build from specific channel
    python3 build_egw_youtube_index.py --channel "https://www.youtube.com/@channelname"

    # Limit to N videos per channel (for testing)
    python3 build_egw_youtube_index.py --limit 10

    # Clear cache and rebuild
    python3 build_egw_youtube_index.py --clear-cache

    # Resume previous build
    python3 build_egw_youtube_index.py --resume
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
from typing import Dict, List, Set, Optional, Tuple
from datetime import datetime
import hashlib

# Optional imports
try:
    from youtube_transcript_api import YouTubeTranscriptApi
    from youtube_transcript_api._errors import (
        TranscriptsDisabled, NoTranscriptFound, VideoUnavailable
    )
    HAS_YOUTUBE_API = True
except ImportError:
    HAS_YOUTUBE_API = False

try:
    import yt_dlp
    HAS_YT_DLP = True
except ImportError:
    HAS_YT_DLP = False

HERE = Path(__file__).resolve().parent.parent
DATA_DIR = HERE / "data"
YOUTUBE_DATA_DIR = DATA_DIR / "youtube"
OUTPUT_FILE = DATA_DIR / "egw_crossrefs.js"
CACHE_DIR = DATA_DIR / ".cache" / "youtube_egw"
CHANNELS_FILE = YOUTUBE_DATA_DIR / "channels.txt"
PROGRESS_FILE = CACHE_DIR / "progress.json"
TRANSCRIPTS_DIR = YOUTUBE_DATA_DIR / "transcripts"

USER_AGENT = "Mozilla/5.0 (compatible; biblia-webapp-egw-importer)"
RATE_LIMIT_DELAY = 1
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

# Regex for matching Bible verses
VERSE_PATTERN = re.compile(
    r'\b(?:' +
    '|'.join(re.escape(b) for b in BIBLE_BOOKS) + '|' +
    '|'.join(ABBREV_MAP.keys()) +
    r')\b\.?\s*(\d+)(?::|\.)(\d+)(?:\s*(?:[-–—]|to)\s*(\d+))?',
    re.IGNORECASE
)


class Logger:
    """Simple console + file logger."""

    def __init__(self, log_file: Optional[Path] = None):
        self.log_file = log_file
        if log_file:
            log_file.parent.mkdir(parents=True, exist_ok=True)

    def log(self, msg: str, level: str = "INFO"):
        timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        formatted = f"[{timestamp}] {level}: {msg}"
        print(formatted)
        if self.log_file:
            with open(self.log_file, 'a', encoding='utf-8') as f:
                f.write(formatted + "\n")

    def info(self, msg: str):
        self.log(msg, "INFO")

    def warn(self, msg: str):
        self.log(msg, "WARN")

    def error(self, msg: str):
        self.log(msg, "ERROR")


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
        seen = set()

        for match in matches:
            book_abbrev = match.group(0).split()[0].rstrip('.:')
            try:
                chapter = int(match.group(1))
                verse = int(match.group(2))
                end_verse = int(match.group(3)) if match.group(3) else verse
            except (ValueError, TypeError):
                continue

            book_idx = self.get_book_index(book_abbrev)
            if book_idx < 0:
                continue

            # Skip unreasonable values
            if chapter > 150 or verse > 300:
                continue

            for v in range(verse, min(end_verse + 1, verse + 50)):
                verse_key = f"{book_idx}.{chapter}.{v}"
                if verse_key not in seen:
                    verses.append(verse_key)
                    seen.add(verse_key)

        return verses


class YouTubeTranscriptDownloader:
    """Download transcripts from YouTube videos."""

    def __init__(self, logger: Logger, cache_dir: Path):
        self.logger = logger
        self.cache_dir = cache_dir
        self.cache_dir.mkdir(parents=True, exist_ok=True)
        self.verse_extractor = BibleVerseExtractor()

        if not HAS_YOUTUBE_API:
            self.logger.warn("youtube_transcript_api not installed")
            self.logger.info("Install: pip install youtube-transcript-api")

    def extract_video_id(self, url: str) -> Optional[str]:
        """Extract video ID from YouTube URL."""
        patterns = [
            r'(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)',
            r'([a-zA-Z0-9_-]{11})',
        ]

        for pattern in patterns:
            match = re.search(pattern, url)
            if match:
                return match.group(1)
        return None

    def get_cached_transcript(self, video_id: str) -> Optional[str]:
        """Get cached transcript if exists."""
        cache_file = self.cache_dir / f"{video_id}.txt"
        if cache_file.exists():
            return cache_file.read_text(encoding='utf-8')
        return None

    def save_cached_transcript(self, video_id: str, text: str):
        """Save transcript to cache."""
        cache_file = self.cache_dir / f"{video_id}.txt"
        cache_file.write_text(text, encoding='utf-8')

    def download_transcript(self, video_id: str, title: str = "") -> Optional[Dict]:
        """Download transcript for a single video.
        
        Returns dict with 'text', 'verses', and metadata, or None on failure.
        """
        if not HAS_YOUTUBE_API:
            self.logger.error("youtube_transcript_api not available")
            return None

        # Check cache first
        cached = self.get_cached_transcript(video_id)
        if cached:
            self.logger.info(f"  Using cached transcript: {title or video_id}")
            verses = self.verse_extractor.extract_verses(cached)
            return {
                'video_id': video_id,
                'title': title,
                'text': cached,
                'verses': verses,
                'url': f"https://www.youtube.com/watch?v={video_id}",
                'cached': True
            }

        try:
            self.logger.info(f"  Downloading: {title or video_id}")

            # Get transcript
            try:
                transcript_list = YouTubeTranscriptApi.get_transcript(video_id)
            except TranscriptsDisabled:
                self.logger.warn(f"    Transcripts disabled: {title}")
                return None
            except NoTranscriptFound:
                self.logger.warn(f"    No transcript found: {title}")
                return None
            except VideoUnavailable:
                self.logger.warn(f"    Video unavailable: {title}")
                return None

            # Combine segments
            full_text = " ".join([seg['text'] for seg in transcript_list])

            # Extract verses
            verses = self.verse_extractor.extract_verses(full_text)

            # Save to cache
            self.save_cached_transcript(video_id, full_text)

            result = {
                'video_id': video_id,
                'title': title,
                'text': full_text,
                'verses': verses,
                'url': f"https://www.youtube.com/watch?v={video_id}",
                'cached': False
            }

            if verses:
                self.logger.info(f"    ✓ Found {len(verses)} verses")

            time.sleep(RATE_LIMIT_DELAY)
            return result

        except Exception as e:
            self.logger.error(f"    Failed: {e}")
            return None


class YouTubeChannelCollector:
    """Collect transcripts from YouTube channels."""

    def __init__(self, logger: Logger, downloader: YouTubeTranscriptDownloader):
        self.logger = logger
        self.downloader = downloader

        if not HAS_YT_DLP:
            self.logger.warn("yt-dlp not installed")
            self.logger.info("Install: pip install yt-dlp")

    def get_channel_videos(self, channel_url: str, limit: Optional[int] = None) -> List[Dict]:
        """Get all videos from a channel.
        
        Returns list of dicts with 'id', 'title', 'url'
        """
        if not HAS_YT_DLP:
            return []

        try:
            self.logger.info(f"Fetching videos from: {channel_url}")

            ydl_opts = {
                'quiet': True,
                'extract_flat': True,
                'playlistend': limit,
                'socket_timeout': REQUEST_TIMEOUT,
                'skip_unavailable_fragments': True,
            }

            with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                info = ydl.extract_info(channel_url + "/videos", download=False)

                videos = []
                if 'entries' in info:
                    for entry in info['entries']:
                        if not entry or 'id' not in entry:
                            continue

                        video_id = entry['id']
                        if len(video_id) != 11:  # YouTube video IDs are 11 chars
                            continue

                        videos.append({
                            'id': video_id,
                            'title': entry.get('title', 'Unknown'),
                            'url': f"https://www.youtube.com/watch?v={video_id}"
                        })

                        if limit and len(videos) >= limit:
                            break

                self.logger.info(f"  Found {len(videos)} videos")
                return videos

        except Exception as e:
            self.logger.error(f"  Failed to fetch channel: {e}")
            return []

    def collect_from_channel(self, channel_url: str, limit: Optional[int] = None) -> List[Dict]:
        """Collect transcripts from all videos in a channel."""
        videos = self.get_channel_videos(channel_url, limit)
        transcripts = []

        for i, video in enumerate(videos):
            transcript = self.downloader.download_transcript(video['id'], video['title'])
            if transcript:
                transcripts.append(transcript)

            # Rate limiting and progress
            if (i + 1) % 10 == 0:
                self.logger.info(f"  Progress: {i + 1}/{len(videos)} videos processed")

        return transcripts


class ChannelsFileParser:
    """Parse channels.txt file."""

    @staticmethod
    def parse(file_path: Path) -> List[Tuple[str, str]]:
        """Parse channels file.
        
        Returns list of tuples (name, url)
        """
        channels = []
        if not file_path.exists():
            return channels

        with open(file_path, 'r', encoding='utf-8') as f:
            for line in f:
                line = line.strip()

                # Skip comments and empty lines
                if not line or line.startswith('#'):
                    continue

                # Parse "Name - URL" format
                if ' - ' in line:
                    parts = line.split(' - ', 1)
                    if len(parts) == 2:
                        name = parts[0].strip()
                        url = parts[1].strip()
                        if url.startswith('http'):
                            channels.append((name, url))

        return channels


class CrossReferenceIndexBuilder:
    """Build cross-reference index."""

    def __init__(self, logger: Logger):
        self.logger = logger
        self.index = defaultdict(list)
        self.verse_extractor = BibleVerseExtractor()

    def add_transcript(self, transcript: Dict):
        """Add a YouTube transcript to the index."""
        for verse_key in transcript['verses']:
            ref = {
                'type': 'youtube',
                'source': 'YouTube Sermon',
                'title': transcript['title'],
                'url': transcript['url'],
                'snippet': transcript['text'][:200] + "..." if len(transcript['text']) > 200 else transcript['text'],
                'video_id': transcript['video_id'],
            }
            self.index[verse_key].append(ref)

    def save(self, output_file: Path):
        """Save index as JavaScript file."""
        output_file.parent.mkdir(parents=True, exist_ok=True)

        # Convert to regular dict
        index_dict = {k: v for k, v in self.index.items()}

        # Build metadata
        total_verses = len(index_dict)
        total_refs = sum(len(refs) for refs in index_dict.values())

        metadata = {
            'total_verses': total_verses,
            'total_references': total_refs,
            'by_type': {'youtube': total_refs},
            'generated_at': datetime.now().isoformat()
        }

        # Save
        with open(output_file, 'w', encoding='utf-8') as f:
            f.write("// Generated by build_egw_youtube_index.py\n")
            f.write("// YouTube Sermon Cross-references: Bible verses -> YouTube sermons\n")
            f.write("// Format: { 'book.chapter.verse': [{ type, source, title, url, snippet }, ...] }\n\n")
            f.write("window.EGW_CROSSREFS = " +
                    json.dumps(index_dict, ensure_ascii=False, separators=(',', ':')) + ";\n\n")
            f.write("window.EGW_CROSSREFS_META = " +
                    json.dumps(metadata, ensure_ascii=False, separators=(',', ':')) + ";\n")

        self.logger.info(f"Saved to {output_file}")
        self.logger.info(f"  Verses: {total_verses}")
        self.logger.info(f"  References: {total_refs}")


def main():
    parser = argparse.ArgumentParser(
        description="Build EGW cross-references index from YouTube sermons"
    )

    parser.add_argument(
        '--channel',
        help='Build from single channel URL (overrides channels.txt)'
    )

    parser.add_argument(
        '--limit',
        type=int,
        help='Limit videos per channel (for testing)'
    )

    parser.add_argument(
        '--output-file', '-o',
        type=Path,
        default=OUTPUT_FILE,
        help='Output file for index'
    )

    parser.add_argument(
        '--clear-cache',
        action='store_true',
        help='Clear transcript cache'
    )

    parser.add_argument(
        '--resume',
        action='store_true',
        help='Resume previous build'
    )

    args = parser.parse_args()

    # Setup
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    TRANSCRIPTS_DIR.mkdir(parents=True, exist_ok=True)

    logger = Logger(CACHE_DIR / "build.log")
    logger.info("Starting YouTube-to-Bible cross-references builder")

    if args.clear_cache and CACHE_DIR.exists():
        import shutil
        shutil.rmtree(CACHE_DIR)
        CACHE_DIR.mkdir(parents=True, exist_ok=True)
        logger.info("Cache cleared")

    # Check dependencies
    if not HAS_YOUTUBE_API or not HAS_YT_DLP:
        logger.error("Required dependencies missing!")
        logger.info("Install: pip install -r requirements-egw.txt")
        return 1

    # Create components
    downloader = YouTubeTranscriptDownloader(logger, CACHE_DIR / "transcripts")
    collector = YouTubeChannelCollector(logger, downloader)
    builder = CrossReferenceIndexBuilder(logger)

    # Get channels to process
    channels = []
    if args.channel:
        channels = [(args.channel, args.channel)]
        logger.info(f"Processing single channel: {args.channel}")
    else:
        channels = ChannelsFileParser.parse(CHANNELS_FILE)
        logger.info(f"Loaded {len(channels)} channels from {CHANNELS_FILE}")

    if not channels:
        logger.error(f"No channels to process")
        return 1

    # Process channels
    total_transcripts = 0
    for name, url in channels:
        logger.info(f"\nProcessing: {name}")
        logger.info(f"  URL: {url}")

        transcripts = collector.collect_from_channel(url, args.limit)
        logger.info(f"  Collected {len(transcripts)} transcripts")

        for transcript in transcripts:
            builder.add_transcript(transcript)

        total_transcripts += len(transcripts)

    # Save
    logger.info(f"\n\nTotal transcripts processed: {total_transcripts}")
    builder.save(args.output_file)

    logger.info("Build complete!")
    return 0


if __name__ == "__main__":
    sys.exit(main())
