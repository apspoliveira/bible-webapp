#!/usr/bin/env python3
"""Posts and reels of Instagram for the library (importer/instagram.html).

Instagram has no captions and no public API: the text of a post is its caption, and what is
said in a reel is only in the sound. Two ways in, both from the person's own session:
  * save(): the caption read by the bookmark in the person's browser (the page they have open);
  * transcribe(): the sound of the reel, downloaded with yt-dlp (optionally with the cookies of
    the person's Firefox) and transcribed locally with Whisper; the caption is added.
Only what cites Bible verses is kept (verse_filter). Each post is kept like the other
platforms' (download_media_transcripts.py): data/media/instagram/catalog.json and
transcripts/<account>/…, then import_youtube_transcripts.py --platform instagram puts it in the
library (study-library.html?collection=youtube) as "Instagram · <account>".
"""

import re
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import download_media_transcripts as media  # noqa: E402
import verse_filter  # noqa: E402

ROOT = media.ROOT
PLATFORM_DIR = media.MEDIA_DIR / "instagram"
CATALOG = PLATFORM_DIR / "catalog.json"
LIBRARY_CATALOG = ROOT / "data" / "study-books" / "youtube.json"
MODEL_DIR = ROOT / "data" / "models" / "whisper"
POST = re.compile(r"instagram\.com/(?:[A-Za-z0-9._]+/)?(p|reel|reels|tv)/([A-Za-z0-9_-]{5,20})")
LANGUAGES = {"por": "pt", "eng": "en", "spa": "es"}
LOCK = threading.Lock()
MODEL = {"model": None}
MIN_CHARS = 20


def parse_url(url):
    """(kind, shortcode, canonical address) of a post or reel."""
    found = POST.search(str(url or ""))
    if not found:
        raise ValueError("O endereço não é de uma publicação ou reel do Instagram (…/p/…, …/reel/…).")
    kind = "p" if found.group(1) == "p" else "reel" if found.group(1) in ("reel", "reels") else "tv"
    return kind, found.group(2), f"https://www.instagram.com/{kind}/{found.group(2)}/"


def account_of(url, author):
    name = re.sub(r"[^A-Za-z0-9._]", "", str(author or "").lstrip("@"))
    if name:
        return name[:40]
    first = re.search(r"instagram\.com/([A-Za-z0-9._]+)/(?:p|reel|reels|tv)/", str(url or ""))
    return first.group(1) if first else "instagram"


# the meta description reads '27 likes, 0 comments - user a December 2, 2026: "caption"' (the word before the date
# follows the language of the page: on, a, em…); the caption may be cut off at the end
PREFIX = re.compile(r'^(?:[\d.,KkMm]+\s+\S+,\s+[\d.,KkMm]+\s+\S+\s+-\s+)?[A-Za-z0-9._]{1,40}\s+\S{1,4}\s+[^:"“\n]{3,40}\d{4}:\s*', re.S)


def clean_caption(text):
    """The caption alone."""
    text = re.sub(r"\r\n?", "\n", str(text or "")).strip()
    found = PREFIX.match(text)
    if found:
        text = text[found.end():].strip()
        text = re.sub(r'^["“]+', "", text)
        text = re.sub(r'["”]+\.?$', "", text).strip()
    return re.sub(r"[ \t]+", " ", text)


def read_language(text, wanted=""):
    if wanted in LANGUAGES:
        return wanted
    sample = " " + re.sub(r"[^a-záàâãçéêíóôõúü ]", " ", text.lower()) + " "
    scores = {"por": sum(sample.count(w) for w in (" não ", " uma ", " você ", " são ", " está ", " com ", " para ", " que ")),
              "spa": sum(sample.count(w) for w in (" los ", " las ", " una ", " está ", " con ", " para ", " que ", " del ")),
              "eng": sum(sample.count(w) for w in (" the ", " and ", " you ", " is ", " with ", " for ", " that ", " of "))}
    return max(scores, key=scores.get)


def platform_files(platform):
    folder = media.MEDIA_DIR / platform
    return folder, folder / "catalog.json"


