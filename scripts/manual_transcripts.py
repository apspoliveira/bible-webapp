#!/usr/bin/env python3
"""Transcripts of YouTube videos for transcricoes.html: copied by hand from
the "Show transcript" panel, or the captions of a video the person asked for
(fetch): "Carregar transcrição", or the videos selected in the list, a
few at the same time.

The person opens the video, copies the transcript panel and pastes it in the
page; this module
  - reads the pasted text (times like 0:00 / 1:02:03 on their own line or
    before the text, YouTube's "[Música]" notes left out);
  - saves it as data/youtube/transcripts/<channel>/<title>_<videoId>.txt in the
    "[mm:ss] text" format of the other transcripts;
  - adds it to the library with import_youtube_transcripts.py --video;
  - keeps the queue of the next videos without a transcript, from a channel
    listing (data/youtube/listings/) or from a playlist of the account
    (YouTube Data API, 1 unit of quota per 50 videos, cached).
"""
import json
import os
import random
import re
import subprocess
import sys
import threading
import time
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPTS))

from study_book_paths import book_path  # noqa: E402
import verse_filter  # noqa: E402

ROOT = SCRIPTS.parent
YOUTUBE_DIR = ROOT / "data" / "youtube"
LISTINGS_DIR = YOUTUBE_DIR / "listings"
TRANSCRIPTS_DIR = YOUTUBE_DIR / "transcripts"
CATALOG = ROOT / "data" / "study-books" / "youtube.json"
SKIPPED = YOUTUBE_DIR / "manual-skipped.json"
NO_CAPTIONS = YOUTUBE_DIR / "manual-no-captions.json"   # videos fetch() found without captions
NO_VERSES = YOUTUBE_DIR / "manual-no-verses.json"       # videos fetch() read that cite no verse: not tried again
PLAYLIST_CACHE = YOUTUBE_DIR / "playlist-cache"
PLAYLISTS_STATE = YOUTUBE_DIR / "playlists-state.json"
CHANNEL_STATS = YOUTUBE_DIR / "channel-stats.json"  # {channel name in lower case: subscribers}
VIDEO_ID = re.compile(r"^[A-Za-z0-9_-]{11}$")
TIME = re.compile(r"^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})$")
INLINE = re.compile(r"^\[?(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\]?\s+(.+)$")
NOTE = re.compile(r"^\[[^\]]{1,40}\]$")          # [Música], [Applause]…
# the screen-reader label YouTube puts next to each time ("1 minuto e 5 segundos", "2 hours, 1 minute, 5 seconds")
SPOKEN_TIME = re.compile(r"^(?:\d+\s+(?:horas?|hours?|minutos?|minutes?|segundos?|seconds?)\s*(?:,|e|and)?\s*)+", re.I)
LOCK = threading.Lock()
IMPORT_LOCK = threading.Lock()
FETCH_SLOTS = threading.Semaphore(64)             # most videos read from YouTube at the same time (the browser sends at most 6 requests at once)
PENDING = []                                      # saved transcripts waiting to enter the library
IMPORT_ERRORS = {}                                # videoId: why its import failed
CUE_SECONDS = 5                                   # captions are joined into lines of 5 to 10 s


class RateLimited(RuntimeError):
    """YouTube refuses requests from this computer for now."""


def video_id_of(text):
    """A video id from an id or any YouTube link (watch?v=, youtu.be/, shorts/, live/)."""
    text = (text or "").strip()
    if VIDEO_ID.match(text):
        return text
    match = re.search(r"(?:v=|youtu\.be/|shorts/|live/|embed/)([A-Za-z0-9_-]{11})", text)
    return match.group(1) if match else None


