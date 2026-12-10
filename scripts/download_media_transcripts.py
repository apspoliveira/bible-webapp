#!/usr/bin/env python3
"""Download sermon transcripts from Adventist media platforms other than YouTube.

Everything is saved under data/media/<platform>/ so the origin of each text is
always visible:

    data/media/
    ├── audioverse/                 https://www.audioverse.org (public GraphQL API)
    │   ├── catalog.json            one entry per recording: title, speakers,
    │   │                           organisation, date, licence, page and audio URLs
    │   ├── progress.json           where each language stopped (resumable)
    │   └── transcripts/<organisation>/<title>_<id>.txt
    ├── internet-archive/           https://archive.org (items that carry subtitles)
    │   ├── catalog.json
    │   ├── progress.json
    │   └── transcripts/<creator>/<title>_<identifier>.txt
    └── podcasts/                   Adventist podcasts whose RSS feed links a transcript
        ├── feeds.txt               the feeds to read (--discover fills it; edit freely)
        ├── catalog.json            (<podcast:transcript>, Podcasting 2.0: Spotify for
        └── transcripts/<podcast>/<title>_<id>.txt   Creators, Buzzsprout, Spreaker, Castos…)

Each transcript has one "[hh:mm:ss] text" line per cue, like the YouTube
transcripts in data/youtube/transcripts/, so the same importer
(scripts/import_youtube_transcripts.py) puts them in the study library.

YouTube itself stays in data/youtube/ (download_youtube_transcripts.py).
Novo Tempo and 3ABN publish their programmes on YouTube; their channels are in
data/youtube/channels.txt.

    python3 scripts/download_media_transcripts.py                       # AudioVerse and podcasts
    python3 scripts/download_media_transcripts.py --platform audioverse --language ENGLISH --limit 50
    python3 scripts/download_media_transcripts.py --platform internet-archive
    python3 scripts/download_media_transcripts.py --platform podcasts --discover   # find feeds, then download
"""

import argparse
import concurrent.futures
import email.utils
import hashlib
import json
from pathlib import Path
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parent.parent
MEDIA_DIR = ROOT / "data" / "media"
USER_AGENT = "bible-webapp-media-transcripts/1.0 (personal Bible study)"
PLATFORMS = ("audioverse", "internet-archive", "podcasts")
# run when no --platform is given (the Internet Archive has few transcripts,
# mostly KSDA radio hours, and takes hours to check: ask for it explicitly)
DEFAULT_PLATFORMS = ("audioverse", "podcasts")

AUDIOVERSE_API = "https://graphql.audioverse.org/graphql"
AUDIOVERSE_LANGUAGES = ("PORTUGUESE", "SPANISH", "ENGLISH")
AUDIOVERSE_LANG_CODE = {"PORTUGUESE": "por", "SPANISH": "spa", "ENGLISH": "eng"}
AUDIOVERSE_QUERY = """
query ($language: Language!, $after: String, $first: Int!) {
  recordings(language: $language, first: $first, after: $after,
             orderBy: [{field: ID, direction: ASC}]) {
    pageInfo { hasNextPage endCursor }
    nodes {
      id title duration recordingDate canonicalUrl contentType
      persons(role: SPEAKER) { name }
      sponsor { title }
      sequence { title }
      distributionAgreement { license { title } }
      audioFiles { url bitrate }
      transcript { start text }
    }
  }
}"""

ARCHIVE_SEARCH = "https://archive.org/advancedsearch.php"
ARCHIVE_QUERY = ('(subject:adventist OR subject:"seventh-day adventist" OR subject:"seventh day adventist" '
                 'OR subject:"adventista" OR subject:"ellen white") AND mediatype:(audio OR movies)')
ARCHIVE_LICENCES = {
    "publicdomain": "Domínio público", "by-nc-nd": "Creative Commons BY-NC-ND", "by-nc-sa": "Creative Commons BY-NC-SA",
    "by-nc": "Creative Commons BY-NC", "by-nd": "Creative Commons BY-ND", "by-sa": "Creative Commons BY-SA",
    "by": "Creative Commons BY",
}