def add_item(kind, shortcode, address, account, title, cues, language, date, duration, approximate,
             platform="instagram", name="Instagram", site="https://www.instagram.com"):
    """Keep the cues and put the post in the library; returns the library item's id.
    (whatsapp_capture.py keeps conversations the same way, with its own platform.)"""
    text = "\n".join(line for _, line in cues)
    verse_filter.require(text, "post" if kind == "p" else "reel")
    with LOCK:
        folder, catalog_path = platform_files(platform)
        catalog = media.read_json(catalog_path, {"platform": platform, "name": name, "url": site, "items": {}})
        previous = catalog["items"].get(shortcode) or {}
        title = previous.get("title") or title
        path = media.save_transcript(folder, account, title, shortcode, cues)
        catalog["items"][shortcode] = {
            "title": title, "source": account, "language": language, "date": date or previous.get("date") or "",
            "duration": duration or previous.get("duration") or (cues[-1][0] if cues else 0), "url": address,
            "media": "", "mediaType": "video" if kind != "p" else "audio", "transcript": path, "speakers": [],
            **({"approximateTiming": True} if approximate else {})}
        media.write_json(catalog_path, catalog)
    return import_library(shortcode, platform)


def import_library(shortcode, platform="instagram"):
    import manual_transcripts
    with manual_transcripts.IMPORT_LOCK:
        forget(shortcode, platform)  # a post saved again (caption, then the sound) is rebuilt
        result = subprocess.run([sys.executable, str(Path(__file__).resolve().parent / "import_youtube_transcripts.py"),
                                 "--platform=" + platform, "--wait=120"], cwd=ROOT, capture_output=True,
                                encoding="utf-8", errors="replace", timeout=900)
    if result.returncode:
        raise RuntimeError("A importação falhou: " + (result.stderr or result.stdout).strip()[-400:])
    found = next((v for v in media.read_json(LIBRARY_CATALOG, {}).get("videos", [])
                  if v.get("platform") == platform and str(v.get("mediaId")) == shortcode), None)
    return found["id"] if found else None


def forget(shortcode, platform="instagram"):
    """Remove the post from the library catalogue (and its book) so that it is imported again."""
    from study_book_paths import book_path
    import import_youtube_channel as youtube
    try:  # the other imports keep the catalogue in memory and write it back: edit it while holding their lock
        lock = youtube.single_instance(wait=300)
    except SystemExit:
        raise RuntimeError("Há uma importação do YouTube a correr; tente daqui a pouco.") from None
    try:
        data = media.read_json(LIBRARY_CATALOG, None)
        if not isinstance(data, dict):
            return
        kept, removed = [], []
        for video in data.get("videos", []):
            (removed if video.get("platform") == platform and str(video.get("mediaId")) == shortcode else kept).append(video)
        if removed:
            for video in removed:
                book_path(video["id"], video, ROOT / "data" / "study-books").unlink(missing_ok=True)
            media.write_json(LIBRARY_CATALOG, {**data, "videos": kept})
    finally:
        lock.close()


def save(request):
    """The caption read in the person's browser: {url, caption, author, date, language}."""
    kind, shortcode, address = parse_url(request.get("url"))
    caption = clean_caption(request.get("caption"))
    if len(caption) < MIN_CHARS:
        raise ValueError("Não encontrei a legenda deste post. Abra o post (não só o perfil) e tente outra vez, "
                         "ou cole a legenda na página.")
    account = account_of(request.get("url"), request.get("author"))
    done = media.read_json(CATALOG, {}).get("items", {}).get(shortcode)
    if done and not done.get("approximateTiming"):  # the sound was transcribed already: it has the caption too
        return {"shortcode": shortcode, "account": account, "title": done.get("title"), "cues": 0, "kind": kind,
                "item": None, "already": True}
    cues = media.untimed_cues(caption, request.get("duration") or 0)
    language = read_language(caption, str(request.get("language") or ""))
    title = re.sub(r"\s+", " ", caption).strip()[:80] or shortcode
    try:
        item = add_item(kind, shortcode, address, account, title, cues, language,
                        str(request.get("date") or "")[:10], 0, True)
    except verse_filter.NoVerses:
        remember_rejected(shortcode, account, address, caption)
        raise
    return {"shortcode": shortcode, "account": account, "title": title, "cues": len(cues), "item": item, "kind": kind}


