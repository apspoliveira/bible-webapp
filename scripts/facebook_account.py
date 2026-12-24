"""Saves the posts of whole Facebook pages and groups from the importer, on the server (text only).

Same as instagram_account.py (one runner for several pages, pauses, resumable, stops when asked), with another way
of listing: Facebook has no API, so a headless Chrome (scripts/facebook_scrape.mjs) opens the page with the session
of the person's own Firefox (the cookies are only read here and handed to that Chrome, never stored), scrolls it and
reads each post's text. Posts already saved or refused for having no verses are skipped.
"""
import json
import os
import re
import subprocess
import threading
import time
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


PROGRESS = capture.REJECTED.parent / "progress.json"  # how far back each page has been read


def note_progress(page, **change):
    with PROGRESS_LOCK:  # several pages may be read at once
        data = capture.media.read_json(PROGRESS, {})
        data[page] = {**data.get(page, {}), **change}
        capture.media.write_json(PROGRESS, data)


# Any number of pages may be asked for at once; how many are really open is decided by the free memory.
PROGRESS_LOCK, ADMISSION = threading.Lock(), threading.Lock()
RESERVE_MB, READER_MB = 2000, 3000  # left free for the rest of the computer; what one reader grows to
SPACING = 15  # seconds between two starts, so that the one before has taken its memory before the next is counted
_last_start = [0.0]


def available_mb():
    try:
        return int(re.search(r"MemAvailable:\s+(\d+)", Path("/proc/meminfo").read_text()).group(1)) // 1024
    except (OSError, AttributeError):
        return RESERVE_MB + READER_MB


def room_for_reader(running, free, since_last):
    """True when one more page can be opened. The first one always starts (it waits for memory by itself)."""
    if not running:
        return True
    return running < max(1, (os.cpu_count() or 4) // 2) and since_last >= SPACING and free >= RESERVE_MB + READER_MB


def wait_reason(running, free, since_last):
    """Why the next page has to wait, for the status line."""
    if running >= max(1, (os.cpu_count() or 4) // 2):
        return f"na fila: {running} páginas a ler (máximo)"
    if since_last < SPACING:
        return f"na fila: a abrir a próxima página em {int(SPACING - since_last) + 1} s"
    return f"à espera de memória livre ({free} MB livres, precisa de {RESERVE_MB + READER_MB} MB)"


def start_reader(command, runner, account):
    """Starts the reader when there is room for it; None if a stop was asked while waiting."""
    while True:
        with ADMISSION:
            if runner is not None and runner.stop_asked:
                return None
            running = 0 if runner is None else sum(p.poll() is None for p in runner.readers)
            free, since_last = available_mb(), time.time() - _last_start[0]
            if room_for_reader(running, free, since_last):
                process = subprocess.Popen(command, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                                           text=True, encoding="utf-8")
                _last_start[0] = time.time()
                if runner is not None:
                    runner.readers.add(process)
                    runner.note(account, "a abrir a página…")
                return process
        runner.note(account, wait_reason(running, free, since_last))
        time.sleep(2)


def list_posts(account_or_url, limit, pause=4, runner=None):
    """Yields {url, text, author, date} for the newest posts of the page (the account is what page_name gave)."""
    url = page_url(account_or_url if account_or_url.startswith("http") else account_or_url)
    chrome_guard.sweep()
    cookies = base.firefox_cookies("facebook.com", COOKIES)
    process = start_reader(chrome_guard.limited(["node", str(SCRIPT), url, str(limit), str(pause)]), runner, account_or_url)
    if process is None:
        return
    page = page_name(account_or_url)
    before = capture.media.read_json(PROGRESS, {}).get(page, {})
    process.stdin.write(json.dumps({"cookies": cookies, "known": sorted(FacebookRunner._known_posts()),
                                    "resume": before.get("oldest", ""), "finished": bool(before.get("finished"))}))
    process.stdin.close()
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
            if message.get("reached"):  # the posts above it have all been handed over
                note_progress(page, oldest=min(message["reached"], capture.media.read_json(PROGRESS, {}).get(page, {}).get("oldest") or "9999"))
            if message.get("finished"):
                note_progress(page, finished=True)
            if "post" in message:
                if runner is not None and runner.stop_asked:
                    return
                yield {**message["post"], "author": page_name(account_or_url)}
    finally:
        stop_process(process)
        if runner is not None:
            with ADMISSION:
                runner.readers.discard(process)
        chrome_guard.sweep()


class FacebookRunner(base.Runner):
    """The pages are kept as typed (name or address) and shown by their short name."""

    max_posts = 100000  # «all» really is all
    max_parallel = 12  # more readers than this starve the importer (one process, one GIL): status stops answering
    read_images = False  # only the text of the post (and of the pages it links to), never the pictures

    def __init__(self, **kwargs):
        self.readers = set()  # the reader processes running now
        super().__init__(lister=self._list, saver=capture.save, known=self._known_posts,
                         code_of=lambda url: capture.parse_url(url)[1], name_of=lambda text: page_url(text) or "", label="Facebook", **kwargs)

    def _sleep(self, seconds):
        """No pause between saves: the pace is the scroll's (facebook_scrape.mjs paces itself with self.pause)."""

    def note(self, address, text):
        with self.lock:
            for name, state in self.accounts.items():
                if name in (address, self.name_of(address)):
                    state["note"] = text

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
