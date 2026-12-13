#!/usr/bin/env python3
"""Import the transcripts of a YouTube channel's videos into the study library.

Each video with captions (written by the channel, or YouTube's automatic
ones) becomes one item in data/study-books/<id>.json, listed in the local
catalogue data/study-books/youtube.json, served by serve.py at /youtube and
shown in study-library.html?collection=youtube. Bible references in the
transcript are indexed like in the other books, and every paragraph links
back to its moment in the video.

Videos are listed with yt-dlp (python -m pip install yt-dlp). Running again
only imports videos that are new; videos without captions are remembered in
data/youtube/<channel>/no-transcript.json and skipped (--retry-skipped
tries them again). A channel with many videos takes hours: the import can be
stopped at any time and resumed by running the same command.

With several channels (--channels) the import goes round them, --per-round
videos from each channel per round, so every channel fills up instead of
waiting for the first one to finish. YouTube limits how fast captions can be
read: there are --pause seconds between videos, and each time YouTube answers
"429 Too Many Requests" the pause grows (up to 3 min) and the import waits
--wait-on-limit minutes before continuing. With several channels, it moves to
the next channel and retries the limited one in the next round. Only one
import runs at a time (data/youtube/import.lock).

--whisper transcribes the audio on this computer with Whisper (faster-whisper,
python -m pip install faster-whisper "av<16") instead of reading YouTube's
captions: "quando-falhar" uses it for videos without captions and, while
YouTube refuses the captions (429), for every video; "sempre" uses it for all.
The original audio track is downloaded at its lowest quality to a temporary
folder and deleted after transcription. The catalogue entry records
"transcript": "legendas" or "whisper".
"""

import argparse
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import time
import unicodedata

from study_book_paths import book_path

HERE = Path(__file__).resolve().parent          # scripts/ (build_study_book.js lives here)
ROOT = HERE.parent                              # the app folder (data/ lives here)
OUTPUT_DIR = ROOT / "data" / "study-books"
CATALOG_PATH = OUTPUT_DIR / "youtube.json"
CACHE_DIR = ROOT / "data" / "youtube"
ID_PATTERN = re.compile(r"youtube-[a-z0-9]+(?:-[a-z0-9]+)*")
# transcripts from other platforms (import_youtube_transcripts.py, data/media/)
MEDIA_ID_PATTERN = re.compile(r"media-[a-z0-9]+(?:-[a-z0-9]+)*")
VIDEO_ID = re.compile(r"[A-Za-z0-9_-]{11}")
SUBTITLE_LANGUAGES = {"eng": ["en", "en-orig", "en-US", "en-GB"], "por": ["pt", "pt-BR", "pt-PT", "pt-orig"],
                      "spa": ["es", "es-419", "es-ES", "es-orig"]}
PARAGRAPH_SECONDS = 30
PAUSE_SECONDS = 20          # between videos; grows after each 429 (see main)
MAX_PAUSE_SECONDS = 180
LISTING_MAX_AGE = 7 * 24 * 3600
PERMANENT_ERROR = re.compile(r"video unavailable|is unavailable|private video|members[- ]only|been removed|terminated|"
                             r"confirm your age|age[- ]restricted|inappropriate|premieres? in|live event|copyright", re.I)
SECTION_SECONDS = 300
# Whisper (local transcription of the audio). mode: nao | quando-falhar | sempre
WHISPER = {"mode": "nao", "model_name": "base", "model": None, "max_seconds": 3 * 3600}
WHISPER_CODES = {"eng": "en", "por": "pt", "spa": "es"}
# The original audio track (dubbed videos have several), lowest bitrate: speech needs little.
AUDIO_FORMAT = "worstaudio[format_note*=original][protocol=https]/worstaudio[protocol=https]/worstaudio"
CAPTION_BLOCK_SECONDS = 30 * 60   # after a 429 on captions, use Whisper this long before trying captions again
captions_blocked_until = 0.0
RATE_LIMIT = re.compile(r"429|Too Many Requests|confirm you.re not a bot|Sign in to confirm")