def slugify(text, limit=80):
    normalized = unicodedata.normalize("NFKD", str(text or "").casefold())
    normalized = "".join(char for char in normalized if not unicodedata.combining(char))
    return "-".join(re.findall(r"[a-z0-9]+", normalized))[:limit].strip("-")


def stamp(seconds):
    seconds = max(0, int(seconds))
    return f"{seconds // 3600:02d}:{seconds // 60 % 60:02d}:{seconds % 60:02d}"


def log(message):
    print(time.strftime("[%Y-%m-%d %H:%M:%S] ") + message, flush=True)


def read_json(path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return default


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    temporary.replace(path)


def http(url, data=None, timeout=90, attempts=4):
    headers = {"User-Agent": USER_AGENT}
    if data is not None:
        data = json.dumps(data).encode("utf-8")
        headers["Content-Type"] = "application/json"
    for attempt in range(attempts):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=headers), timeout=timeout) as response:
                return response.read()
        except (urllib.error.URLError, TimeoutError, ConnectionError) as error:
            # a missing or forbidden page will not appear by waiting
            if attempt == attempts - 1 or (isinstance(error, urllib.error.HTTPError) and 400 <= error.code < 500
                                           and error.code != 429):
                raise
            wait = 10 * (attempt + 1)
            log(f"WARN: {error}; nova tentativa em {wait} s")
            time.sleep(wait)


def save_transcript(platform_dir, source, title, item_id, cues):
    """Write the cues ([(seconds, text)]) and return the path relative to the platform folder."""
    folder = platform_dir / "transcripts" / (slugify(source, 60) or "outros")
    folder.mkdir(parents=True, exist_ok=True)
    safe_id = re.sub(r"[^A-Za-z0-9._-]", "-", str(item_id))
    path = folder / f"{slugify(title, 70) or 'sem-titulo'}_{safe_id}.txt"
    lines = [f"[{stamp(start)}] {re.sub(r'\s+', ' ', text).strip()}" for start, text in cues if text.strip()]
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return path.relative_to(platform_dir).as_posix()


# ---------------------------------------------------------------- AudioVerse

