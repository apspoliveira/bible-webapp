#!/usr/bin/env python3
"""Transcripts copied by hand from YouTube's "Show transcript" panel
(transcricoes.html): no automated access to YouTube.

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
import re
import subprocess
import sys
import threading
import time
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent
ROOT = SCRIPTS.parent
YOUTUBE_DIR = ROOT / "data" / "youtube"
LISTINGS_DIR = YOUTUBE_DIR / "listings"
TRANSCRIPTS_DIR = YOUTUBE_DIR / "transcripts"
CATALOG = ROOT / "data" / "study-books" / "youtube.json"
SKIPPED = YOUTUBE_DIR / "manual-skipped.json"
PLAYLIST_CACHE = YOUTUBE_DIR / "playlist-cache"
PLAYLISTS_STATE = YOUTUBE_DIR / "playlists-state.json"
VIDEO_ID = re.compile(r"^[A-Za-z0-9_-]{11}$")
TIME = re.compile(r"^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})$")
INLINE = re.compile(r"^\[?(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\]?\s+(.+)$")
NOTE = re.compile(r"^\[[^\]]{1,40}\]$")          # [Música], [Applause]…
# the screen-reader label YouTube puts next to each time ("1 minuto e 5 segundos", "2 hours, 1 minute, 5 seconds")
SPOKEN_TIME = re.compile(r"^(?:\d+\s+(?:horas?|hours?|minutos?|minutes?|segundos?|seconds?)\s*(?:,|e|and)?\s*)+", re.I)
LOCK = threading.Lock()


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
    return done, set(read_json(SKIPPED, []))


# ------------------------------------------------------------------ sources

def sources():
    """The channel listings and the playlists that youtube_playlists.py made."""
    out = []
    for path in sorted(LISTINGS_DIR.glob("*.json")):
        listing = read_json(path, {})
        out.append({"id": "listing:" + path.stem, "name": listing.get("channel") or path.stem,
                    "count": len(listing.get("videos") or []), "kind": "listing"})
    for key, entry in sorted(read_json(PLAYLISTS_STATE, {}).items()):
        if entry.get("playlistId"):
            out.append({"id": "playlist:" + entry["playlistId"], "name": "Playlist · " + entry.get("title", key),
                        "kind": "playlist"})
    return out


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


def queue(source, limit=30, min_seconds=0, contains="", exclude="", order="", show=""):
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
                and (not wanted or wanted in title) and not any(w in title for w in words))
    if show == "done":  # the ones already transcribed, to read them next to the player
        waiting = [v for v in videos if v["videoId"] in done and keep(v)]
        limit = max(limit, 200)
    else:
        waiting = [v for v in videos if v["videoId"] not in done and v["videoId"] not in skipped and keep(v)]
    if order != "channel":  # longest first, unless the channel's own order is asked for
        waiting.sort(key=lambda v: -(v.get("duration") or 0))
    return {"total": len(videos), "done": sum(v["videoId"] in done for v in videos),
            "skipped": sum(v["videoId"] in skipped for v in videos), "waiting": len(waiting),
            "next": waiting[:limit]}


CUE_LINE = re.compile(r"^\[(?:(\d+):)?(\d+):(\d+)\]\s*(.*)$")


def transcript(video_id):
    """[[seconds, text]] of a saved transcript (data/youtube/transcripts/), or None."""
    if not VIDEO_ID.match(video_id or "") or not TRANSCRIPTS_DIR.is_dir():
        raise ValueError("Vídeo inválido.")
    for path in TRANSCRIPTS_DIR.glob(f"*/*_{video_id}.txt"):
        cues = []
        for line in path.read_text(encoding="utf-8").splitlines():
            match = CUE_LINE.match(line.strip())
            if match and match.group(4).strip():
                cues.append([int(match.group(1) or 0) * 3600 + int(match.group(2)) * 60 + int(match.group(3)),
                             match.group(4).strip()])
        item = next((v for v in read_json(CATALOG, {}).get("videos", []) if v.get("videoId") == video_id), None)
        return {"cues": cues, "item": item["id"] if item else None}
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
    title, channel = video_meta(video_id, {"title": title.strip(), "channel": channel.strip()})
    with LOCK:
        existing = list(TRANSCRIPTS_DIR.glob(f"*/*_{video_id}.txt")) if TRANSCRIPTS_DIR.is_dir() else []
        path = existing[0] if existing else TRANSCRIPTS_DIR / folder_name(channel) / f"{file_title(title)}_{video_id}.txt"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text("\n".join(f"{stamp(s)} {t}" for s, t in cues) + "\n", encoding="utf-8")
        result = subprocess.run([sys.executable, str(SCRIPTS / "import_youtube_transcripts.py"), "--video", video_id],
                                cwd=ROOT, capture_output=True, text=True, timeout=600)
    if result.returncode:
        raise RuntimeError("A importação falhou: " + (result.stderr or result.stdout).strip()[-400:])
    item = next((v for v in read_json(CATALOG, {}).get("videos", []) if v.get("videoId") == video_id), None)
    skipped = read_json(SKIPPED, [])
    if video_id in skipped:
        skipped.remove(video_id)
        write_json(SKIPPED, skipped)
    return {"videoId": video_id, "title": title, "channel": channel, "cues": len(cues),
            "minutes": round(cues[-1][0] / 60), "file": str(path.relative_to(ROOT)),
            "item": item["id"] if item else None, "already": bool(existing)}