def slugify(text):
    normalized = unicodedata.normalize("NFKD", text.casefold())
    normalized = "".join(char for char in normalized if not unicodedata.combining(char))
    return "-".join(re.findall(r"[a-z0-9]+", normalized))


def video_item_id(channel_slug, video_id, taken):
    base = f"youtube-{channel_slug}-{slugify(video_id.replace('_', '-')) or 'video'}"
    item_id, number = base, 2
    while item_id in taken:
        item_id, number = f"{base}-{number}", number + 1
    return item_id


def read_catalog():
    if not CATALOG_PATH.exists():
        return []
    with CATALOG_PATH.open(encoding="utf-8") as source:
        catalog = json.load(source)
    if not isinstance(catalog, dict) or catalog.get("version") != 1 or not isinstance(catalog.get("videos"), list):
        raise ValueError(f"Catálogo do YouTube inválido: {CATALOG_PATH}")
    seen = set()
    for video in catalog["videos"]:
        youtube = (isinstance(video, dict) and isinstance(video.get("id"), str) and ID_PATTERN.fullmatch(video["id"]) and
                   isinstance(video.get("videoId"), str) and VIDEO_ID.fullmatch(video["videoId"]))
        other = (isinstance(video, dict) and isinstance(video.get("id"), str) and MEDIA_ID_PATTERN.fullmatch(video["id"]) and
                 isinstance(video.get("platform"), str) and isinstance(video.get("url"), str))
        if (not (youtube or other) or video["id"] in seen or
                not isinstance(video.get("title"), str) or not isinstance(video.get("channel"), str) or
                video.get("language") not in ("eng", "por", "spa")):
            raise ValueError(f"Catálogo do YouTube inválido: {CATALOG_PATH}")
        seen.add(video["id"])
    return catalog["videos"]


def replace_file(temporary, path):
    """os.replace; on Windows it fails while another process is reading the file: try again."""
    for attempt in range(50):
        try:
            os.replace(temporary, path)
            return
        except PermissionError:
            if attempt == 49:
                raise
            time.sleep(0.1)


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(".json.tmp")
    with temporary.open("w", encoding="utf-8", newline="\n") as output:
        json.dump(data, output, ensure_ascii=False, indent=1)
    replace_file(temporary, path)


def paragraphs_from_json3(captions, paragraph_seconds=PARAGRAPH_SECONDS):
    """Caption events -> [{start: seconds, text}], about paragraph_seconds each.

    Automatic captions repeat no text but split it into many short events;
    a paragraph closes at a sentence end once it is long enough, or when it
    is twice as long as wanted.
    """
    pieces = []
    for event in captions.get("events", []):
        if "segs" not in event or "tStartMs" not in event:
            continue
        text = "".join(segment.get("utf8", "") for segment in event["segs"])
        text = re.sub(r"\s+", " ", text.replace("​", "")).strip()
        if text and not re.fullmatch(r"\[[^\]]*\]", text):
            pieces.append((event["tStartMs"] / 1000, text))
    return group_paragraphs(pieces, paragraph_seconds)


def group_paragraphs(pieces, paragraph_seconds=PARAGRAPH_SECONDS):
    """[(start seconds, text)] -> [{start, text}] paragraphs (see paragraphs_from_json3)."""
    paragraphs = []
    for start, text in pieces:
        if paragraphs:
            current = paragraphs[-1]
            length = start - current["start"]
            sentence_end = re.search(r"[.!?][\"'’”)]?$", current["text"]) is not None
            if length < paragraph_seconds or (length < 2 * paragraph_seconds and not sentence_end):
                current["text"] += " " + text
                continue
        paragraphs.append({"start": int(start), "text": text})
    return paragraphs