def parse_pasted(text):
    """[(seconds, text)] from the transcript panel as copied: either a time on
    its own line followed by the text, or the time before the text on one line."""
    cues, pending = [], None
    for raw in (text or "").replace("\r", "").split("\n"):
        line = re.sub(r"\s+", " ", raw).strip()
        if not line:
            continue
        alone = TIME.match(line)
        if alone:
            pending = int(alone.group(1) or 0) * 3600 + int(alone.group(2)) * 60 + int(alone.group(3))
            continue
        inline = INLINE.match(line)
        if inline:
            pending = int(inline.group(1) or 0) * 3600 + int(inline.group(2)) * 60 + int(inline.group(3))
            line = inline.group(4).strip()
        line = SPOKEN_TIME.sub("", line).strip()
        if pending is None or not line or NOTE.match(line):
            continue  # text before the first time (the panel's title), a screen-reader label alone, [Música]
        if cues and cues[-1][0] == pending:
            cues[-1] = (pending, cues[-1][1] + " " + line)
        else:
            cues.append((pending, line))
    return cues


def stamp(seconds):
    hours, rest = divmod(int(seconds), 3600)
    minutes, secs = divmod(rest, 60)
    return f"[{hours}:{minutes:02d}:{secs:02d}]" if hours else f"[{minutes:02d}:{secs:02d}]"


def folder_name(channel):
    """Same folder names as download_youtube_transcripts.py."""
    return re.sub(r"[^\w-]", "", channel.lower().replace(" ", "-")) or "canal"


def file_title(title):
    safe = re.sub(r"[-\s]+", "-", re.sub(r"[^\w\s-]", "", title)).strip("-").lower()
    return safe.encode("utf-8")[:200].decode("utf-8", errors="ignore") or "video"


