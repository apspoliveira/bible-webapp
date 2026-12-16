"""The lists of Instagram accounts and Facebook pages to import, like data/youtube/channels.txt.

data/instagram/accounts.txt and data/facebook/pages.txt hold one entry per line: «Name - address», only the address,
or only the account / page name; lines with # are comments. The importer pages show the lists with how much of each
is saved and run several entries at the same time (instagram_account.py / facebook_account.py).
"""
import json
import re
import threading
from pathlib import Path

import download_media_transcripts as media

ROOT = Path(__file__).resolve().parent.parent
FILES = {"instagram": ROOT / "data" / "instagram" / "accounts.txt", "facebook": ROOT / "data" / "facebook" / "pages.txt"}
HOME = {"instagram": "https://www.instagram.com/", "facebook": "https://www.facebook.com/"}
LOCK = threading.Lock()


def entry_of(platform, text):
    """{key, name, url} of what was typed or read («Name - address», an address or a name); None if it is not one."""
    text = str(text or "").strip()
    if not text or text.startswith("#"):
        return None
    name = ""
    if " - http" in text:
        name, text = text.split(" - http", 1)
        text = "http" + text
    host = platform + ".com"
    if re.match(r"^https?://", text, re.I):
        if host not in text.lower():
            return None
        found = re.search(host + r"/(?:groups/)?([A-Za-z0-9._-]+)", text, re.I)
        slug = found.group(1) if found else ""
        url = text
    else:
        slug = re.sub(r"[^A-Za-z0-9._-]", "", text.lstrip("@"))
        url = HOME[platform] + slug + ("/" if platform == "instagram" else "")
    if not slug or slug.lower() in ("p", "reel", "reels", "explore", "accounts", "groups", "profile.php"):
        return None
    return {"key": slug.lower(), "name": name.strip() or slug, "url": url}


def read(platform):
    path = FILES[platform]
    try:
        lines = path.read_text(encoding="utf-8").splitlines()
    except OSError:
        return []
    seen, out = set(), []
    for line in lines:
        entry = entry_of(platform, line)
        if entry and entry["key"] not in seen:
            seen.add(entry["key"])
            out.append(entry)
    return out


def add(platform, texts):
    """Append the new entries to the list file; returns the ones added."""
    with LOCK:
        known = {e["key"] for e in read(platform)}
        added = []
        for text in texts:
            entry = entry_of(platform, text)
            if entry and entry["key"] not in known:
                known.add(entry["key"])
                added.append(entry)
        if added:
            path = FILES[platform]
            path.parent.mkdir(parents=True, exist_ok=True)
            with path.open("a", encoding="utf-8") as handle:
                for entry in added:
                    handle.write("%s - %s\n" % (entry["name"], entry["url"]))
        return added


def saved_counts(platform):
    """How many items of each source (account / page) are saved, by lower-case source name."""
    catalog = media.read_json(media.MEDIA_DIR / platform / "catalog.json", {})
    counts = {}
    for item in catalog.get("items", {}).values():
        key = str(item.get("source") or "").lower()
        counts[key] = counts.get(key, 0) + 1
    return counts


def rejected_counts(platform):
    """Posts analysed and refused (no verses) for each page: together with the saved ones, what will be passed over."""
    path = ROOT / "data" / "media" / platform / "no-verses.json"
    try:
        items = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    counts = {}
    for item in items.values():
        name = str(item.get("account") or "").lower()
        counts[name] = counts.get(name, 0) + 1
    return counts


def listing(platform):
    counts = saved_counts(platform)
    refused = rejected_counts(platform)
    return [dict(entry, saved=counts.get(entry["key"], counts.get(entry["name"].lower(), 0)),
                 refused=refused.get(entry["key"].lower(), refused.get(entry["name"].lower(), 0))) for entry in read(platform)]