def audioverse(args):
    platform_dir = MEDIA_DIR / "audioverse"
    catalog_path, progress_path = platform_dir / "catalog.json", platform_dir / "progress.json"
    catalog = read_json(catalog_path, {"platform": "audioverse", "name": "AudioVerse",
                                       "url": "https://www.audioverse.org", "items": {}})
    progress = read_json(progress_path, {})
    languages = [args.language] if args.language else list(AUDIOVERSE_LANGUAGES)
    saved = 0
    for language in languages:
        state = progress.get(language, {})
        if state.get("done") and not args.recheck:
            log(f"AudioVerse {language}: já percorrido (use --recheck para procurar novidades)")
            continue
        after = None if args.recheck else state.get("after")
        seen = state.get("seen", 0)
        while True:
            reply = json.loads(http(AUDIOVERSE_API, {"query": AUDIOVERSE_QUERY, "variables": {
                "language": language, "after": after, "first": args.page_size}}))
            if reply.get("errors"):
                raise SystemExit(f"AudioVerse: {reply['errors'][0].get('message')}")
            page = reply["data"]["recordings"]
            for node in page["nodes"]:
                seen += 1
                if not node.get("transcript") or str(node["id"]) in catalog["items"]:
                    continue
                speakers = [person["name"] for person in node.get("persons") or [] if person.get("name")]
                source = (node.get("sponsor") or {}).get("title") or (speakers[0] if speakers else "AudioVerse")
                audio = sorted(node.get("audioFiles") or [], key=lambda f: -(f.get("bitrate") or 0))
                cues = [(cue.get("start") or 0, cue.get("text") or "") for cue in node["transcript"]]
                path = save_transcript(platform_dir, source, node["title"], node["id"], cues)
                catalog["items"][str(node["id"])] = {
                    "title": node["title"], "speakers": speakers, "source": source,
                    "series": (node.get("sequence") or {}).get("title") or "",
                    "language": AUDIOVERSE_LANG_CODE[language], "date": (node.get("recordingDate") or "")[:10],
                    "duration": round(node.get("duration") or 0), "url": node.get("canonicalUrl") or "",
                    # the "stream" URL plays in the browser ("dl" forces a download), so
                    # <media>#t=<seconds> opens the sermon at a given moment
                    "media": audio[0]["url"].replace("/download/dl/", "/download/stream/") if audio else "",
                    "mediaType": "audio",
                    "license": ((node.get("distributionAgreement") or {}).get("license") or {}).get("title") or "",
                    "contentType": node.get("contentType") or "", "transcript": path,
                }
                saved += 1
                if args.limit and saved >= args.limit:
                    break
            stopped = bool(args.limit and saved >= args.limit)
            if not stopped:  # a page cut short by --limit is read again next time
                after = page["pageInfo"]["endCursor"] or after
            done = not stopped and not page["pageInfo"]["hasNextPage"]
            progress[language] = {"after": after, "seen": seen, "done": done}
            write_json(catalog_path, catalog)
            write_json(progress_path, progress)
            log(f"AudioVerse {language}: {seen} gravações vistas, {len(catalog['items'])} transcrições no catálogo")
            if done or stopped:
                break
            time.sleep(args.pause)
    return saved


# ---------------------------------------------------------- Internet Archive

def parse_subtitles(text):
    """SRT or WebVTT -> [(seconds, text)]."""
    cues, current = [], None
    time_line = re.compile(r"(?:(\d+):)?(\d+):(\d+)[.,]\d+\s*-->")
    for line in text.splitlines():
        line = line.strip().lstrip("﻿")
        match = time_line.match(line)
        if match:
            current = [int(match.group(1) or 0) * 3600 + int(match.group(2)) * 60 + int(match.group(3)), []]
            cues.append(current)
        elif not line:
            current = None
        elif current is not None and not line.isdigit():
            current[1].append(re.sub(r"<[^>]+>", "", line))
    merged = []
    for start, words in cues:
        text = " ".join(words).strip()
        if text and (not merged or merged[-1][1] != text):
            merged.append((start, text))
    return merged


def archive_licence(url):
    url = (url or "").lower()
    for key, name in ARCHIVE_LICENCES.items():
        if f"/{key}/" in url or (key == "publicdomain" and "publicdomain" in url):
            return name
    return url


def first_text(value):
    if isinstance(value, list):
        value = value[0] if value else ""
    return re.sub(r"<[^>]+>", " ", str(value or "")).strip()


def archive_language(value):
    value = first_text(value).lower()
    if value.startswith(("por", "pt")):
        return "por"
    if value.startswith(("spa", "es")):
        return "spa"
    return "eng"


