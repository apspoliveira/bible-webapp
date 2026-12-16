"""Saves the captions of a whole Instagram account from the importer, on the server (text only).

Same idea as the YouTube channels and the article sites: the person gives the accounts, the server
lists the posts (newest first), reads each caption and keeps the ones that cite Bible verses
(instagram_capture.save). No bookmark is needed. Instagram has no public listing, so the posts are
listed with instaloader using the session of the person's own Firefox (the cookies are only read
here, never stored). A pause between posts keeps the pace of a person. Every selected account is read to
its oldest post: when Instagram asks to slow down the run waits and goes on by itself, and the place reached
in each account is kept (data/media/instagram/progress.json) so that a later run continues from there.
Posts already saved or already refused for having no verses are skipped.
"""
import functools
import json
import random
import shutil
import sqlite3
import tempfile
import threading
import time
from pathlib import Path

import image_text
import link_text
import instagram_capture as capture
import verse_filter

MAX_POSTS = 100000  # «all» really is all
MAX_PARALLEL = 100  # as many as selected (they share one session: more accounts, more chance of being told to wait)
STAGGER = 5  # seconds between the starts of two accounts
KNOWN_STREAK = 24  # this many posts already analysed in a row: the newer part of the account is read
MAX_REFUSALS = 6  # waits of 1, 2, 4… up to 30 minutes with nothing read in between, then give up
STOP_AFTER_ERRORS = 5


class LimitReached(Exception):
    """Instagram asked to slow down (retry: waiting helps) or to log in again."""

    def __init__(self, message="", retry=False):
        super().__init__(message)
        self.retry = retry


PROGRESS = capture.media.MEDIA_DIR / "instagram" / "progress.json"
PROGRESS_LOCK = threading.Lock()


def load_progress():
    return capture.media.read_json(PROGRESS, {})


def note_progress(account, entry):
    """{"cursor": the listing's frozen iterator} while an account is half read, {"finished": True} once all was read."""
    with PROGRESS_LOCK:
        data = load_progress()
        data[account] = entry
        PROGRESS.parent.mkdir(parents=True, exist_ok=True)
        temporary = PROGRESS.with_suffix(".tmp")
        temporary.write_text(json.dumps(data), encoding="utf-8")
        temporary.replace(PROGRESS)


def walk(account, limit, posts, thaw, known):
    """The posts of an account from the newest; once only analysed ones show up, goes on from the place reached before.
    `posts()` makes a new listing; `thaw(listing, cursor)` moves it to a saved place (False if it no longer can)."""
    memo = load_progress().get(account, {})
    listing, jumped, streak, count = posts(), False, 0, 0
    while count < limit:
        post = next(listing, None)
        if post is None:
            note_progress(account, {"finished": True})
            return
        count += 1
        streak = streak + 1 if post.shortcode in known else 0
        yield post
        # the newer posts, read first, must not overwrite a deeper place still to continue from
        if not memo.get("finished") and (jumped or not memo.get("cursor")) and hasattr(listing, "freeze"):
            note_progress(account, {"cursor": listing.freeze()._asdict()})
        if streak >= KNOWN_STREAK:
            if memo.get("finished"):
                return
            if memo.get("cursor") and not jumped:
                deeper = posts()
                if thaw(deeper, memo["cursor"]):
                    listing = deeper
                jumped, streak = True, 0


def firefox_cookies(host="instagram.com", needed=("sessionid",)):
    """The cookies of `host` from the newest Firefox profile that has the `needed` ones."""
    home = Path.home()
    files = []
    for base in (home / ".mozilla" / "firefox", home / "snap" / "firefox" / "common" / ".mozilla" / "firefox"):
        files += list(base.glob("*/cookies.sqlite"))
    for path in sorted(files, key=lambda p: p.stat().st_mtime, reverse=True):
        with tempfile.TemporaryDirectory(prefix="ig-cookies-") as folder:
            copy = Path(folder) / "cookies.sqlite"
            shutil.copy(path, copy)  # Firefox keeps the original locked
            wal = path.with_name(path.name + "-wal")  # recent cookies are still in the write-ahead log
            if wal.exists():
                shutil.copy(wal, copy.with_name(copy.name + "-wal"))
            try:
                rows = sqlite3.connect(str(copy)).execute(
                    "SELECT name, value FROM moz_cookies WHERE host LIKE ?", ("%" + host,)).fetchall()
            except sqlite3.Error:
                continue
        cookies = dict(rows)
        if all(cookies.get(name) for name in needed):
            return cookies
    raise RuntimeError("Não encontrei a sessão de %s no Firefox: abra o site no Firefox, inicie sessão e tente outra vez." % host.split(".")[0].capitalize())