def read_json(path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return default


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(path)


def done_ids():
    """Videos that already have a transcript (in the library or saved) or were skipped."""
    done = {v.get("videoId") for v in read_json(CATALOG, {}).get("videos", []) if isinstance(v, dict)}
    if TRANSCRIPTS_DIR.is_dir():
        done |= {path.stem[-11:] for path in TRANSCRIPTS_DIR.glob("*/*.txt")}
    return done, set(read_json(SKIPPED, [])) | set(read_json(NO_VERSES, []))


# ------------------------------------------------------------------ sources

def sources():
    """The channel listings and the playlists that youtube_playlists.py made."""
    out = []
    stats = read_json(CHANNEL_STATS, {})
    for path in sorted(LISTINGS_DIR.glob("*.json")):
        listing = read_json(path, {})
        name = listing.get("channel") or path.stem
        videos = listing.get("videos") or []
        entry = {"id": "listing:" + path.stem, "name": name, "count": len(videos), "kind": "listing",
                 "hours": round(sum(v.get("duration") or 0 for v in videos) / 3600)}
        if stats.get(name.lower()):
            entry["subscribers"] = stats[name.lower()]
        out.append(entry)
    for key, entry in sorted(read_json(PLAYLISTS_STATE, {}).items()):
        if entry.get("playlistId"):
            out.append({"id": "playlist:" + entry["playlistId"], "name": "Playlist · " + entry.get("title", key),
                        "kind": "playlist"})
    return out


LISTING_CACHE = {}  # listing file -> (mtime, {lang: [ids that pass the language filter]}, name, count)


PORTUGAL_WORDS = ("portugal", "lisboa", "porto", "braga", "coimbra", "viseu", "faro", "setubal", "setúbal", "algarve",
                  "açores", "acores", "madeira", "leiria", "aveiro", "santarem", "santarém", "évora", "evora", "funchal",
                  "guimarães", "guimaraes", "amadora", "sintra", "cascais", "oeiras", "almada", "seixal", "loures",
                  "odivelas", "barreiro", "matosinhos", "gaia", "ucp", "uportugal", "lx")
BRAZIL_STATES = {"ac", "al", "ap", "am", "ba", "ce", "df", "es", "go", "ma", "mt", "ms", "mg", "pa", "pb", "pr", "pe",
                 "pi", "rj", "rn", "rs", "ro", "rr", "sc", "sp", "se", "to"}
# places with a Portuguese name in Brazil, that must not count as Portugal
NOT_PORTUGAL = re.compile(r"moçambique|mocambique|angola|nacala|cabinda|ney braga|delmário|ulisses|granja lisboa|porto (de|do|da|dos|das) ")
BRAZIL_PLACES = re.compile(r"porto (união|uniao|velho|alegre|seguro|nacional|feliz|ferreira|real|de galinhas|franco)|"
                           r"bragança paulista|braganca paulista|santar[eé]m do|évora do|brasil|brazil|\b(?:%s)\b *$" %
                           "|".join(BRAZIL_STATES))
# USA states and territories
USA_WORDS = ("united states", "usa", "florida", "california", "texas", "new york", "georgia", "alabama", "ohio", 
             "pennsylvania", "michigan", "north carolina", "south carolina", "virginia", "west virginia",
             "new jersey", "connecticut", "massachusetts", "vermont", "new hampshire", "maine", "rhode island",
             "new mexico", "arizona", "colorado", "utah", "wyoming", "montana", "idaho", "nevada",
             "washington", "oregon", "minnesota", "wisconsin", "illinois", "indiana", "iowa", "missouri", "kansas",
             "nebraska", "south dakota", "north dakota", "oklahoma", "arkansas", "louisiana", "mississippi", "tennessee",
             "kentucky", "maryland", "delaware", "puerto rico", "virgin islands", "district of columbia", "dc",
             "san diego", "san francisco", "san antonio", "new orleans", "las vegas", "los angeles", "chicago",
             "miami", "dallas", "houston", "phoenix", "philadelphia", "boston", "denver", "portland", "seattle",
             "atlanta", "detroit", "minneapolis", "orlando", "tampa", "nashville", "memphis")
# European countries and regions
EUROPE_WORDS = ("united kingdom", "scotland", "wales", "england", "ireland", "france", "germany", "italy", "spain",
                "netherlands", "belgium", "switzerland", "austria", "poland", "czech", "slovakia", "hungary", "romania",
                "bulgaria", "greece", "sweden", "norway", "denmark", "finland", "russia", "ukraine", "belarus",
                "lithuania", "latvia", "estonia", "croatia", "slovenia", "bosnia", "serbia", "montenegro", "albania",
                "macedon", "european union", "eu", "europe", "london", "edinburgh", "dublin", "paris", "berlin",
                "amsterdam", "brussels", "vienna", "prague", "budapest", "athens", "copenhagen", "oslo", "stockholm")
# Other English-speaking regions (Australia, New Zealand, Canada, etc.)
ENGLISH_OTHER_WORDS = ("australia", "new zealand", "aotearoa", "canada")


def region_of(name, titles=()):
    """Where a channel is from, by guess: "pt" (Portugal), "br" (Brazil), "us" (USA), "eu" (Europe),
    "en" (English-speaking other), "es" (Spanish) or "".
    The language comes from the titles of the videos when they are known, else from the channel name."""
    votes = {}
    for guess in [title_language(t) for t in list(titles)[:60]]:
        if guess:
            votes[guess] = votes.get(guess, 0) + 1
    low = " " + (name or "").lower() + " "
    
    # Check explicit geographic markers first (before language voting)
    if any(word in low for word in USA_WORDS):
        return "us"
    if any(word in low for word in ENGLISH_OTHER_WORDS):
        return "en"
    if " uk " in low or " united kingdom " in low or " scotland " in low or " wales " in low or " england " in low:
        return "en"
    if any(word in low for word in EUROPE_WORDS) and "portugal" not in low:
        return "eu"
    
    if not votes:
        guess = title_language(name)
        if guess in ("eng", "por", "spa"):
            votes[guess] = 1
        elif re.search(r"\b(iasd|igreja|adventistas?)\b", low) and not re.search(r"\b(iglesia|church)\b", low):
            votes["por"] = 1
        elif re.search(r"\b(iglesia|adventistas?)\b", low):
            votes["spa"] = 1
        elif re.search(r"\b(church|sda|seventh)\b", low):
            votes["eng"] = 1
    best = max(votes, key=votes.get) if votes else ""
    if best == "por":
        cities = "|".join(PORTUGAL_WORDS)
        if re.search(r"\bportugal\b", low) and not BRAZIL_PLACES.search(low):
            return "pt"
        # a city counts when it ends the name («IASD Braga», «Igreja Adventista - Leiria», «Adventistas | Barreiro»)
        # or starts it («Barreiro IASD»); not when it is part of a person or a place («Ney Braga», «Porto do Rosa»)
        end = re.search(r"(?:iasd|adventistas?|adventista|igreja|dia|setor|central|de|em|do|[-|–])\s*(" + cities +
                        r")(?:\s+(?:central|oficial|arquivo|[0-9]))?\s*$", low)
        start = re.match(r"\s*(" + cities + r")\s+(?:iasd|adventistas?)\b", low)
        if (end or start) and not BRAZIL_PLACES.search(low) and not NOT_PORTUGAL.search(low):
            return "pt"
        return "br"
    
    # For English and Spanish, check geographic location again
    if best == "eng":
        # Try to distinguish between USA, Europe and other English-speaking regions
        if any(word in low for word in USA_WORDS):
            return "us"
        if any(word in low for word in ENGLISH_OTHER_WORDS):
            return "en"
        if any(word in low for word in EUROPE_WORDS) and "portugal" not in low:
            return "eu"
        # Default English-speaking channels (UK, Australia, etc.)
        return "en"
    if best == "spa":
        # Spanish - but could be from other European locations
        if any(word in low for word in EUROPE_WORDS) and "portugal" not in low:
            return "eu"
        return "es"
    
    return ""


PROGRESS_CACHE = {}


def progress(lang="three"):
    """progress_uncached() kept for a few seconds: the channels page asks again every few seconds and each answer
    walks 13,000 channels."""
    now = time.monotonic()
    cached = PROGRESS_CACHE.get(lang)
    if cached and now - cached[0] < 5:
        return cached[1]
    result = progress_uncached(lang)
    PROGRESS_CACHE[lang] = (time.monotonic(), result)
    return result


def progress_uncached(lang="three"):
    """For each channel listing: how many of its videos are finished. Finished = transcribed (in the library or
    saved), without captions on YouTube, citing no verse, or skipped: none of them will be tried again."""
    done, skipped = done_ids()
    silent = set(read_json(NO_CAPTIONS, []))
    no_verses = set(read_json(NO_VERSES, []))
    out = []
    for path in sorted(LISTINGS_DIR.glob("*.json")):
        try:
            mtime = path.stat().st_mtime_ns
        except OSError:
            continue
        cached = LISTING_CACHE.get(path)
        if not cached or cached[0] != mtime:
            listing = read_json(path, {})
            cached = LISTING_CACHE[path] = (mtime, {}, listing.get("channel") or path.stem,
                                            [(v.get("videoId"), v.get("title")) for v in listing.get("videos") or []
                                             if isinstance(v, dict) and VIDEO_ID.match(str(v.get("videoId")))])
        if lang not in cached[1]:
            cached[1][lang] = [vid for vid, title in cached[3] if language_ok(title, lang)]
        ids = cached[1][lang]
        counted = {"transcribed": 0, "noCaptions": 0, "noVerses": 0, "skipped": 0}
        for vid in ids:
            if vid in done:
                counted["transcribed"] += 1
            elif vid in silent:
                counted["noCaptions"] += 1
            elif vid in no_verses:
                counted["noVerses"] += 1
            elif vid in skipped:
                counted["skipped"] += 1
        finished = sum(counted.values())
        if len(cached) < 5:
            cached = LISTING_CACHE[path] = cached + (region_of(cached[2], [t for _, t in cached[3]]),)
        out.append({"id": "listing:" + path.stem, "name": cached[2], "total": len(ids), "finished": finished,
                    "region": cached[4], **counted})
    out.extend(unlisted_channels({c["id"] for c in out}))
    return out


def channel_entries():
    """(name, url) of each line of channels.txt."""
    entries = []
    try:
        lines = (YOUTUBE_DIR / "channels.txt").read_text(encoding="utf-8").splitlines()
    except OSError:
        return entries
    for line in lines:
        line = line.strip()
        if line and not line.startswith("#") and " - http" in line:
            name, url = line.rsplit(" - ", 1)
            entries.append((name.strip(), url.strip()))
    return entries


def unlisted_channels(listed):
    """Channels of channels.txt whose videos were not listed yet: they appear with 0 videos until "list" runs."""
    import import_youtube_channel as youtube
    out = []
    for name, url in channel_entries():
        slug = youtube.slugify(url)
        if "listing:" + slug not in listed:
            out.append({"id": "listing:" + slug, "name": name, "total": 0, "finished": 0, "transcribed": 0,
                        "noCaptions": 0, "noVerses": 0, "skipped": 0, "unlisted": True, "url": url,
                        "region": region_of(name)})
    return out


def list_channel(listing_id):
    """List the videos of a channel of channels.txt (no transcription) and keep the listing."""
    import import_youtube_channel as youtube
    for name, url in channel_entries():
        slug = youtube.slugify(url)
        if "listing:" + slug == listing_id:
            try:
                channel, videos = youtube.list_videos(url)
            except Exception as error:
                if youtube.RATE_LIMIT.search(str(error)):
                    raise RateLimited("O YouTube está a recusar pedidos. Tente mais tarde.") from error
                raise RuntimeError("Não foi possível listar o canal: " + str(error)[:200]) from error
            write_json(LISTINGS_DIR / (slug + ".json"), {"channel": channel or name, "videos": videos})
            return {"name": channel or name, "videos": len(videos)}
    raise ValueError("Canal desconhecido.")


def playlist_videos(playlist_id, refresh=False):
    """[{videoId, title, channel}] of a playlist, with the account's token
    (youtube_playlists.py); cached for a day."""
    if not re.fullmatch(r"[A-Za-z0-9_-]{10,64}", playlist_id):
        raise ValueError("Identificador de playlist inválido.")
    cache = PLAYLIST_CACHE / f"{playlist_id}.json"
    cached = read_json(cache, None)
    if cached and not refresh and time.time() - cached.get("at", 0) < 86400:
        return cached["videos"]
    sys.path.insert(0, str(SCRIPTS))
    from youtube_playlists import youtube
    api, videos, token = youtube(), [], None
    while True:
        try:
            page = api.playlistItems().list(part="snippet", playlistId=playlist_id, maxResults=50,
                                            pageToken=token).execute()
        except Exception as error:
            if "quota" in str(error).lower():
                raise RuntimeError("A quota diária da API do YouTube acabou (renova-se por volta das 8h). "
                                   "Entretanto use a lista do canal, a que não começa por «Playlist ·».") from None
            raise
        for item in page.get("items", []):
            snippet = item.get("snippet") or {}
            video = (snippet.get("resourceId") or {}).get("videoId")
            if video:
                videos.append({"videoId": video, "title": snippet.get("title") or "",
                               "channel": snippet.get("videoOwnerChannelTitle") or ""})
        token = page.get("nextPageToken")
        if not token:
            break
    write_json(cache, {"at": time.time(), "videos": videos})
    return videos


def source_videos(source):
    kind, _, name = (source or "").partition(":")
    if kind == "listing":
        path = LISTINGS_DIR / f"{name}.json"
        if not re.fullmatch(r"[\w.-]+", name) or not path.is_file():
            raise ValueError("Listagem desconhecida.")
        listing = read_json(path, {})
        return [{"videoId": v["videoId"], "title": v.get("title") or "", "channel": listing.get("channel") or name,
                 "duration": v.get("duration") or 0} for v in listing.get("videos") or [] if v.get("videoId")]
    if kind == "playlist":
        return playlist_videos(name)
    raise ValueError("Fonte desconhecida.")


def plain(text):
    import unicodedata
    return unicodedata.normalize("NFKD", text or "").encode("ascii", "ignore").decode().lower()


# Titles carry no language tag: guess from the script and from common words. A title
# is dropped only when it is clearly another language; one with no clue is kept.
_STOP = {
    "eng": set("the and of to in is you your what why how with for from this that are was be not god jesus".split()),
    "por": set("o os as um uma de do da dos das em no na para com por que não você nós é está como mais sobre deus".split()),
    "spa": set("el los las un una de del en para con por que no usted nosotros es está como más sobre dios y".split()),
}
_OTHER = {
    "fra": set("le les des du une et est pour dans que qui avec sur pas vous nous dieu".split()),
    "deu": set("der die das und ist nicht ein eine mit für auf von zu den dem gott wir sie".split()),
    "ita": set("il lo gli di che per con non una sono della dio nel nella più".split()),
    "ron": set("și este un o în din pentru cu nu mai care dumnezeu".split()),
    "ind": set("yang dan di ke dari untuk dengan ini itu tuhan yesus adalah".split()),
}


def title_language(title):
    """"eng", "por", "spa" or "oth" (another language/script); "" when unsure."""
    letters = [c for c in (title or "") if c.isalpha()]
    if letters and sum(ord(c) > 0x24F for c in letters) > len(letters) / 3:
        return "oth"  # Cyrillic, Greek, Arabic, CJK, Hindi…
    words = re.findall(r"[^\W\d_]+", (title or "").lower())
    scores = {k: sum(w in v for w in words) for k, v in {**_STOP, **_OTHER}.items()}
    if scores["spa"] and scores["spa"] == scores["por"]:
        pt = sum(w in ("não", "você", "é", "uma", "nós") for w in words)
        es = sum(w in ("y", "el", "usted", "es", "más") for w in words)
        scores["spa" if es > pt else "por"] += 1
    best = max(scores, key=scores.get)
    if not scores[best]:
        return ""
    return best if best in _STOP else "oth"


def language_ok(title, lang):
    """lang: "three" (eng, por, spa; the default), "all", or one code."""
    if lang == "all":
        return True
    guess = title_language(title)
    if lang in ("", "three"):
        return guess != "oth"
    return guess in (lang, "")


def queue(source, limit=30, min_seconds=0, contains="", exclude="", order="", show="", lang="three"):
    """The source's videos without a transcript, and how many are done.
    Filters: at least min_seconds long (when the duration is known), the title
    containing `contains`, none of the comma-separated `exclude` words; order
    "longest" puts the longest first."""
    videos = source_videos(source)
    done, skipped = done_ids()
    words = [w.strip() for w in plain(exclude).split(",") if w.strip()]
    wanted = plain(contains).strip()

    def keep(v):
        title = plain(v.get("title"))
        return ((not min_seconds or not v.get("duration") or v["duration"] >= min_seconds)
                and (not wanted or wanted in title) and not any(w in title for w in words)
                and language_ok(v.get("title"), lang))
    if show == "done":  # the ones already transcribed, to read them next to the player
        waiting = [v for v in videos if v["videoId"] in done and keep(v)]
        limit = max(limit, 200)
    else:
        waiting = [v for v in videos if v["videoId"] not in done and v["videoId"] not in skipped and keep(v)]
    if order != "channel":  # longest first, unless the channel's own order is asked for
        waiting.sort(key=lambda v: -(v.get("duration") or 0))
    silent = set(read_json(NO_CAPTIONS, []))  # last: there is nothing to load for them
    waiting = sorted(({**v, "noCaptions": True} if v["videoId"] in silent else v for v in waiting),
                     key=lambda v: v["videoId"] in silent)
    return {"total": len(videos), "done": sum(v["videoId"] in done for v in videos),
            "skipped": sum(v["videoId"] in skipped for v in videos), "waiting": len(waiting),
            "noCaptions": sum(bool(v.get("noCaptions")) for v in waiting),
            "next": waiting[:limit]}


CUE_LINE = re.compile(r"^\[(?:(\d+):)?(\d+):(\d+)\]\s*(.*)$")


def transcript(video_id):
    """[[seconds, text]] of a video's transcript, or None: the saved file
    (data/youtube/transcripts/), else the library's paragraphs (videos that
    import_youtube_channel.py added have no such file)."""
    if not VIDEO_ID.match(video_id or ""):
        raise ValueError("Vídeo inválido.")
    item = next((v for v in read_json(CATALOG, {}).get("videos", []) if v.get("videoId") == video_id), None)
    for path in TRANSCRIPTS_DIR.glob(f"*/*_{video_id}.txt"):
        cues = []
        for line in path.read_text(encoding="utf-8").splitlines():
            match = CUE_LINE.match(line.strip())
            if match and match.group(4).strip():
                cues.append([int(match.group(1) or 0) * 3600 + int(match.group(2)) * 60 + int(match.group(3)),
                             match.group(4).strip()])
        if cues:
            return {"cues": cues, "item": item["id"] if item else None}
    if item:
        book = read_json(book_path(item["id"], item, CATALOG.parent), {})
        starts = (book.get("youtube") or {}).get("starts") or []
        return {"cues": [[start, text] for start, text in zip(starts, book.get("lines") or []) if text.strip()],
                "item": item["id"]}
    return None


def skip(video_id):
    if not VIDEO_ID.match(video_id or ""):
        raise ValueError("Vídeo inválido.")
    with LOCK:
        skipped = read_json(SKIPPED, [])
        if video_id not in skipped:
            skipped.append(video_id)
            write_json(SKIPPED, skipped)


def video_meta(video_id, hint=None):
    """Title and channel: the hint from the queue, else the listings."""
    hint = hint or {}
    if hint.get("title") and hint.get("channel"):
        return hint["title"], hint["channel"]
    for path in LISTINGS_DIR.glob("*.json"):
        listing = read_json(path, {})
        for video in listing.get("videos") or []:
            if video.get("videoId") == video_id:
                return video.get("title") or hint.get("title") or video_id, listing.get("channel") or path.stem
    return hint.get("title") or video_id, hint.get("channel") or "Transcrições manuais"


def save(link, text, title="", channel=""):
    """Save the pasted transcript and add it to the library; returns what was stored."""
    video_id = video_id_of(link)
    if not video_id:
        raise ValueError("Não reconheço o vídeo: cole o link do YouTube ou o identificador.")
    cues = parse_pasted(text)
    if len(cues) < 3:
        raise ValueError("Não encontrei tempos na transcrição colada (por exemplo 0:00 seguido do texto). "
                         "No YouTube: … → Mostrar transcrição, selecione o texto do painel e copie.")
    backwards = sum(later[0] < earlier[0] for earlier, later in zip(cues, cues[1:]))
    if backwards > max(2, len(cues) // 10):
        raise ValueError("O texto não parece uma transcrição: os tempos não vão sempre a subir (terá copiado a página "
                         "inteira, com a lista de vídeos recomendados?). Copie só o painel «Transcrição».")
    return store(video_id, cues, title, channel)


def fetch(link, title="", channel=""):
    """Read the YouTube captions (the channel's, else the automatic ones) of one
    video and add them to the library, like save(). ValueError when it has none."""
    video_id = video_id_of(link)
    if not video_id:
        raise ValueError("Não reconheço o vídeo: cole o link do YouTube ou o identificador.")
    try:
        import yt_dlp
    except ImportError:
        raise RuntimeError("Falta o yt-dlp neste computador (py -m pip install yt-dlp).") from None
    import import_youtube_channel as youtube
    options = {"skip_download": True, "quiet": True, "no_warnings": True, "noprogress": True, "socket_timeout": 30,
               "extractor_args": {"youtube": {"player_client": ["android", "web"]}}}
    def read_captions(opts):
        with yt_dlp.YoutubeDL(opts) as ydl:
            found = ydl.extract_info(f"https://www.youtube.com/watch?v={video_id}", download=False, process=False)
            track = youtube.caption_track(found, "auto")
            captions = None
            if track:
                with ydl.urlopen(track[1]) as response:
                    captions = json.loads(response.read().decode("utf-8"))
            return found, captions

    with FETCH_SLOTS:
        try:
            try:
                info, captions = read_captions(options)
            except Exception as first:
                if "needs to be reloaded" not in str(first):
                    raise
                # a passing YouTube refusal (many requests at once): once more, a moment later, with other clients
                time.sleep(2 + random.random() * 3)
                retry = {**options, "extractor_args": {"youtube": {"player_client": ["web", "mweb", "tv"]}}}
                info, captions = read_captions(retry)
        except Exception as error:  # yt-dlp raises its own network errors too
            if youtube.RATE_LIMIT.search(str(error)):
                raise RateLimited("O YouTube está a recusar pedidos deste computador. Tente mais tarde, "
                                  "ou use o favorito na página do vídeo.") from error
            if "DRM protected" in str(error) or "Private video" in str(error) or "members-only" in str(error):
                # permanent: the video cannot be read by any client, so it counts as done (like one without captions)
                with LOCK:
                    silent = read_json(NO_CAPTIONS, [])
                    if video_id not in silent:
                        write_json(NO_CAPTIONS, silent + [video_id])
                raise ValueError("Este vídeo está protegido (DRM, privado ou só para membros) e não pode ser lido.") from error
            raise RuntimeError("Não foi possível ler o vídeo no YouTube: " + str(error)[:200]) from error
    cues = [(p["start"], p["text"]) for p in youtube.paragraphs_from_json3(captions, CUE_SECONDS)] if captions else []
    with LOCK:
        silent = read_json(NO_CAPTIONS, [])
        if (video_id in silent) != (len(cues) < 3):
            write_json(NO_CAPTIONS, [v for v in silent if v != video_id] + ([video_id] if len(cues) < 3 else []))
    if len(cues) < 3:
        raise ValueError("Este vídeo não tem legendas no YouTube em português, inglês ou espanhol.")
    try:
        return store(video_id, cues, title or info.get("title") or "", channel or info.get("channel") or "")
    except verse_filter.NoVerses:
        with LOCK:  # without this the queue's first videos stay the same ones and a batch ends after a few
            known = read_json(NO_VERSES, [])
            if video_id not in known:
                write_json(NO_VERSES, known + [video_id])
        raise


def import_pending(video_id):
    """Add the video to the library together with every other one waiting: several saved
    at the same time share one run of the importer."""
    with IMPORT_LOCK:
        with LOCK:
            videos, PENDING[:] = list(dict.fromkeys(PENDING)), []
        if video_id in videos:
            result = subprocess.run([sys.executable, str(SCRIPTS / "import_youtube_transcripts.py"),
                                     "--video=" + ",".join(videos)],  # "=": an id may start with "-"
                                    cwd=ROOT, capture_output=True, encoding="utf-8", errors="replace", timeout=600,
                                    env={**os.environ, "PYTHONUTF8": "1"})
            if result.returncode:
                IMPORT_ERRORS.update(dict.fromkeys(videos, (result.stderr or result.stdout).strip()[-400:]))
        else:  # another thread's run took it
            with LOCK:
                PENDING[:0] = videos
        error = IMPORT_ERRORS.pop(video_id, None)
    if error is not None:
        raise RuntimeError("A importação falhou: " + error)


def store(video_id, cues, title="", channel=""):
    """Write the [(seconds, text)] to its file and import it into the library."""
    verse_filter.require("\n".join(text for _, text in cues), "vídeo")
    title, channel = video_meta(video_id, {"title": title.strip(), "channel": channel.strip()})
    with LOCK:
        existing = list(TRANSCRIPTS_DIR.glob(f"*/*_{video_id}.txt")) if TRANSCRIPTS_DIR.is_dir() else []
        path = existing[0] if existing else TRANSCRIPTS_DIR / folder_name(channel) / f"{file_title(title)}_{video_id}.txt"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text("\n".join(f"{stamp(s)} {t}" for s, t in cues) + "\n", encoding="utf-8")
        PENDING.append(video_id)
    import_pending(video_id)
    item = next((v for v in read_json(CATALOG, {}).get("videos", []) if v.get("videoId") == video_id), None)
    skipped = read_json(SKIPPED, [])
    if video_id in skipped:
        skipped.remove(video_id)
        write_json(SKIPPED, skipped)
    return {"videoId": video_id, "title": title, "channel": channel, "cues": len(cues),
            "minutes": round(cues[-1][0] / 60), "file": str(path.relative_to(ROOT)),
            "item": item["id"] if item else None, "already": bool(existing)}
