#!/usr/bin/env python3
"""Facebook posts for the library (importer/facebook.html), text only.

Facebook has no public API and does not let a program list a page, so, as with the Instagram bookmarks, the
text is read in the person's own browser (a bookmark on a post or on a page they have open, with their session)
and handed to the importer. Only posts that cite Bible verses are kept (verse_filter); each post is kept like the
other social networks' (instagram_capture.add_item): data/media/facebook/catalog.json, library collection
"Redes sociais", «Facebook · <page>».
"""
import re
import sys
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parent))

import download_media_transcripts as media  # noqa: E402
import instagram_capture as social  # noqa: E402
import verse_filter  # noqa: E402

PLATFORM = "facebook"
SITE = "https://www.facebook.com"
MIN_CHARS = 20
REJECTED = media.MEDIA_DIR / PLATFORM / "no-verses.json"
HOSTS = re.compile(r"^(?:www\.|m\.|web\.|mbasic\.)?facebook\.com$|^fb\.watch$", re.I)
POST_ID = (re.compile(r"/(?:posts|videos|reel|reels|watch|permalink)/(?:[^/?#]*/)?(pfbid[\w]+|\d{6,})"),
           re.compile(r"/(pfbid[\w]+)"))


def parse_url(url):
    """(kind, id, page name, canonical address) of a Facebook post, video or reel."""
    parts = urlsplit(str(url or "").strip())
    if not HOSTS.match(parts.hostname or ""):
        raise ValueError("O endereço não é do Facebook (facebook.com/…/posts/…, …/videos/…, …/reel/…).")
    query = parse_qs(parts.query)
    post = next((m.group(1) for rx in POST_ID for m in [rx.search(parts.path)] if m), None)
    post = post or (query.get("story_fbid") or query.get("fbid") or query.get("v") or [None])[0]
    if not post:
        raise ValueError("Não encontrei o número da publicação no endereço. Abra a publicação (não só a página) e tente outra vez.")
    segments = [s for s in parts.path.split("/") if s]
    page = segments[0] if segments and segments[0] not in ("posts", "videos", "reel", "reels", "watch", "permalink.php", "story.php", "photo", "photo.php") else ""
    kind = "reel" if re.search(r"/(reel|reels|videos|watch)/", parts.path) else "p"
    page = re.sub(r"[^A-Za-z0-9._-]", "", page)[:40] or "facebook"
    return kind, re.sub(r"[^A-Za-z0-9_-]", "", str(post))[:60], page, f"{SITE}{parts.path}" + (f"?{parts.query}" if "story_fbid" in parts.query or "fbid" in parts.query or parts.path.endswith("watch/") else "")


def cut_after_caption(text):
    """The post's own text ends at "Ver menos"/"See less"; what follows is the shared link's page (a lesson list, an article)."""
    return re.split(r"\s*(?:Ver menos|See less)\b", text, maxsplit=1, flags=re.I)[0].strip()


def clean_text(text):
    text = re.sub(r"\r\n?", "\n", str(text or "")).strip()
    text = cut_after_caption(text)
    text = re.sub(r"\s*(?:Ver mais|See more)\s*$", "", text, flags=re.I)
    return re.sub(r"[ \t]+", " ", text).strip()


def remember_rejected(shortcode, page, address, text):
    with social.LOCK:
        known = media.read_json(REJECTED, {})
        known[shortcode] = {"account": page, "url": address, "caption": text[:300]}
        media.write_json(REJECTED, known)


def save(request):
    """One post read in the browser: {url, text, author, date}."""
    kind, post_id, page, address = parse_url(request.get("url"))
    text = clean_text(request.get("text"))
    if len(text) < MIN_CHARS:
        raise ValueError("Não encontrei o texto desta publicação (pode ser só uma imagem ou um vídeo sem texto).")
    page = re.sub(r"[^\w .-]", "", str(request.get("author") or "")).strip()[:40] or page
    shortcode = post_id
    done = media.read_json(social.platform_files(PLATFORM)[1], {}).get("items", {}).get(shortcode)
    if done:
        return {"shortcode": shortcode, "account": page, "title": done.get("title"), "cues": 0, "item": None, "already": True}
    cues = media.untimed_cues(text, 0)
    title = re.sub(r"\s+", " ", text)[:80] or shortcode
    try:
        item = social.add_item(kind, shortcode, address, page, title, cues, social.read_language(text, ""),
                               str(request.get("date") or "")[:10], 0, True, platform=PLATFORM, name="Facebook", site=SITE)
    except verse_filter.NoVerses:
        remember_rejected(shortcode, page, address, text)
        raise
    return {"shortcode": shortcode, "account": page, "title": title, "cues": len(cues), "item": item}