def list_videos(channel_url):
    import yt_dlp

    url = channel_url.rstrip("/")
    if not re.search(r"/(videos|streams|shorts|playlist)\b|[?&]list=", url):
        url += "/videos"
    with yt_dlp.YoutubeDL({"extract_flat": "in_playlist", "quiet": True, "no_warnings": True}) as ydl:
        info = ydl.extract_info(url, download=False)
    channel = info.get("channel") or info.get("uploader") or info.get("title") or "YouTube"
    videos = [{"videoId": entry["id"], "title": entry.get("title") or entry["id"],
               "duration": entry.get("duration")}
              for entry in info.get("entries") or [] if entry and VIDEO_ID.fullmatch(entry.get("id") or "")
              and entry.get("live_status") not in ("is_upcoming", "is_live")]
    return channel, videos


class RateLimited(Exception):
    pass


LANGUAGE_CODES = {"en": "eng", "pt": "por", "es": "spa"}


def caption_track(info, language):
    """(language, json3 url) of the best caption track, or None.

    language "auto" takes the video's own language: the one YouTube lists
    for it, or the automatic captions marked "-orig" (spoken language).
    Captions written by the channel are preferred to automatic ones.
    """
    manual = info.get("subtitles") or {}
    automatic = info.get("automatic_captions") or {}
    if language == "auto":
        spoken = (info.get("language") or "").split("-")[0].casefold()
        if spoken not in LANGUAGE_CODES:
            # Dubbed videos have one audio track per language; the original one is preferred.
            tracks = [(fmt.get("language_preference") or -1, fmt["language"]) for fmt in info.get("formats") or []
                      if fmt.get("language") and fmt.get("acodec") not in (None, "none")]
            if tracks:
                spoken = max(tracks)[1].split("-")[0].casefold()
        if spoken not in LANGUAGE_CODES:
            originals = [code.split("-")[0] for code in automatic if code.endswith("-orig")]
            spoken = originals[0] if len(originals) == 1 else ""
        if spoken not in LANGUAGE_CODES:
            codes = [code.split("-")[0] for code in manual if code.split("-")[0] in LANGUAGE_CODES]
            spoken = codes[0] if len(set(codes)) == 1 else ""
        if spoken not in LANGUAGE_CODES:
            return None
        language = LANGUAGE_CODES[spoken]
    for tracks in (manual, automatic):
        for code in SUBTITLE_LANGUAGES[language]:
            for track in tracks.get(code) or []:
                if track.get("ext") == "json3" and track.get("url"):
                    return language, track["url"]
    return None


def spoken_language(info):
    """'eng' / 'por' / 'spa' of the video's original audio, or None."""
    spoken = (info.get("language") or "").split("-")[0].casefold()
    if spoken not in LANGUAGE_CODES:
        tracks = [(fmt.get("language_preference") or -1, fmt["language"]) for fmt in info.get("formats") or []
                  if fmt.get("language") and fmt.get("acodec") not in (None, "none")]
        if tracks:
            spoken = max(tracks)[1].split("-")[0].casefold()
    return LANGUAGE_CODES.get(spoken)


def whisper_model():
    if WHISPER["model"] is None:
        from faster_whisper import WhisperModel
        WHISPER["model"] = WhisperModel(WHISPER["model_name"], device="cpu", compute_type="int8")
    return WHISPER["model"]


def transcribe_audio(video_id, info, language, folder):
    """Downloads the original audio into folder and transcribes it with Whisper.
    -> (language, paragraphs); paragraphs is [] if it is not pt/en/es speech."""
    import yt_dlp

    if (info.get("duration") or 0) > WHISPER["max_seconds"]:
        return language, []
    # yt-dlp's default player clients: the ones used for captions may list no audio.
    options = {"quiet": True, "no_warnings": True, "noprogress": True, "format": AUDIO_FORMAT,
               "outtmpl": str(Path(folder) / "audio.%(ext)s")}
    with yt_dlp.YoutubeDL(options) as ydl:
        info = ydl.extract_info(f"https://www.youtube.com/watch?v={video_id}", download=True)
    files = [path for path in Path(folder).iterdir() if path.name.startswith("audio.") and path.suffix != ".part"]
    if not files:
        return language, []
    known = language if language in WHISPER_CODES else spoken_language(info)
    segments, details = whisper_model().transcribe(str(files[0]), language=WHISPER_CODES.get(known),
                                                   vad_filter=True, beam_size=1)
    found = known or {code: name for name, code in WHISPER_CODES.items()}.get(details.language)
    if not found:
        return language, []
    pieces = [(segment.start, segment.text.strip()) for segment in segments if segment.text.strip()]
    return found, group_paragraphs(pieces)


