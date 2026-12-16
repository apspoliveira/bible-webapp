#!/usr/bin/env python3
"""Add the transcripts already downloaded to data/youtube/transcripts/ to the
study library (study-library.html?collection=youtube), without contacting YouTube.

It also imports the transcripts of the other platforms saved by
download_media_transcripts.py (data/media/<platform>/catalog.json and its
transcripts/ folder: AudioVerse, Internet Archive…). They go into the same
catalogue with `platform`, `url` (the page on that platform) and `media` (the
playable file), with ids media-<platform>-…, and their channel reads
"<Platform> · <organisation>" so the origin is clear in the interface.

download_youtube_transcripts.py saves each video as
data/youtube/transcripts/<channel>/<title>_<videoId>.txt with "[mm:ss] text"
lines. This script turns each one into a library item exactly as
import_youtube_channel.py does (paragraphs of about 30 s, Bible references
indexed, every paragraph linked to its moment in the video) and lists it in
data/study-books/youtube.json. The channel name, title and duration come from
the channel listings (data/youtube/listings/*.json); the language is guessed
from the text. Videos already in the catalogue are skipped, so it can be run
again after every download.

    python3 scripts/import_youtube_transcripts.py [--dry-run]
"""

import argparse
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).resolve().parent))

import import_youtube_channel as yt  # noqa: E402  (same catalogue, ids and paragraphs)
from study_book_paths import book_path  # noqa: E402

TRANSCRIPTS_DIR = yt.CACHE_DIR / "transcripts"
LISTINGS_DIR = yt.CACHE_DIR / "listings"
CHANNELS_FILE = yt.CACHE_DIR / "channels.txt"
MEDIA_DIR = yt.ROOT / "data" / "media"
# platforms with programmes of every kind (concerts, cookery, children…): only the
# transcripts that cite at least this many verses (Bible teaching) enter the library
MIN_VERSES = {"3abn": 5, "amara": 5}
REJECTED_PATH = MEDIA_DIR / "rejected.json"  # what was left out, so it is not rebuilt each time
PLATFORM_NAMES = {"audioverse": "AudioVerse", "internet-archive": "Internet Archive", "podcasts": "Podcasts",
                  "3abn": "3ABN", "amara": "Amara", "instagram": "Instagram", "whatsapp": "WhatsApp", "facebook": "Facebook"}
CUE = re.compile(r"^\[(?:(\d+):)?(\d+):(\d+)\]\s*(.*)$")
FILE_NAME = re.compile(r"^(?P<slug>.*)_(?P<video>[A-Za-z0-9_-]{11})$")

WORDS = {
    "eng": set("the and of to is that it you in for this with was we are be not have he his they".split()),
    "por": set("de que e o a não é um uma para com os em do da se no na mas por como você nós".split()),
    "spa": set("de que y el la no es un una para con los en del se por como pero usted nosotros".split()),
}


def guess_language(text):
    words = re.findall(r"[a-záéíóúâêôãõçñ]+", text.lower())[:3000]
    scores = {lang: sum(1 for w in words if w in vocab) for lang, vocab in WORDS.items()}
    # "de/que/la/no" are shared by pt and es: tell them apart by their own words
    if scores["spa"] and scores["por"]:
        pt = sum(1 for w in words if w in ("não", "você", "é", "uma", "nós", "também", "então"))
        es = sum(1 for w in words if w in ("y", "el", "usted", "pero", "también", "entonces", "es"))
        if pt >= es:
            scores["spa"] = 0
        else:
            scores["por"] = 0
    return max(scores, key=scores.get) if any(scores.values()) else "eng"


def read_cues(path):
    pieces = []
    for line in path.read_text(encoding="utf-8").splitlines():
        match = CUE.match(line.strip())
        if not match or not match.group(4).strip():
            continue
        hours, minutes, seconds = int(match.group(1) or 0), int(match.group(2)), int(match.group(3))
        text = re.sub(r"\s+", " ", match.group(4)).strip()
        if not re.fullmatch(r"\[[^\]]*\]", text):
            pieces.append((hours * 3600 + minutes * 60 + seconds, text))
    return yt.group_paragraphs(pieces)


def channel_urls():
    urls = {}
    if CHANNELS_FILE.exists():
        for url in yt.read_channel_list(CHANNELS_FILE):
            urls[yt.slugify(url)] = url
    return urls


def listing_index(only=None):
    """videoId -> {channel, title, duration, source}; `only`: just the listings with these videos."""
    urls = channel_urls()
    index = {}
    for path in sorted(LISTINGS_DIR.glob("*.json")):
        try:
            text = path.read_text(encoding="utf-8")
            if only and not any(video_id in text for video_id in only):
                continue  # reading every listing takes seconds
            listing = json.loads(text)
        except (OSError, json.JSONDecodeError):
            continue
        for video in listing.get("videos") or []:
            if isinstance(video, dict) and yt.VIDEO_ID.fullmatch(str(video.get("videoId"))):
                index.setdefault(video["videoId"], {
                    "channel": listing.get("channel") or path.stem, "title": video.get("title") or "",
                    "duration": video.get("duration") or 0, "source": urls.get(path.stem, ""),
                })
    return index