def internet_archive(args):
    platform_dir = MEDIA_DIR / "internet-archive"
    catalog_path, progress_path = platform_dir / "catalog.json", platform_dir / "progress.json"
    catalog = read_json(catalog_path, {"platform": "internet-archive", "name": "Internet Archive",
                                       "url": "https://archive.org", "items": {}})
    progress = read_json(progress_path, {"checked": []})
    checked = set(progress.get("checked") or [])
    identifiers, page = [], 1
    while True:
        query = urllib.parse.urlencode([("q", ARCHIVE_QUERY), ("fl[]", "identifier"), ("rows", "500"),
                                        ("page", str(page)), ("output", "json")])
        docs = json.loads(http(f"{ARCHIVE_SEARCH}?{query}"))["response"]["docs"]
        identifiers += [doc["identifier"] for doc in docs]
        if len(docs) < 500:
            break
        page += 1
    log(f"Internet Archive: {len(identifiers)} itens adventistas, {len(checked)} já verificados")
    saved = 0
    for identifier in identifiers:
        if identifier in checked or identifier in catalog["items"]:
            continue
        try:
            meta = json.loads(http(f"https://archive.org/metadata/{urllib.parse.quote(identifier)}"))
        except (urllib.error.URLError, json.JSONDecodeError) as error:
            log(f"WARN: {identifier}: {error}")
            continue
        files = meta.get("files") or []
        subtitles = sorted((f["name"] for f in files if f["name"].lower().endswith((".srt", ".vtt"))),
                           key=lambda name: ("asr" in name.lower(), not name.lower().endswith(".srt")))
        checked.add(identifier)
        if subtitles:
            raw = http(f"https://archive.org/download/{urllib.parse.quote(identifier)}/{urllib.parse.quote(subtitles[0])}")
            cues = parse_subtitles(raw.decode("utf-8", "replace"))
            if cues:
                info = meta.get("metadata") or {}
                title = first_text(info.get("title")) or identifier
                source = first_text(info.get("creator")) or first_text(info.get("collection")) or "Internet Archive"
                playable = [f["name"] for f in files if f["name"].lower().endswith((".mp3", ".mp4", ".ogg", ".m4a"))]
                playable.sort(key=lambda name: (not name.lower().endswith(".mp3"), name))
                path = save_transcript(platform_dir, source, title, identifier, cues)
                catalog["items"][identifier] = {
                    "title": title, "speakers": [], "source": source, "series": "",
                    "language": archive_language(info.get("language")), "date": first_text(info.get("date"))[:10],
                    "duration": round(float(next((f.get("length") for f in files if f["name"] in playable[:1] and
                                                  re.fullmatch(r"[\d.]+", str(f.get("length") or ""))), 0) or cues[-1][0])),
                    "url": f"https://archive.org/details/{identifier}",
                    "media": f"https://archive.org/download/{identifier}/{urllib.parse.quote(playable[0])}" if playable else "",
                    "mediaType": "audio" if playable and not playable[0].lower().endswith(".mp4") else "video",
                    "license": archive_licence(info.get("licenseurl")),
                    "contentType": "automatic" if "asr" in subtitles[0].lower() else "subtitles", "transcript": path,
                }
                saved += 1
                log(f"Internet Archive: {title}")
        if len(checked) % 25 == 0 or saved:
            progress["checked"] = sorted(checked)
            write_json(catalog_path, catalog)
            write_json(progress_path, progress)
        if args.limit and saved >= args.limit:
            break
        time.sleep(args.pause)
    progress["checked"] = sorted(checked)
    write_json(catalog_path, catalog)
    write_json(progress_path, progress)
    log(f"Internet Archive: {len(catalog['items'])} transcrições no catálogo")
    return saved


# ------------------------------------------------------------------ podcasts

PODCAST_SEARCH_TERMS = ("adventist", "adventista", "adventiste", "seventh-day adventist", "sabbath school",
                        "escola sabatina", "escuela sabatica", "3ABN", "hope channel", "novo tempo",
                        "nuevo tiempo", "ellen white", "amazing facts", "adventist world radio")
# a feed is kept only when its title, author or description says it is Adventist
PODCAST_KEYWORDS = re.compile(r"adventis|sabbath school|sabatina|sab[aá]tica|seventh[- ]day|\bSDA\b|3ABN|"
                              r"ellen (?:g\. )?white|hope channel|novo tempo|nuevo tiempo|amazing facts", re.I)
NS = {"podcast": "https://podcastindex.org/namespace/1.0", "itunes": "http://www.itunes.com/dtds/podcast-1.0.dtd",
      "content": "http://purl.org/rss/1.0/modules/content/"}