def fetch_transcript(video_id, language, cache_dir=None):
    """(info, language, paragraphs, method); paragraphs is [] when there is no usable
    transcript, info is None (and language the error) when the video cannot be read;
    method is "legendas" (YouTube captions) or "whisper" (audio transcribed here)."""
    global captions_blocked_until
    import yt_dlp

    mode = WHISPER["mode"]
    with tempfile.TemporaryDirectory(prefix="youtube-audio-") as folder:
        options = {
            "skip_download": True,
            "quiet": True,
            "no_warnings": True,
            "noprogress": True,
            "extractor_args": {"youtube": {"player_client": ["android", "web"]}},
        }
        try:
            with yt_dlp.YoutubeDL(options) as ydl:
                info = ydl.extract_info(f"https://www.youtube.com/watch?v={video_id}", download=False, process=False)
                track = caption_track(info, language) if mode != "sempre" else None
                if track and (mode == "nao" or time.time() >= captions_blocked_until):
                    try:
                        with ydl.urlopen(track[1]) as response:
                            captions = json.loads(response.read().decode("utf-8"))
                        return info, track[0], paragraphs_from_json3(captions), "legendas"
                    except Exception as error:
                        if mode == "nao" or not RATE_LIMIT.search(str(error)):
                            raise
                        captions_blocked_until = time.time() + CAPTION_BLOCK_SECONDS
                        print(f"  legendas recusadas pelo YouTube (429): Whisper durante "
                              f"{CAPTION_BLOCK_SECONDS // 60} min", flush=True)
                if mode == "nao":
                    return info, language, [], None
                spoken, paragraphs = transcribe_audio(video_id, info, track[0] if track else language, folder)
                return info, spoken, paragraphs, "whisper"
        except Exception as error:  # yt-dlp raises its own network errors too
            if RATE_LIMIT.search(str(error)):
                raise RateLimited(str(error)) from error
            return None, str(error), [], None


