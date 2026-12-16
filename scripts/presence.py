"""Nothing keeps running for a page that is no longer open.

Each importer page says it is open every few seconds (importer/js/presence.js) and says when it closes. The jobs of a
kind of page (Facebook, Instagram, YouTube, articles) are stopped when no page of that kind is left; when no importer
page at all is left, the child processes still alive (Chrome readers, transcript downloads…) are terminated too.
A page that closes is forgotten after GRACE seconds (a reload or a change of page comes back within them); a page
that stops talking without saying so (the browser was killed) after SILENCE seconds."""
import os
import signal
import sys
import threading
import time
from pathlib import Path

GRACE = 8
SILENCE = 150  # background tabs may run their timers only once a minute
KINDS = {"facebook": [("facebook_account", "RUNNER")], "instagram": [("instagram_account", "RUNNER")],
         "youtube": [("transcript_runner", "RUNNER"), ("live_transcribe", "SESSION")], "articles": [("article_runner", "RUNNER")]}

_lock = threading.Lock()
_pages = {}  # page id -> (kind, moment it stops counting)
_busy_since = {}  # kind -> when its job was first seen with no page
_watched = set()  # kinds whose running job has had a page: only those can be abandoned


def seen(page, kind, closing=False):
    with _lock:
        _pages[str(page)[:40]] = (str(kind)[:20], time.time() + (GRACE if closing else SILENCE))


def _open_kinds():
    now = time.time()
    with _lock:
        for page, (_, until) in list(_pages.items()):
            if until < now:
                del _pages[page]
        return {kind for kind, _ in _pages.values()}, bool(_pages)


def _running(job):
    state = job.status()
    return bool(state.get("running") or state.get("active"))


def _jobs(kind):
    """The jobs of this kind that exist (a module not imported yet has nothing running)."""
    return [getattr(sys.modules[module], name) for module, name in KINDS[kind] if module in sys.modules]


def descendants(root=None):
    """Every process started, directly or indirectly, by `root` (this process)."""
    parents = {}
    for entry in Path("/proc").glob("[0-9]*"):
        try:
            parents[int(entry.name)] = int((entry / "stat").read_text().rsplit(")", 1)[1].split()[1])
        except (OSError, ValueError, IndexError):
            continue
    found, wave = [], {root or os.getpid()}
    while wave:
        wave = {pid for pid, parent in parents.items() if parent in wave}
        found += sorted(wave)
    return found


def _signal(pids, sig):
    for pid in pids:
        try:
            os.kill(pid, sig)
        except OSError:
            pass


def stop_children():
    pids = descendants()
    _signal(pids, signal.SIGTERM)
    if pids:
        time.sleep(3)
        _signal([p for p in descendants() if p in pids], signal.SIGKILL)


def stop_jobs(kinds=KINDS):
    for kind in kinds:
        for job in _jobs(kind):
            try:
                if _running(job):
                    job.stop()
                    print("Parado (%s): já não há nenhuma página aberta." % kind, flush=True)
            except Exception as error:  # noqa: BLE001  (one job must not keep the others running)
                print("Não consegui parar %s: %s" % (kind, error), flush=True)


def check():
    kinds, anyone = _open_kinds()
    abandoned = []
    for kind in KINDS:
        running = any(_running(job) for job in _jobs(kind))
        if not running:
            _watched.discard(kind)
        elif kind in kinds:
            _watched.add(kind)
        # a job whose page never announced itself (opened before this importer, or started by hand) is left alone
        if kind in kinds or not running or kind not in _watched:
            _busy_since.pop(kind, None)
            continue
        since = _busy_since.setdefault(kind, time.time())
        if time.time() - since >= GRACE:
            abandoned.append(kind)
    if abandoned:
        stop_jobs(abandoned)
        if not anyone:
            time.sleep(5)  # let them end by themselves first
            if not _open_kinds()[1]:
                stop_children()


def watch():
    def loop():
        while True:
            time.sleep(3)
            try:
                check()
            except Exception as error:  # noqa: BLE001
                print("Vigia das páginas: %s" % error, flush=True)
    threading.Thread(target=loop, daemon=True).start()