TRANSCRIPT_PREFERENCE = ("application/x-subrip", "application/srt", "text/srt", "text/vtt")
LANG_CODE = {"pt": "por", "es": "spa", "en": "eng"}


def read_feeds_file(path):
    feeds = []
    for line in path.read_text(encoding="utf-8").splitlines() if path.exists() else []:
        url = line.split("#", 1)[0].strip()
        if url.startswith("http"):
            feeds.append(url)
    return list(dict.fromkeys(feeds))


def fetch_feed(url):
    root = ET.fromstring(http(url, timeout=60))
    channel = root.find("channel")
    if channel is None:
        raise ValueError("não é um feed RSS")
    return channel


def text_of(node, path):
    found = node.find(path, NS)
    return re.sub(r"<[^>]+>", " ", (found.text or "") if found is not None else "").strip()


def discover_podcasts(feeds_path, pause):
    """iTunes search -> Adventist feeds that link transcripts -> feeds.txt (keeps what is there)."""
    found = {}
    for term in PODCAST_SEARCH_TERMS:
        for country in ("US", "BR", "PT", "ES", "MX", "GB", "AU"):
            query = urllib.parse.urlencode({"term": term, "media": "podcast", "limit": 200, "country": country})
            try:
                results = json.loads(http(f"https://itunes.apple.com/search?{query}", attempts=2)).get("results", [])
            except (urllib.error.URLError, json.JSONDecodeError, TimeoutError):
                continue
            for result in results:
                if result.get("feedUrl"):
                    found.setdefault(result["feedUrl"], f"{result.get('collectionName', '')} — {result.get('artistName', '')}")
            time.sleep(pause)
    log(f"Podcasts: {len(found)} feeds encontrados; a verificar quais são adventistas e têm transcrições")

    def check(item):
        url, name = item
        try:
            channel = fetch_feed(url)
        except Exception:  # noqa: BLE001  (any broken feed is just left out)
            return None
        about = " ".join([name, text_of(channel, "title"), text_of(channel, "itunes:author"), text_of(channel, "description")])
        count = len(channel.findall("item/podcast:transcript", NS))
        return (url, name, count) if count and PODCAST_KEYWORDS.search(about) else None

    with concurrent.futures.ThreadPoolExecutor(12) as pool:
        kept = sorted((r for r in pool.map(check, found.items()) if r), key=lambda r: -r[2])
    existing = read_feeds_file(feeds_path)
    lines = feeds_path.read_text(encoding="utf-8").splitlines() if feeds_path.exists() else [
        "# Podcasts adventistas com transcrições no feed (<podcast:transcript>).",
        "# Um feed por linha; o texto depois de # é só um comentário. Apague as linhas que não quiser."]
    added = [f"{url}  # {name} ({count} transcrições)" for url, name, count in kept if url not in existing]
    feeds_path.parent.mkdir(parents=True, exist_ok=True)
    feeds_path.write_text("\n".join(lines + added) + "\n", encoding="utf-8")
    log(f"Podcasts: {len(kept)} feeds adventistas com transcrições, {len(added)} novos em {feeds_path}")


def parse_json_transcript(text):
    segments = json.loads(text).get("segments") or []
    return [(float(segment.get("startTime") or 0), str(segment.get("body") or "")) for segment in segments
            if str(segment.get("body") or "").strip()]


def podcast_date(value):
    try:
        return email.utils.parsedate_to_datetime(value).date().isoformat()
    except (TypeError, ValueError):
        return ""


def podcast_duration(value):
    parts = [int(part) for part in re.findall(r"\d+", value or "")][-3:]
    seconds = 0
    for part in parts:
        seconds = seconds * 60 + part
    return seconds