def import_channel(channel_url, language, limit=None, retry_skipped=False):
    node = shutil.which("node")
    if not node:
        raise RuntimeError("Node.js não está disponível no PATH.")
    listing_path = CACHE_DIR / "listings" / (slugify(channel_url) + ".json")
    if listing_path.exists() and time.time() - listing_path.stat().st_mtime < LISTING_MAX_AGE:
        listing = json.loads(listing_path.read_text(encoding="utf-8"))
        channel, videos = listing["channel"], listing["videos"]
    else:
        channel, videos = list_videos(channel_url)
        write_json(listing_path, {"channel": channel, "videos": videos})
    channel_slug = slugify(channel) or "canal"
    print(f"{channel}: {len(videos)} vídeos no canal", flush=True)

    cache_dir = CACHE_DIR / channel_slug
    skipped_path = cache_dir / "no-transcript.json"
    skipped = {} if retry_skipped or not skipped_path.exists() else json.loads(skipped_path.read_text(encoding="utf-8"))
    if WHISPER["mode"] != "nao":   # without captions is no longer a reason to skip: Whisper hears the audio
        skipped = {key: reason for key, reason in skipped.items() if reason != "sem legendas pt/en/es"}
    catalog = read_catalog()
    imported_videos = {video["videoId"] for video in catalog if video.get("videoId")}
    taken = {video["id"] for video in catalog}
    pending = [video for video in videos if video["videoId"] not in imported_videos and video["videoId"] not in skipped]
    waiting = len(pending)
    if limit:
        pending = pending[:limit]
    import_channel.remaining = waiting - len(pending)   # left for a later round
    print(f"{len(imported_videos & {video['videoId'] for video in videos})} já importados, "
          f"{len(skipped)} sem transcrição, {len(pending)} por importar", flush=True)

    imported = 0
    for number, video in enumerate(pending, 1):
        try:
            info, video_language, paragraphs, method = fetch_transcript(video["videoId"], language)
        finally:
            time.sleep(PAUSE_SECONDS)
        if info is None and not PERMANENT_ERROR.search(video_language):
            print(f"[{number}/{len(pending)}] erro (tenta de novo na próxima execução): {video_language}", flush=True)
            continue
        if info is None or not paragraphs:
            skipped[video["videoId"]] = (video_language if info is None else
                                         "sem fala pt/en/es" if method == "whisper" else "sem legendas pt/en/es")
            write_json(skipped_path, skipped)
            print(f"[{number}/{len(pending)}] sem transcrição: {video['title']}", flush=True)
            continue
        title = info.get("title") or video["title"]
        item_id = video_item_id(channel_slug, video["videoId"], taken)
        output_path = book_path(item_id, {"channel": channel}, base=OUTPUT_DIR)
        if output_path.exists():
            raise FileExistsError(f"{output_path.name} já existe; não será substituído.")
        source = {"language": video_language, "videoId": video["videoId"], "paragraphs": paragraphs,
                  "sectionSeconds": SECTION_SECONDS}
        with tempfile.TemporaryDirectory(prefix="youtube-") as temporary_dir:
            source_path = Path(temporary_dir) / "transcript.json"
            source_path.write_text(json.dumps(source, ensure_ascii=False), encoding="utf-8")
            subprocess.run([node, str(HERE / "build_study_book.js"), "--transcript", item_id, str(source_path), title,
                            str(output_path)],
                           cwd=HERE, check=True, stdout=subprocess.DEVNULL)
        upload = info.get("upload_date") or ""
        entry = {
            "id": item_id, "title": title, "channel": channel, "language": video_language,
            "videoId": video["videoId"],
            "date": f"{upload[:4]}-{upload[4:6]}-{upload[6:8]}" if re.fullmatch(r"\d{8}", upload) else "",
            "duration": info.get("duration") or video.get("duration") or 0,
            "source": channel_url,
            "transcript": method,
        }
        catalog.append(entry)
        taken.add(item_id)
        write_json(CATALOG_PATH, {"version": 1, "videos": catalog})
        imported += 1
        print(f"[{number}/{len(pending)}] importado{' (Whisper)' if method == 'whisper' else ''}: {title}", flush=True)
    return imported


def read_channel_list(path):
    """Lines 'Name - https://www.youtube.com/@handle' (or just the URL); '#' starts a comment."""
    urls = []
    for line in Path(path).read_text(encoding="utf-8").splitlines():
        match = re.search(r"https?://(?:www\.)?youtube\.com/\S+", line.split("#", 1)[0])
        if match and match.group(0) not in urls:
            urls.append(match.group(0))
    return urls


def single_instance(wait=0):
    """Keeps an exclusive lock on data/youtube/import.lock while the import runs:
    two imports at once double the requests and overwrite each other's catalogue. Waits up to `wait` seconds for the other to end."""
    until = time.monotonic() + wait
    while True:
        try:
            return lock_import()
        except OSError:
            if time.monotonic() >= until:
                raise SystemExit("Já há uma importação do YouTube a correr (data/youtube/import.lock).")
            time.sleep(0.5)


def lock_import():
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    handle = open(CACHE_DIR / "import.lock", "a+")
    try:
        if os.name == "nt":
            import msvcrt
            handle.seek(0)
            msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl
            fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        handle.close()
        raise
    return handle