def list_posts(account, limit, stopped=lambda: False):
    """Yields {url, caption, author, date} for the posts of the account, newest first."""
    try:
        import instaloader
        from instaloader.nodeiterator import FrozenNodeIterator
    except ImportError:
        raise RuntimeError("Falta o instaloader neste computador (.venv/bin/pip install instaloader).") from None

    class Pace(instaloader.RateController):
        def sleep(self, secs):  # instaloader's own waits end at once when the run is stopped
            end = time.time() + secs
            while time.time() < end:
                if stopped():
                    raise LimitReached("parado")
                time.sleep(min(0.5, max(0.0, end - time.time())))

    loader = instaloader.Instaloader(quiet=True, download_pictures=False, download_videos=False, download_video_thumbnails=False,
                                     download_geotags=False, download_comments=False, save_metadata=False, max_connection_attempts=1,
                                     rate_controller=Pace)
    loader.context._session.cookies.update(firefox_cookies())  # noqa: SLF001
    if not loader.test_login():
        raise RuntimeError("A sessão do Firefox já não está iniciada no Instagram: inicie sessão no Firefox e tente outra vez.")

    def thaw(listing, cursor):
        try:
            listing.thaw(FrozenNodeIterator(**cursor))
            return True
        except Exception:  # noqa: BLE001 - an old or different cursor: read on from the top
            return False

    try:
        profile = instaloader.Profile.from_username(loader.context, account)
        for post in walk(account, limit, profile.get_posts, thaw, Runner._known()):
            yield {"url": "https://www.instagram.com/%s/%s/" % ("p" if not post.is_video else "reel", post.shortcode),
                   "caption": post.caption or "", "author": account, "date": post.date_utc.strftime("%Y-%m-%d"),
                   "images": _images(post)}
    except instaloader.exceptions.TooManyRequestsException as error:
        raise LimitReached(str(error), retry=True) from error
    except (instaloader.exceptions.LoginRequiredException, instaloader.exceptions.QueryReturnedBadRequestException) as error:
        raise LimitReached(str(error)) from error
    except instaloader.exceptions.ProfileNotExistsException:
        raise ValueError("A conta «%s» não existe ou é privada." % account) from None
    except instaloader.exceptions.ConnectionException as error:
        if "wait a few minutes" in str(error).lower() or "429" in str(error):
            raise LimitReached(str(error), retry=True) from error
        raise RuntimeError(str(error)[:200]) from error


def _images(post):
    """Addresses of the pictures of a post (the carousel's too), for reading the text written on them."""
    try:
        if post.typename == "GraphSidecar":
            return [node.display_url for node in post.get_sidecar_nodes() if not node.is_video][:6]
        return [post.url] if not post.is_video else []
    except Exception:  # noqa: BLE001
        return []


def account_name(text):
    import re
    found = re.search(r"instagram\.com/([A-Za-z0-9._]+)", str(text)) or re.fullmatch(r"@?([A-Za-z0-9._]+)", str(text).strip())
    return found.group(1) if found else ""