def podcasts(args):
    platform_dir = MEDIA_DIR / "podcasts"
    feeds_path, catalog_path = platform_dir / "feeds.txt", platform_dir / "catalog.json"
    if args.discover or not feeds_path.exists():
        discover_podcasts(feeds_path, args.pause)
    catalog = read_json(catalog_path, {"platform": "podcasts", "name": "Podcasts",
                                       "url": "https://podcastindex.org", "items": {}})
    saved = 0
    for feed_url in read_feeds_file(feeds_path):
        try:
            channel = fetch_feed(feed_url)
        except Exception as error:  # noqa: BLE001
            log(f"WARN: {feed_url}: {error}")
            continue
        podcast = text_of(channel, "title") or feed_url
        author = text_of(channel, "itunes:author")
        language = LANG_CODE.get(text_of(channel, "language")[:2].lower(), "")
        licence = text_of(channel, "copyright")
        new = 0
        for item in channel.findall("item"):
            transcripts = {node.get("type", "").lower(): node.get("url") for node in item.findall("podcast:transcript", NS)}
            kind = next((kind for kind in TRANSCRIPT_PREFERENCE + ("application/json",) if transcripts.get(kind)), None)
            if not kind:
                continue
            guid = text_of(item, "guid") or text_of(item, "link") or text_of(item, "title")
            item_id = hashlib.sha1(f"{feed_url}|{guid}".encode("utf-8")).hexdigest()[:16]
            if item_id in catalog["items"]:
                continue
            try:
                raw = http(transcripts[kind], attempts=2).decode("utf-8", "replace")
                cues = parse_json_transcript(raw) if kind == "application/json" else parse_subtitles(raw)
            except Exception as error:  # noqa: BLE001
                log(f"WARN: {transcripts[kind]}: {error}")
                continue
            if not cues:
                continue
            title = text_of(item, "title") or podcast
            enclosure = item.find("enclosure")
            media_url = enclosure.get("url", "") if enclosure is not None else ""
            media_type = enclosure.get("type", "") if enclosure is not None else ""
            catalog["items"][item_id] = {
                "title": title, "speakers": [author] if author else [], "source": podcast, "series": "",
                "language": language, "date": podcast_date(text_of(item, "pubDate")),
                "duration": podcast_duration(text_of(item, "itunes:duration")) or round(cues[-1][0]),
                "url": text_of(item, "link") or text_of(channel, "link") or feed_url, "feed": feed_url,
                "media": media_url, "mediaType": "video" if media_type.startswith("video") else "audio",
                "license": licence, "contentType": "podcast", "transcript": save_transcript(platform_dir, podcast, title, item_id, cues),
            }
            saved += 1
            new += 1
            if new % 25 == 0:
                write_json(catalog_path, catalog)
            if args.limit and saved >= args.limit:
                break
            time.sleep(args.pause)
        write_json(catalog_path, catalog)
        log(f"Podcasts: {podcast}: {new} transcrições novas ({len(catalog['items'])} no catálogo)")
        if args.limit and saved >= args.limit:
            break
    return saved


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--platform", choices=PLATFORMS, action="append",
                        help="plataforma a descarregar (repetível; por omissão audioverse e podcasts)")
    parser.add_argument("--language", choices=AUDIOVERSE_LANGUAGES, help="AudioVerse: só esta língua")
    parser.add_argument("--limit", type=int, default=0, help="parar depois de N transcrições novas por plataforma")
    parser.add_argument("--page-size", type=int, default=50, help="AudioVerse: gravações por pedido")
    parser.add_argument("--pause", type=float, default=1.0, help="segundos entre pedidos")
    parser.add_argument("--recheck", action="store_true", help="AudioVerse: voltar ao início para procurar novidades")
    parser.add_argument("--discover", action="store_true",
                        help="podcasts: procurar feeds adventistas com transcrições e juntá-los a feeds.txt")
    args = parser.parse_args()
    for platform in args.platform or DEFAULT_PLATFORMS:
        count = {"audioverse": audioverse, "internet-archive": internet_archive, "podcasts": podcasts}[platform](args)
        log(f"{platform}: {count} transcrições novas")


if __name__ == "__main__":
    sys.exit(main())
