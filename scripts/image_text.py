"""Reads the text written inside the pictures of a post (verse cards, quotes on a photo), with Tesseract.

Used by the Instagram and Facebook runners when a caption cites no verse: the text found in the first few
pictures is added to the caption, and the usual verse filter then decides if the post is kept.
Bounded on purpose: a few images per post, a time budget per post, small images skipped."""
import re
import shutil
import subprocess
import tempfile
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TESSDATA = ROOT / "data" / "tessdata"
MAX_IMAGES = 4  # pictures read per post
BUDGET = 25  # seconds per post, all pictures together
MAX_BYTES = 6_000_000
HOSTS = re.compile(r"(^|\.)(fbcdn\.net|cdninstagram\.com|instagram\.com|facebook\.com)$", re.I)
AGENT = "Mozilla/5.0 (X11; Linux x86_64) Chrome/120 Safari/537.36"


def available():
    return bool(shutil.which("tesseract"))


def languages():
    return "por+eng" if (TESSDATA / "por.traineddata").exists() and (TESSDATA / "eng.traineddata").exists() else "eng"


def _download(url, folder):
    parts = urllib.parse.urlsplit(url)
    if parts.scheme != "https" or not HOSTS.search(parts.hostname or ""):
        return None
    request = urllib.request.Request(url, headers={"User-Agent": AGENT})
    with urllib.request.urlopen(request, timeout=15) as response:
        data = response.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES or len(data) < 4000:  # nothing, or a tiny icon
        return None
    path = Path(folder) / ("img%d" % abs(hash(url)))
    path.write_bytes(data)
    return path


def read_image(path, deadline):
    env = None
    command = ["tesseract", str(path), "stdout", "-l", languages(), "--psm", "6"]
    if languages() != "eng":
        command += ["--tessdata-dir", str(TESSDATA)]
    left = max(3, deadline - time.time())
    try:
        result = subprocess.run(command, capture_output=True, text=True, timeout=left, encoding="utf-8", errors="replace", env=env)
    except subprocess.TimeoutExpired:
        return ""
    return re.sub(r"[ \t]+", " ", result.stdout or "").strip()


def text_of(urls, limit=MAX_IMAGES, budget=BUDGET):
    """The text found in the first `limit` pictures (joined), within about `budget` seconds. '' if nothing."""
    if not available():
        return ""
    deadline = time.time() + budget
    found = []
    with tempfile.TemporaryDirectory(prefix="ocr-") as folder:
        for url in list(dict.fromkeys(urls))[:limit]:
            if time.time() >= deadline:
                break
            try:
                path = _download(url, folder)
                if path:
                    text = read_image(path, deadline)
                    if len(re.findall(r"[A-Za-zÀ-ÿ]{3,}", text)) >= 3:  # not just noise
                        found.append(text)
            except Exception:  # noqa: BLE001  one bad picture must not stop the post
                continue
    return "\n\n".join(found)
