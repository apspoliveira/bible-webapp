"""Saves the posts of whole Facebook pages and groups from the importer, on the server (text only).

Same as instagram_account.py (one runner for several pages, pauses, resumable, stops when asked), with another way
of listing: Facebook has no API, so a headless Chrome (scripts/facebook_scrape.mjs) opens the page with the session
of the person's own Firefox (the cookies are only read here and handed to that Chrome, never stored), scrolls it and
reads each post's text. Posts already saved or refused for having no verses are skipped.
"""
import json
import re
import subprocess
from pathlib import Path

import chrome_guard
import facebook_capture as capture
import instagram_account as base

SCRIPT = Path(__file__).resolve().parent / "facebook_scrape.mjs"
COOKIES = ("c_user", "xs")


def page_url(text):
    """The address to open for what was typed: a page name («IASDLisboaCentral») or a facebook.com address."""
    text = str(text or "").strip()
    if re.match(r"^https?://", text, re.I):
        return text if re.search(r"facebook\.com", text, re.I) else ""
    name = re.sub(r"[^A-Za-z0-9._-]", "", text.lstrip("@"))
    return "https://www.facebook.com/" + name if name else ""


def page_name(text):
    """A short name for the status list."""
    url = page_url(text)
    found = re.search(r"facebook\.com/(?:groups/)?([A-Za-z0-9._-]+)", url)
    return (found.group(1) if found else url)[:40]


def stop_process(process):
    """Asks the reader to stop (so that it closes its Chrome); only kills it if it does not."""
    if process.poll() is None:
        process.terminate()
    try:
        process.wait(timeout=10)
    except subprocess.TimeoutExpired:
        process.kill()
        process.wait()


def list_posts(account_or_url, limit, pause=4, runner=None):
    """Yields {url, text, author, date} for the newest posts of the page (the account is what page_name gave)."""
    url = page_url(account_or_url if account_or_url.startswith("http") else account_or_url)
    chrome_guard.sweep()
    cookies = base.firefox_cookies("facebook.com", COOKIES)
    process = subprocess.Popen(chrome_guard.limited(["node", str(SCRIPT), url, str(limit), str(pause)]), stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                               stderr=subprocess.DEVNULL, text=True, encoding="utf-8")
    process.stdin.write(json.dumps({"cookies": cookies, "known": sorted(FacebookRunner._known_posts())}))
    process.stdin.close()
    if runner is not None:
        runner.readers.add(process)
    try:
        for line in process.stdout:
            try:
                message = json.loads(line)
            except ValueError:
                continue
            if "error" in message:
                if re.search(r"início de sessão|verifica", message["error"], re.I):
                    raise base.LimitReached(message["error"])
                raise RuntimeError(message["error"])
            if "warning" in message and runner is not None:
                runner.warn(account_or_url, message["warning"])
            if "post" in message:
                if runner is not None and runner.stop_asked:
                    return
                yield {**message["post"], "author": page_name(account_or_url)}
    finally:
        stop_process(process)
        if runner is not None:
            runner.readers.discard(process)
        chrome_guard.sweep()


class FacebookRunner(base.Runner):
    """The pages are kept as typed (name or address) and shown by their short name."""

    max_posts = 100000  # «all» really is all
    max_parallel = 1  # each page read is a whole Chrome of several GB
    read_images = False  # only the text of the post (and of the pages it links to), never the pictures

    def __init__(self, **kwargs):
        self.readers = set()  # the reader processes running now
        super().__init__(lister=self._list, saver=capture.save, known=self._known_posts,
                         code_of=lambda url: capture.parse_url(url)[1], name_of=lambda text: page_url(text) or "", label="Facebook", **kwargs)

    def _sleep(self, seconds):
        """No pause between saves: the pace is the scroll's (facebook_scrape.mjs paces itself with self.pause)."""

    def stop(self):
        result = super().stop()
        for process in list(self.readers):
            if process.poll() is None:
                process.terminate()  # it closes its Chrome and the reading ends at once
        return result

    def remember(self, code, post):
        """A post without any usable text is not read again on the next import."""
        if not post.get("known"):
            capture.remember_rejected(code, str(post.get("author") or "facebook"), post.get("url"), str(post.get("text") or ""))

    def _list(self, address, limit):
        return list_posts(address, limit, pause=self.pause, runner=self)

    @staticmethod
    def _known_posts():
        done = set(capture.media.read_json(capture.social.platform_files(capture.PLATFORM)[1], {}).get("items", {}))
        return done | set(capture.media.read_json(capture.REJECTED, {}))


RUNNER = FacebookRunner()