class Runner:
    max_parallel = None  # None: MAX_PARALLEL
    max_posts = None  # None: MAX_POSTS
    read_images = True  # OCR of the pictures; Facebook looks at text only
    stagger = STAGGER

    def __init__(self, lister=None, saver=None, known=None, code_of=None, name_of=None, label="Instagram"):
        self.lister = lister or functools.partial(list_posts, stopped=lambda: self.stop_asked)
        if lister:
            self.stagger = 0  # it paces itself (Facebook opens its readers only when there is memory)
        self.saver = saver or capture.save
        self.known = known or self._known
        self.code_of = code_of or (lambda url: capture.parse_url(url)[1])
        self.name_of = name_of or account_name
        self.label = label
        self.lock = threading.RLock()
        self.thread = None
        self._reset()

    def _reset(self):
        self.running = self.stop_asked = False
        self.accounts = {}
        self.parallel = 1
        self.pause = 4
        self.ocr = True
        self.message = ""
        self.started = self.finished = None

    @staticmethod
    def _known():
        """Shortcodes already saved or refused, to skip them."""
        done = set(capture.media.read_json(capture.CATALOG, {}).get("items", {}))
        return done | set(capture.media.read_json(capture.REJECTED, {}))

    def start(self, accounts, limit=0, pause=4, parallel=1, ocr=True):
        names = [n for n in dict.fromkeys(self.name_of(a) for a in accounts) if n]
        if not names:
            raise ValueError("Escreva pelo menos uma conta (por exemplo europe4jesus)." if self.label == "Instagram" else "Escreva pelo menos uma página (nome ou endereço no Facebook).")
        self._end_current()  # a new import replaces the current one
        with self.lock:
            if self.running:  # another start got in meanwhile
                raise ValueError("Outra importação acabou de começar: tente de novo.")
            self._reset()
            self.running, self.started = True, time.time()
            self.ocr = bool(ocr)
            self.parallel = max(1, min(int(parallel or 1), self.max_parallel or MAX_PARALLEL))
            self.pause = 0 if pause is not None and float(pause) <= 0 else max(2, min(float(4 if pause is None else pause), 120))  # 0 = no pause at all
            most = self.max_posts or MAX_POSTS
            limit = max(1, min(int(limit or most), most))
            self.accounts = {n: {"saved": 0, "silent": 0, "skipped": 0, "failed": 0, "seen": 0, "over": False, "note": "à espera"} for n in names}
            self.thread = threading.Thread(target=self._run, args=(names, limit), daemon=True)
            self.thread.start()
        return self.status()

    def _end_current(self, timeout=120):
        with self.lock:
            thread = self.thread if self.running else None
        if not thread:
            return
        self.stop()
        thread.join(timeout)
        if thread.is_alive():
            raise ValueError("A importação anterior ainda está a parar: tente de novo dentro de um minuto.")

    def remember(self, code, post):
        """Hook: keep note of a post with nothing to save, so that it is not read again."""

    def warn(self, address, text):
        """Something that cut the reading of one account short: shown with its end note."""
        with self.lock:
            for name, state in self.accounts.items():
                if name in (address, self.name_of(address)):
                    state["warning"] = str(text)[:200]

    def stop(self):
        with self.lock:
            if self.running:
                self.stop_asked = True
        return self.status()

    def _sleep(self, seconds):
        end = time.time() + seconds
        while time.time() < end and not self.stop_asked:
            time.sleep(min(0.2, max(0.0, end - time.time())))

    def _run(self, names, limit):
        queue = list(names)

        def worker():
            while True:
                with self.lock:
                    if self.stop_asked or not queue:
                        return
                    name = queue.pop(0)
                self._account(name, limit)

        threads = [threading.Thread(target=worker, daemon=True) for _ in range(min(self.parallel, len(names)))]
        try:
            for number, thread in enumerate(threads):
                if number:
                    self._pause_start()
                thread.start()
            for thread in threads:
                thread.join()
        finally:
            with self.lock:
                self.running, self.finished = False, time.time()
                self.message = "Parado." if self.stop_asked else "✓ Terminado."

    def _pause_start(self):
        end = time.time() + self.stagger
        while time.time() < end and not self.stop_asked:
            time.sleep(0.1)

    def _account(self, name, limit):
        state, refusals = self.accounts[name], 0
        while True:
            before = state["saved"] + state["silent"]
            try:
                self._read(name, limit, state)
                break
            except LimitReached as error:
                if self.stop_asked:
                    state["note"] = "parado aos %d posts (o que foi guardado fica)" % state["seen"]
                    break
                refusals = 1 if state["saved"] + state["silent"] > before else refusals + 1
                if not error.retry or refusals > MAX_REFUSALS:
                    state["note"] = "%s recusou o pedido (%s): tente mais tarde" % (self.label, str(error)[:80])
                    self.stop_asked = True  # other accounts would be refused too
                    break
                wait = min(1800, 60 * 2 ** (refusals - 1))
                state["note"] = "%s pediu para abrandar: espero %d min e continuo sozinho" % (self.label, wait // 60)
                self._sleep(wait)
                if self.stop_asked:
                    state["note"] = "parado aos %d posts (o que foi guardado fica)" % state["seen"]
                    break
        state["over"] = True

    def _read(self, name, limit, state):
        errors, seen = 0, 0
        state["skipped"] = 0  # a second try passes again over what the first one read
        state["note"] = "a listar os posts…"
        try:
            known = self.known()
            for post in self.lister(name, limit):
                if self.stop_asked:
                    break
                seen += 1
                state["seen"] = seen
                code = self.code_of(post["url"])
                if code in known:
                    state["skipped"] += 1
                    continue
                state["note"] = "a ler " + code
                try:
                    if self.ocr and self.read_images and post.get("images"):
                        self._add_image_text(post, state, code)
                    if self.ocr and post.get("links"):
                        self._add_link_text(post, state, code)
                    self.saver(post)
                    state["saved"] += 1
                    errors = 0
                except verse_filter.NoVerses:
                    state["silent"] += 1
                except ValueError:  # no caption at all (a picture): nothing to keep
                    state["silent"] += 1
                    self.remember(code, post)
                except Exception as error:  # noqa: BLE001
                    state["failed"] += 1
                    errors += 1
                    state["note"] = str(error)[:120]
                    if errors >= STOP_AFTER_ERRORS:
                        state["note"] = "demasiados erros seguidos: " + state["note"]
                        break
                if self.pause:
                    self._sleep(self.pause + random.random() * self.pause)
            else:
                state["note"] = "✓ conta lida (%d %s vistos)" % (seen, "post" if seen == 1 else "posts")
                if seen <= 3:
                    state["note"] += " — poucos: confirme a conta e volte a tentar"
                if self.stop_asked:
                    state["note"] = "parado aos %d posts (o que foi guardado fica)" % seen
                elif state.get("warning"):
                    state["note"] = "parou aos %d posts: %s (o que foi guardado fica)" % (seen, state["warning"])
        except (ValueError, RuntimeError) as error:
            state["note"] = str(error)[:200]

    @staticmethod
    def _add_image_text(post, state, code):
        """Text written in the pictures, only when the caption itself cites no verse."""
        key = "text" if "text" in post else "caption"  # Facebook posts carry "text", Instagram "caption"
        caption = post.get(key) or ""
        if caption and verse_filter.count(caption) > 0:
            return
        state["note"] = "a ler as imagens de " + code
        found = image_text.text_of(post["images"])
        if found:
            post[key] = (caption + "\n\n" if caption else "") + found

    @staticmethod
    def _add_link_text(post, state, code):
        """Text of the pages the post links to, only when neither the caption nor the pictures cite a verse."""
        caption = post.get("text") or ""
        if caption and verse_filter.count(caption) > 0:
            return
        state["note"] = "a ler os links de " + code
        found = link_text.text_of(post["links"])
        if found and verse_filter.count(found) > 0:
            post["text"] = (caption + "\n\n" if caption else "") + found

    def status(self):
        with self.lock:
            return {"running": self.running, "stopping": self.running and self.stop_asked, "message": self.message, "parallel": self.parallel,
                    "startedAt": self.started, "finishedAt": self.finished,
                    "accounts": {k: dict(v) for k, v in self.accounts.items()}}


RUNNER = Runner()
