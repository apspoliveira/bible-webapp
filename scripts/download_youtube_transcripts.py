#!/usr/bin/env python3
"""Download and store YouTube sermon transcripts locally.

This script downloads transcripts from YouTube channels and stores them
in the local filesystem (data/youtube/transcripts/), similar to the
sermon-transcripts project: https://gospelsounders.github.io/sermon-transcripts/

The transcripts can then be:
1. Served directly from the web app for searching
2. Pushed to GitHub for version control
3. Indexed for cross-references with Bible verses

Usage:
    # Build from all channels in channels.txt
    python3 download_youtube_transcripts.py

    # Build from specific channel
    python3 download_youtube_transcripts.py --channel "https://www.youtube.com/@channelname"

    # Limit to N videos per channel (for testing)
    python3 download_youtube_transcripts.py --limit 10

    # Only download new videos since last run
    python3 download_youtube_transcripts.py --new-only

    # Clear cache and rebuild
    python3 download_youtube_transcripts.py --clear-cache

    # Generate index JSON for web app
    python3 download_youtube_transcripts.py --build-index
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
from typing import Dict, List, Optional, Tuple
from datetime import datetime
import hashlib
import verse_filter

# Optional imports
try:
    from youtube_transcript_api import YouTubeTranscriptApi
    from youtube_transcript_api._errors import (
        IpBlocked, RequestBlocked, TranscriptsDisabled, NoTranscriptFound, VideoUnavailable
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
TRANSCRIPTS_DIR = YOUTUBE_DATA_DIR / "transcripts"
CHANNELS_FILE = YOUTUBE_DATA_DIR / "channels.txt"
PROGRESS_FILE = YOUTUBE_DATA_DIR / "progress.json"
MANIFEST_FILE = YOUTUBE_DATA_DIR / "manifest.json"
INDEX_FILE = YOUTUBE_DATA_DIR / "index.json"

USER_AGENT = "Mozilla/5.0 (compatible; sermon-transcripts-collector)"
RATE_LIMIT_DELAY = 1
REQUEST_TIMEOUT = 30


class Logger:
    """Console and file logger."""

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
            for line_number, line in enumerate(f, 1):
                line = line.strip()

                # Skip comments and empty lines
                if not line or line.startswith('#'):
                    continue

                # Parse "Name - URL" format
                if ' - ' not in line:
                    raise ValueError(f"Invalid channel on line {line_number}: {line}")
                name, url = (part.strip() for part in line.rsplit(' - ', 1))
                if not name or not url.startswith(('http://', 'https://')):
                    raise ValueError(f"Invalid channel on line {line_number}: {line}")
                channels.append((name, url))

        return channels


class YouTubeVideoFetcher:
    """Fetch video information from YouTube channels."""

    def __init__(self, logger: Logger):
        self.logger = logger

        if not HAS_YT_DLP:
            self.logger.warn("yt-dlp not installed")
            self.logger.info("Install: pip install yt-dlp")

    def get_channel_videos(self, channel_url: str, limit: Optional[int] = None) -> List[Dict]:
        """Get all videos from a channel.
        
        Returns list of dicts with 'id', 'title', 'url', 'upload_date'
        """
        if not HAS_YT_DLP:
            return []

        try:
            self.logger.info(f"  Fetching videos from: {channel_url}")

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
                            'url': f"https://www.youtube.com/watch?v={video_id}",
                            'upload_date': entry.get('upload_date', ''),
                            'duration': entry.get('duration', 0),
                        })

                        if limit and len(videos) >= limit:
                            break

                self.logger.info(f"    Found {len(videos)} videos")
                return videos

        except Exception as e:
            self.logger.error(f"    Failed to fetch channel: {e}")
            return []


class TranscriptDownloader:
    """Download transcripts from YouTube videos."""

    def __init__(self, logger: Logger, storage_dir: Path):
        self.logger = logger
        self.storage_dir = storage_dir
        self.storage_dir.mkdir(parents=True, exist_ok=True)
        self.existing_video_ids = {
            match.group(1)
            for path in self.storage_dir.rglob("*.txt")
            if (match := re.search(r'_([A-Za-z0-9_-]{11})$', path.stem))
        }

        if not HAS_YOUTUBE_API:
            self.logger.warn("youtube_transcript_api not installed")
            self.logger.info("Install: pip install youtube-transcript-api")

    def sanitize_filename(self, text: str) -> str:
        """Sanitize text for use as filename."""
        # Remove invalid characters
        text = re.sub(r'[^\w\s-]', '', text)
        # Replace spaces with hyphens
        text = re.sub(r'[-\s]+', '-', text)
        return text.strip('-').lower()

    def get_transcript_path(self, video_id: str, title: str) -> Path:
        """Get local path for transcript file."""
        safe_title = self.sanitize_filename(title)
        safe_title = safe_title.encode('utf-8')[:200].decode('utf-8', errors='ignore')
        filename = f"{safe_title}_{video_id}.txt"
        return self.storage_dir / filename

    def transcript_exists(self, video_id: str, title: str) -> bool:
        """Check for a transcript in the output directory or its channel folders."""
        return (
            video_id in self.existing_video_ids
            or self.get_transcript_path(video_id, title).exists()
        )

    def download_transcript(self, video_id: str, title: str = "") -> Optional[Dict]:
        """Download transcript for a single video.
        
        Returns dict with metadata and transcript text, or None on failure.
        """
        if not HAS_YOUTUBE_API:
            self.logger.error("youtube_transcript_api not available")
            return None

        # Check if already exists
        transcript_path = self.get_transcript_path(video_id, title)
        if transcript_path.exists():
            self.logger.info(f"    ✓ Using existing: {transcript_path.name}")
            with open(transcript_path, 'r', encoding='utf-8') as f:
                content = f.read()
            return {
                'video_id': video_id,
                'title': title,
                'path': str(transcript_path.relative_to(HERE)),
                'size': transcript_path.stat().st_size,
                'cached': True,
                'timestamp': datetime.fromtimestamp(
                    transcript_path.stat().st_mtime
                ).isoformat(),
                'text': content
            }

        try:
            self.logger.info(f"    Downloading: {title or video_id}")

            # Get transcript
            try:
                api = YouTubeTranscriptApi()
                transcripts = api.list(video_id)
                try:
                    selected = transcripts.find_transcript(['en', 'pt', 'pt-BR', 'es'])
                except NoTranscriptFound:
                    selected = next(iter(transcripts), None)
                    if selected is None:
                        self.logger.warn("      ⊘ No transcript found")
                        return None
                    self.logger.info(f"      Using available language: {selected.language_code}")
                transcript = selected.fetch()
                # Convert FetchedTranscript to list of dicts
                transcript_list = transcript.to_raw_data() if hasattr(transcript, 'to_raw_data') else list(transcript)
            except TranscriptsDisabled:
                self.logger.warn(f"      ⊘ Transcripts disabled")
                return None
            except NoTranscriptFound:
                self.logger.warn(f"      ⊘ No transcript found")
                return None
            except VideoUnavailable:
                self.logger.warn(f"      ⊘ Video unavailable")
                return None
            finally:
                time.sleep(RATE_LIMIT_DELAY)

            # Combine segments with timestamps
            full_transcript = ""
            for segment in transcript_list:
                start = segment['start']
                minutes = int(start // 60)
                seconds = int(start % 60)
                timestamp = f"[{minutes:02d}:{seconds:02d}]"
                full_transcript += f"{timestamp} {segment['text']}\n"

            if verse_filter.count(full_transcript) < 1:
                self.logger.info("    - sem versículos, não guardado")
                return None

            # Save to file
            transcript_path.parent.mkdir(parents=True, exist_ok=True)
            transcript_path.write_text(full_transcript, encoding='utf-8')
            self.existing_video_ids.add(video_id)

            self.logger.info(f"    ✓ Saved: {transcript_path.name}")

            return {
                'video_id': video_id,
                'title': title,
                'path': str(transcript_path.relative_to(HERE)),
                'size': transcript_path.stat().st_size,
                'cached': False,
                'timestamp': datetime.now().isoformat(),
                'text': full_transcript
            }

        except Exception as e:
            self.logger.error(f"      Failed: {e}")
            raise


class ProgressTracker:
    """Track download progress across runs."""

    def __init__(self, progress_file: Path):
        self.progress_file = progress_file
        self.progress_file.parent.mkdir(parents=True, exist_ok=True)
        self.data = self._load()

    def _load(self) -> Dict:
        """Load progress from file."""
        if self.progress_file.exists():
            try:
                with open(self.progress_file, 'r', encoding='utf-8') as f:
                    return json.load(f)
            except:
                pass
        return {}

    def save(self):
        """Save progress to file."""
        with open(self.progress_file, 'w', encoding='utf-8') as f:
            json.dump(self.data, f, indent=2, ensure_ascii=False)

    def mark_channel_complete(self, channel_url: str, video_count: int,
                              limit: Optional[int] = None):
        """Record how many videos were inspected for a channel."""
        self.data[channel_url] = {
            'completed_at': datetime.now().isoformat(),
            'video_count': video_count,
            'limit': limit,
        }
        self.save()

    def get_channel_info(self, channel_url: str) -> Optional[Dict]:
        """Get info about previously processed channel."""
        return self.data.get(channel_url)


class TranscriptIndexBuilder:
    """Build searchable index of transcripts."""

    def __init__(self, logger: Logger):
        self.logger = logger
        self.index = {
            'channels': [],
            'videos': [],
            'statistics': {
                'total_videos': 0,
                'total_transcripts': 0,
                'total_size_bytes': 0,
            }
        }

    def add_channel(self, name: str, url: str, video_count: int):
        """Add channel info to index."""
        self.index['channels'].append({
            'name': name,
            'url': url,
            'video_count': video_count,
            'directory': self._sanitize_channel_name(name)
        })

    def add_video(self, channel_name: str, video_id: str, title: str,
                  transcript_path: str, size: int, timestamp: str):
        """Add video info to index."""
        self.index['videos'].append({
            'channel': channel_name,
            'video_id': video_id,
            'title': title,
            'url': f"https://www.youtube.com/watch?v={video_id}",
            'transcript_path': transcript_path,
            'size_bytes': size,
            'downloaded_at': timestamp,
        })
        self.index['statistics']['total_videos'] += 1
        self.index['statistics']['total_size_bytes'] += size

    def _sanitize_channel_name(self, name: str) -> str:
        """Sanitize channel name for directory."""
        return re.sub(r'[^\w-]', '', name.lower().replace(' ', '-'))

    def set_total_transcripts(self, count: int):
        """Set total transcript count."""
        self.index['statistics']['total_transcripts'] = count

    def save(self, output_file: Path):
        """Save index to JSON file."""
        output_file.parent.mkdir(parents=True, exist_ok=True)
        self.index['generated_at'] = datetime.now().isoformat()

        with open(output_file, 'w', encoding='utf-8') as f:
            json.dump(self.index, f, indent=2, ensure_ascii=False)

        self.logger.info(f"Index saved to {output_file}")


class TranscriptOrganizer:
    """Organize transcripts into directory structure."""

    def __init__(self, logger: Logger, base_dir: Path):
        self.logger = logger
        self.base_dir = base_dir
        self.base_dir.mkdir(parents=True, exist_ok=True)

    def sanitize_name(self, name: str) -> str:
        """Sanitize name for directory."""
        return re.sub(r'[^\w-]', '', name.lower().replace(' ', '-'))

    def get_channel_dir(self, channel_name: str) -> Path:
        """Get directory for channel transcripts."""
        channel_dir = self.base_dir / self.sanitize_name(channel_name)
        channel_dir.mkdir(parents=True, exist_ok=True)
        return channel_dir

    def move_transcript(self, transcript_path: Path, channel_name: str) -> Path:
        """Move transcript to organized directory."""
        channel_dir = self.get_channel_dir(channel_name)
        new_path = channel_dir / transcript_path.name
        transcript_path.rename(new_path)
        return new_path


def download_with_retry(downloader, video, logger, wait_minutes):
    while True:
        try:
            return downloader.download_transcript(video['id'], video['title'])
        except (IpBlocked, RequestBlocked):
            if wait_minutes is None:
                raise
            logger.warn(f"YouTube blocked requests; retrying this video in {wait_minutes:g} minutes")
            time.sleep(wait_minutes * 60)


def main():
    global RATE_LIMIT_DELAY
    parser = argparse.ArgumentParser(
        description="Download and store YouTube sermon transcripts"
    )

    parser.add_argument(
        '--channel',
        help='Download from single channel URL'
    )

    parser.add_argument(
        '--limit',
        type=int,
        help='Limit videos per channel (for testing)'
    )

    parser.add_argument(
        '--pause',
        type=float,
        default=RATE_LIMIT_DELAY,
        help='Seconds to wait after each transcript request'
    )

    parser.add_argument(
        '--wait-on-limit',
        type=float,
        metavar='MINUTES',
        help='Wait before retrying when YouTube blocks requests'
    )

    parser.add_argument(
        '--new-only',
        action='store_true',
        help='Only download new videos since last run'
    )

    parser.add_argument(
        '--build-index',
        action='store_true',
        help='Build searchable index after download'
    )

    parser.add_argument(
        '--clear-cache',
        action='store_true',
        help='Clear transcript cache'
    )

    parser.add_argument(
        '--output-dir', '-o',
        type=Path,
        default=TRANSCRIPTS_DIR,
        help='Output directory for transcripts'
    )

    args = parser.parse_args()
    if args.pause < 0:
        parser.error('--pause must not be negative')
    if args.wait_on_limit is not None and args.wait_on_limit <= 0:
        parser.error('--wait-on-limit must be greater than zero')
    RATE_LIMIT_DELAY = args.pause

    # Setup
    args.output_dir.mkdir(parents=True, exist_ok=True)
    YOUTUBE_DATA_DIR.mkdir(parents=True, exist_ok=True)

    logger = Logger(YOUTUBE_DATA_DIR / "download.log")
    logger.info("=" * 60)
    logger.info("YouTube Sermon Transcripts Downloader")
    logger.info("=" * 60)
    if args.limit is not None:
        logger.warn(
            f"Limited run: at most {args.limit} videos per channel. "
            "Run again without --limit to process all videos."
        )

    # Check dependencies
    if not HAS_YOUTUBE_API or not HAS_YT_DLP:
        logger.error("Required dependencies missing!")
        logger.info("Install: pip install -r requirements-egw.txt")
        return 1

    # Clear cache if requested
    if args.clear_cache:
        import shutil
        if args.output_dir.exists():
            shutil.rmtree(args.output_dir)
        args.output_dir.mkdir(parents=True, exist_ok=True)
        logger.info("Cache cleared")

    # Create components
    video_fetcher = YouTubeVideoFetcher(logger)
    downloader = TranscriptDownloader(logger, args.output_dir)
    organizer = TranscriptOrganizer(logger, args.output_dir)
    progress = ProgressTracker(PROGRESS_FILE)
    index_builder = TranscriptIndexBuilder(logger)

    # Get channels to process
    channels = []
    if args.channel:
        channels = [(args.channel, args.channel)]
        logger.info(f"Processing single channel: {args.channel}")
    else:
        channels = ChannelsFileParser.parse(CHANNELS_FILE)
        logger.info(f"Loaded {len(channels)} channels from {CHANNELS_FILE}")

    if not channels:
        logger.error("No channels to process")
        return 1

    # Process channels
    total_downloaded = 0
    total_skipped = 0

    for name, url in channels:
        logger.info(f"\n{'='*60}")
        logger.info(f"Channel: {name}")
        logger.info(f"URL: {url}")
        logger.info('=' * 60)

        # Get videos
        videos = video_fetcher.get_channel_videos(url, args.limit)
        if not videos:
            logger.warn("No videos found")
            continue

        channel_downloaded = 0
        channel_skipped = 0

        # Download transcripts
        for i, video in enumerate(videos):
            # Check if already downloaded
            if downloader.transcript_exists(video['id'], video['title']):
                channel_skipped += 1
                continue

            # Download
            transcript = download_with_retry(downloader, video, logger, args.wait_on_limit)
            if transcript:
                # Organize into channel directory
                new_path = organizer.move_transcript(
                    Path(downloader.get_transcript_path(video['id'], video['title'])),
                    name
                )
                channel_downloaded += 1
                total_downloaded += 1

                # Add to index
                index_builder.add_video(
                    name, video['id'], video['title'],
                    str(new_path.relative_to(HERE)),
                    transcript['size'],
                    transcript['timestamp']
                )
            else:
                channel_skipped += 1
                total_skipped += 1

            # Progress
            if (i + 1) % 10 == 0:
                logger.info(f"  Progress: {i + 1}/{len(videos)} videos")

        # Mark channel as processed
        progress.mark_channel_complete(url, len(videos), limit=args.limit)

        logger.info(f"  Downloaded: {channel_downloaded}")
        logger.info(f"  Skipped: {channel_skipped}")
        logger.info(f"  Channel: {name}")

    # Build index if requested
    if args.build_index:
        logger.info(f"\n{'='*60}")
        logger.info("Building search index...")
        logger.info('=' * 60)

        # Count total transcripts
        transcript_files = list(args.output_dir.rglob("*.txt"))
        index_builder.set_total_transcripts(len(transcript_files))
        index_builder.save(INDEX_FILE)

    # Summary
    logger.info(f"\n{'='*60}")
    logger.info("Download Complete!")
    logger.info('=' * 60)
    logger.info(f"Total downloaded: {total_downloaded}")
    logger.info(f"Total skipped: {total_skipped}")
    logger.info(f"Output directory: {args.output_dir}")
    logger.info(f"Log file: {YOUTUBE_DATA_DIR / 'download.log'}")

    if args.build_index:
        logger.info(f"Index file: {INDEX_FILE}")

    logger.info("\nNext steps:")
    logger.info("1. Run: python3 build_egw_youtube_index.py")
    logger.info("   to build cross-references index")
    logger.info("2. Commit transcripts to git:")
    logger.info(f"   git add data/youtube/transcripts/")
    logger.info("   git commit -m 'Add sermon transcripts'")

    return 0


if __name__ == "__main__":
    sys.exit(main())