def build_book(node, item_id, title, source, output_path):
    with tempfile.TemporaryDirectory(prefix="transcript-") as temporary_dir:
        source_path = Path(temporary_dir) / "transcript.json"
        source_path.write_text(json.dumps(source, ensure_ascii=False), encoding="utf-8")
        subprocess.run([node, str(yt.HERE / "build_study_book.js"), "--transcript", item_id, str(source_path),
                        title, str(output_path)], cwd=yt.HERE, check=True, stdout=subprocess.DEVNULL)


def media_item_id(platform, source, media_id, taken):
    base = f"media-{platform}-{yt.slugify(source)[:40].strip('-') or 'outros'}-{yt.slugify(str(media_id))[:60] or 'item'}"
    item_id, number = base, 2
    while item_id in taken:
        item_id, number = f"{base}-{number}", number + 1
    return item_id


def import_media(node, catalog, taken, dry_run, only=None, limit=0):
    """data/media/<platform>/catalog.json -> library items; returns (added, skipped)."""
    imported = {(video.get("platform"), str(video.get("mediaId"))) for video in catalog if video.get("platform")}
    added = skipped = 0
    try:
        added, skipped = _import_media(node, catalog, taken, dry_run, imported, only, limit)
    finally:  # the catalogue is written in batches: keep what was built even if stopped
        if not dry_run:
            yt.write_json(yt.CATALOG_PATH, {"version": 1, "videos": catalog})
    return added, skipped


def _import_media(node, catalog, taken, dry_run, imported, only=None, limit=0):
    added = skipped = 0
    rejected = set(json.loads(REJECTED_PATH.read_text(encoding="utf-8"))) if REJECTED_PATH.exists() else set()
    try:
        return _import_platforms(node, catalog, taken, dry_run, imported, rejected, only, limit)
    finally:
        if not dry_run and rejected:
            yt.write_json(REJECTED_PATH, sorted(rejected))