def main():
    global PAUSE_SECONDS
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("channel_urls", nargs="*", help="endereços de canais, ex.: https://www.youtube.com/@3abnaustraliaradio885")
    parser.add_argument("--channels", type=Path, help="ficheiro com um canal por linha («Nome - URL»)")
    parser.add_argument("--language", choices=["auto", "eng", "por", "spa"], default="auto",
                        help="idioma das legendas (predefinição: o idioma falado em cada vídeo, se for pt, en ou es)")
    parser.add_argument("--limit", type=int, help="importar no máximo este número de vídeos por canal nesta execução")
    parser.add_argument("--retry-skipped", action="store_true", help="tentar de novo os vídeos sem transcrição")
    parser.add_argument("--wait-on-limit", type=int, metavar="MINUTOS",
                        help="quando o YouTube limitar os pedidos, esperar estes minutos e continuar (em vez de terminar)")
    parser.add_argument("--pause", type=float, default=PAUSE_SECONDS, metavar="SEGUNDOS",
                        help=f"pausa entre vídeos (predefinição: {PAUSE_SECONDS}); aumenta sozinha após cada 429")
    parser.add_argument("--per-round", type=int, default=10, metavar="N",
                        help="com vários canais, importar N vídeos de cada canal por volta (predefinição: 10; 0 = canal inteiro)")
    parser.add_argument("--whisper", choices=["nao", "quando-falhar", "sempre"], default="nao",
                        help="transcrever o áudio neste computador com o Whisper: quando não há legendas ou o YouTube "
                             "as recusa (quando-falhar), ou sempre (predefinição: nao)")
    parser.add_argument("--whisper-model", default="base",
                        help="modelo do Whisper: tiny, base (predefinição), small… (maior = melhor e mais lento)")
    parser.add_argument("--whisper-max-minutes", type=int, default=180,
                        help="não transcrever vídeos mais longos do que isto (predefinição: 180)")
    args = parser.parse_args()
    WHISPER.update(mode=args.whisper, model_name=args.whisper_model, max_seconds=args.whisper_max_minutes * 60)
    urls = list(args.channel_urls) + (read_channel_list(args.channels) if args.channels else [])
    if not urls:
        parser.error("Indique pelo menos um canal ou --channels <ficheiro>.")
    lock = single_instance()
    PAUSE_SECONDS = args.pause
    per_round = args.per_round if len(urls) > 1 and args.per_round > 0 else None
    limit = min(filter(None, [args.limit, per_round]), default=None)
    total = 0
    try:
        while True:
            round_total, index, finished = 0, 0, True
            while index < len(urls):
                url = urls[index]
                try:
                    try:
                        imported = import_channel(url, args.language, limit, args.retry_skipped)
                    except RateLimited:
                        raise
                    except Exception as error:
                        if re.search(r"429|Too Many Requests|confirm you.re not a bot", str(error)):
                            raise RateLimited(str(error)) from error
                        raise
                    round_total += imported
                    if per_round and import_channel.remaining > 0:
                        finished = False          # the channel still has videos for the next round
                except RateLimited as error:
                    PAUSE_SECONDS = min(MAX_PAUSE_SECONDS, PAUSE_SECONDS * 1.5)
                    if not args.wait_on_limit:
                        print(f"O YouTube limitou os pedidos ({error}). Volte a executar mais tarde para continuar.")
                        return
                    print(f"O YouTube limitou os pedidos; nova tentativa daqui a {args.wait_on_limit} min "
                          f"(pausa entre vídeos: {PAUSE_SECONDS:.0f} s).", flush=True)
                    time.sleep(args.wait_on_limit * 60)
                    if per_round and not args.limit:
                        finished = False
                        index += 1
                    continue
                except Exception as error:  # one broken channel must not stop the others
                    if isinstance(error, ImportError):
                        raise
                    print(f"! {url}: {error}", flush=True)
                index += 1
            total += round_total
            if finished or not per_round or args.limit:
                break
            print(f"Volta concluída: {round_total} vídeo(s); a começar outra volta pelos canais.", flush=True)
    except ImportError:
        parser.error("Instale o yt-dlp: python -m pip install yt-dlp")
    finally:
        lock.close()
    print(f"{total} vídeo(s) importado(s).")


if __name__ == "__main__":
    main()
