#!/usr/bin/env python3
"""Fill missing YouTube channel listings without downloading transcripts."""

import json
import re
from pathlib import Path
import sys
import time

from download_youtube_transcripts import ChannelsFileParser
from import_youtube_channel import RATE_LIMIT, list_videos, slugify, write_json


ROOT = Path(__file__).resolve().parent.parent
CHANNELS_FILE = ROOT / "data" / "youtube" / "channels.txt"
LISTINGS_DIR = ROOT / "data" / "youtube" / "listings"
PAUSE_SECONDS = 4
NO_TAB = re.compile(r"does not have a \w+ tab|This channel has no", re.I)


def list_channel(url):
    """(channel, videos) of the "videos" and "streams" tabs: many churches only
    have their services as recorded live streams. A channel may lack either tab."""
    channel, videos, seen = None, [], set()
    for tab in ("videos", "streams"):
        try:
            name, found = list_videos(f"{url.rstrip('/')}/{tab}")
        except Exception as error:
            if NO_TAB.search(str(error)):
                continue
            raise
        channel = channel or name
        videos += [video for video in found if video["videoId"] not in seen]
        seen.update(video["videoId"] for video in found)
    return channel, videos


def main():
    channels = ChannelsFileParser.parse(CHANNELS_FILE)
    if not channels:
        raise ValueError(f"No channels found in {CHANNELS_FILE}")
    filenames = [slugify(url) + ".json" for _, url in channels]
    if len(set(filenames)) != len(filenames):
        raise ValueError("Channel URLs produce duplicate listing filenames")

    failed = 0
    for index, ((name, url), filename) in enumerate(zip(channels, filenames), 1):
        path = LISTINGS_DIR / filename
        if path.exists():
            try:
                listing = json.loads(path.read_text(encoding="utf-8"))
                if isinstance(listing, dict) and isinstance(listing.get("channel"), str) and isinstance(listing.get("videos"), list):
                    print(f"[{index}/{len(channels)}] Already listed: {name}", flush=True)
                    continue
            except (OSError, ValueError) as error:
                print(f"[{index}/{len(channels)}] Invalid listing {path}: {error}", file=sys.stderr, flush=True)
                failed += 1
                continue
            print(f"[{index}/{len(channels)}] Invalid listing: {path}", file=sys.stderr, flush=True)
            failed += 1
            continue

        print(f"[{index}/{len(channels)}] Listing: {name}", flush=True)
        try:
            channel, videos = list_channel(url)
            write_json(path, {"channel": channel or name, "videos": videos})
            print(f"  Saved {len(videos)} videos to {path}", flush=True)
        except Exception as error:
            print(f"  Failed {url}: {error}", file=sys.stderr, flush=True)
            failed += 1
            if RATE_LIMIT.search(str(error)):
                print("YouTube rate limit reached; stop and retry later.", file=sys.stderr, flush=True)
                return 1
        finally:
            time.sleep(PAUSE_SECONDS)

    print(f"Finished: {len(channels) - failed}/{len(channels)} listings; {failed} failed.", flush=True)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