def _import_platforms(node, catalog, taken, dry_run, imported, rejected, only=None, limit=0):
    added = skipped = 0
    for catalog_path in sorted(MEDIA_DIR.glob("*/catalog.json")):
        platform = catalog_path.parent.name
        if only and platform != only:
            continue
        try:
            platform_catalog = json.loads(catalog_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as error:
            print(f"ignorado ({error}): {catalog_path}")
            continue
        platform_name = platform_catalog.get("name") or PLATFORM_NAMES.get(platform, platform)
        for media_id, meta in sorted((platform_catalog.get("items") or {}).items()):
            if (platform, str(media_id)) in imported or not isinstance(meta, dict) or \
                    f"{platform}/{media_id}" in rejected:
                continue
            if limit and added + skipped >= limit:
                return added, skipped
            path = catalog_path.parent / str(meta.get("transcript") or "")
            paragraphs = read_cues(path) if path.is_file() else []
            if not paragraphs:
                print(f"ignorado (transcrição vazia ou em falta): {platform}/{media_id}")
                skipped += 1
                continue
            source_name = meta.get("source") or platform_name
            channel = f"{platform_name} · {source_name}"
            title = meta.get("title") or str(media_id)
            language = (meta.get("language") if meta.get("language") in ("eng", "por", "spa")
                        else guess_language(" ".join(p["text"] for p in paragraphs[:60])))
            item_id = media_item_id(platform, source_name, media_id, taken)
            entry = {
                "id": item_id, "title": title, "channel": channel, "language": language,
                "platform": platform, "platformName": platform_name, "source": source_name, "mediaId": str(media_id),
                "speakers": meta.get("speakers") or [], "date": meta.get("date") or "",
                "duration": meta.get("duration") or paragraphs[-1]["start"], "url": meta.get("url") or "",
                "media": meta.get("media") or "", "mediaType": meta.get("mediaType") or "audio",
                "license": meta.get("license") or "", "transcript": "transcrição " + platform_name,
            }
            if meta.get("approximateTiming"):
                entry["approximateTiming"] = True
            output_path = book_path(item_id, entry, base=yt.OUTPUT_DIR)
            print(f"{'[simulação] ' if dry_run else ''}{channel} · {language} · {title}")
            if dry_run:
                continue
            # a file left by an interrupted run (built, not yet in the catalogue) is rebuilt
            output_path.unlink(missing_ok=True)
            output_path.parent.mkdir(parents=True, exist_ok=True)
            build_book(node, item_id, title, {
                "language": language, "paragraphs": paragraphs, "sectionSeconds": yt.SECTION_SECONDS,
                "media": {"platform": platform, "url": entry["url"], "media": entry["media"],
                          "approximate": bool(meta.get("approximateTiming"))},
            }, output_path)
            if platform in MIN_VERSES:
                verses = len(json.loads(output_path.read_text(encoding="utf-8")).get("references") or {})
                if verses < MIN_VERSES[platform]:
                    output_path.unlink()
                    rejected.add(f"{platform}/{media_id}")
                    skipped += 1
                    if len(rejected) % 50 == 0:
                        yt.write_json(REJECTED_PATH, sorted(rejected))
                    continue
            catalog.append(entry)
            taken.add(item_id)
            imported.add((platform, str(media_id)))
            added += 1
            if added % 200 == 0:
                yt.write_json(yt.CATALOG_PATH, {"version": 1, "videos": catalog})
                print(f"… {added} transcrições importadas", flush=True)
    return added, skipped


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--dry-run", action="store_true", help="só mostrar o que seria importado")
    parser.add_argument("--video", help="só estes vídeos (ids separados por vírgulas), sem as outras plataformas (transcricoes.html)")
    parser.add_argument("--platform", choices=sorted(PLATFORM_NAMES), help="só esta plataforma, sem os vídeos do YouTube")
    parser.add_argument("--limit", type=int, default=0, help="parar depois de N transcrições das outras plataformas")
    parser.add_argument("--wait", type=float, default=0, metavar="SEGUNDOS", help="esperar por outra importação a correr")
    args = parser.parse_args()
    wanted = set(args.video.split(",")) if args.video else None
    node = shutil.which("node")
    if not node:
        raise SystemExit("Node.js não está disponível no PATH.")
    if not TRANSCRIPTS_DIR.is_dir() and not MEDIA_DIR.is_dir():
        raise SystemExit(f"Não há transcrições em {TRANSCRIPTS_DIR} nem em {MEDIA_DIR}.")

    lock = yt.single_instance(wait=max(args.wait, 120 if args.video else 0))  # noqa: F841  (one catalogue writer at a time)
    catalog = yt.read_catalog()
    imported_videos = {video["videoId"] for video in catalog if video.get("videoId")}
    taken = {video["id"] for video in catalog}
    listings = {} if args.platform else listing_index(wanted)
    # a video missing from the listings takes the channel name of the other
    # videos in its folder
    folder_channel = {}
    for path in TRANSCRIPTS_DIR.glob("*/*.txt"):
        match = FILE_NAME.match(path.stem)
        meta = listings.get(match.group("video")) if match else None
        if meta:
            folder_channel.setdefault(path.parent.name, meta["channel"])
    added = skipped = 0
    for path in [] if args.platform else sorted(TRANSCRIPTS_DIR.glob("*/*.txt")):
        match = FILE_NAME.match(path.stem)
        if not match:
            print(f"ignorado (nome sem id do vídeo): {path.name}")
            skipped += 1
            continue
        video_id = match.group("video")
        if video_id in imported_videos or (wanted and video_id not in wanted):
            continue
        paragraphs = read_cues(path)
        if not paragraphs:
            print(f"ignorado (transcrição vazia): {path.name}")
            skipped += 1
            continue
        meta = listings.get(video_id) or {}
        channel = meta.get("channel") or folder_channel.get(path.parent.name) or path.parent.name
        title = meta.get("title") or match.group("slug").replace("-", " ").strip().capitalize()
        language = guess_language(" ".join(p["text"] for p in paragraphs[:60]))
        item_id = yt.video_item_id(yt.slugify(channel) or "canal", video_id, taken)
        output_path = book_path(item_id, {"channel": channel}, base=yt.OUTPUT_DIR)
        print(f"{'[simulação] ' if args.dry_run else ''}{channel} · {language} · {title}")
        if args.dry_run:
            continue
        # a file left by an interrupted run (built, not yet in the catalogue) is rebuilt
        output_path.unlink(missing_ok=True)
        output_path.parent.mkdir(parents=True, exist_ok=True)
        source = {"language": language, "videoId": video_id, "paragraphs": paragraphs,
                  "sectionSeconds": yt.SECTION_SECONDS}
        build_book(node, item_id, title, source, output_path)
        catalog.append({
            "id": item_id, "title": title, "channel": channel, "language": language, "videoId": video_id,
            "date": "", "duration": meta.get("duration") or paragraphs[-1]["start"],
            "source": meta.get("source", ""), "transcript": "legendas",
        })
        taken.add(item_id)
        imported_videos.add(video_id)
        yt.write_json(yt.CATALOG_PATH, {"version": 1, "videos": catalog})
        added += 1
    media_added, media_skipped = (0, 0) if args.video else import_media(node, catalog, taken, args.dry_run, args.platform, args.limit)
    print(f"{added} vídeos do YouTube e {media_added} transcrições de outras plataformas acrescentados à biblioteca, "
          f"{skipped + media_skipped} ignorados, {len(catalog)} no catálogo.")


if __name__ == "__main__":
    main()