REJECTED = media.MEDIA_DIR / "instagram" / "no-verses.json"


def remember_rejected(shortcode, account, address, caption):
    """Posts that cite no verse are not kept, but the start of their caption is noted here so that a wrong
    refusal can be seen (and the references the filter does not understand can be taught to it)."""
    with LOCK:
        known = media.read_json(REJECTED, {})
        known[shortcode] = {"account": account, "url": address, "caption": caption[:300]}
        media.write_json(REJECTED, known)


def whisper_model():
    if MODEL["model"] is None:
        from faster_whisper import WhisperModel
        MODEL["model"] = WhisperModel("small", device="cpu", compute_type="int8", download_root=str(MODEL_DIR), cpu_threads=4)
    return MODEL["model"]


def transcribe(request):
    """The sound of a post or reel, transcribed locally, with its caption: {url, language, cookies}.
    cookies = "firefox" uses the person's Firefox session (Instagram asks for a login)."""
    kind, shortcode, address = parse_url(request.get("url"))
    try:
        import yt_dlp
    except ImportError:
        raise RuntimeError("Falta o yt-dlp neste computador.") from None
    options = {"quiet": True, "no_warnings": True, "noprogress": True, "socket_timeout": 30,
               "format": "bestaudio/best", "noplaylist": True}
    if request.get("cookies") == "firefox":
        options["cookiesfrombrowser"] = ("firefox",)
    with tempfile.TemporaryDirectory(prefix="instagram-") as folder:
        options["outtmpl"] = str(Path(folder) / "%(id)s.%(ext)s")
        try:
            with yt_dlp.YoutubeDL(options) as ydl:
                info = ydl.extract_info(address, download=True)
        except Exception as error:  # yt-dlp raises its own errors
            text = str(error)
            if re.search(r"login|cookies|rate.?limit|429|empty media", text, re.I):
                raise RuntimeError("O Instagram pede a sessão: marque «Usar a sessão do Firefox» "
                                   "(com o Instagram aberto e iniciado no Firefox) e tente outra vez.") from error
            raise RuntimeError("Não foi possível descarregar o áudio: " + text[:200]) from error
        files = [path for path in Path(folder).iterdir() if path.is_file()]
        if not files:
            raise RuntimeError("O Instagram não devolveu o áudio deste post (pode ser só uma imagem).")
        wanted = LANGUAGES.get(str(request.get("language") or ""))
        segments, detected = whisper_model().transcribe(str(files[0]), language=wanted, vad_filter=True, beam_size=1,
                                                        condition_on_previous_text=False)
        speech = [(int(segment.start), segment.text.strip()) for segment in segments if segment.text.strip()]
    caption = clean_caption(info.get("description") or "")
    cues = speech[:]
    if len(caption) >= MIN_CHARS:  # the caption after what is said
        end = (speech[-1][0] + 1) if speech else 0
        cues += [(end, line) for line in re.split(r"\n+", caption) if line.strip()]
    if not cues:
        raise ValueError("Não encontrei fala nem legenda neste post.")
    text = " ".join(line for _, line in cues)
    code = {"pt": "por", "en": "eng", "es": "spa"}.get(getattr(detected, "language", "") or "")
    language = code or read_language(text)
    account = account_of(address, info.get("uploader") or info.get("channel") or info.get("uploader_id"))
    title = re.sub(r"\s+", " ", caption or (speech[0][1] if speech else "")).strip()[:80] or shortcode
    date = str(info.get("upload_date") or "")
    date = f"{date[:4]}-{date[4:6]}-{date[6:8]}" if len(date) == 8 else ""
    item = add_item(kind, shortcode, address, account, title, cues, language, date,
                    int(info.get("duration") or 0), False)
    return {"shortcode": shortcode, "account": account, "title": title, "cues": len(cues), "item": item,
            "kind": kind, "spoken": len(speech)}
