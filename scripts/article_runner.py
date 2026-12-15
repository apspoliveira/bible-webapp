"""Downloads the queued articles of many sites at once, on the server.

Every selected site has its own thread, so all sites advance together (limited by "slots" requests at the same
time), but a site never gets more than one request at a time and waits "pause" seconds between two. A site that
refuses scripts three times in a row is left out; other errors slow only that site down. The run goes on if the
page is closed.
"""
import threading
import time

import article_queue as queue_module
import verse_filter

MAX_SLOTS = 500
STOP_AFTER_BLOCKED = 3
MAX_ERROR_WAIT = 300


class Runner:
    def __init__(self, fetch=None, listing=None):
        self.fetch = fetch or queue_module.fetch
        self.listing = listing or (lambda site, lang: queue_module.listing(site, show="", lang=lang, limit=100000)["items"])
        self.lock = threading.RLock()
        self._reset()

    def _reset(self):
        self.running = False
        self.stop_asked = False
        self.slots = 0
        self.pause = 10
        self.sites = {}
        self.saved = self.silent = self.failed = self.blocked = 0
        self.gate = threading.Semaphore(1)
        self.threads = []
        self.started = self.finished = None
        self.message = ""

    def start(self, ids, slots, pause=10, lang="three"):
        ids = [i for i in dict.fromkeys(str(x) for x in ids) if i]
        if not ids:
            raise ValueError("Escolha pelo menos um site.")
        with self.lock:
            if self.running:
                raise ValueError("Já há uma descarga em curso.")
            self._reset()
            self.running = True
            self.slots = max(1, min(int(slots or 1), MAX_SLOTS, len(ids)))
            self.pause = max(0, min(float(pause), 600))
            self.gate = threading.Semaphore(self.slots)
            self.started = time.time()
            self.sites = {i: {"saved": 0, "silent": 0, "failed": 0, "blocked": 0, "over": False, "active": 0, "note": ""} for i in ids}
            self.threads = [threading.Thread(target=self._site, args=(i, lang), daemon=True) for i in ids]
            for t in self.threads:
                t.start()
            threading.Thread(target=self._watch, daemon=True).start()
        return self.status()

    def stop(self):
        with self.lock:
            if self.running:
                self.stop_asked = True
        return self.status()

    def _watch(self):
        for t in list(self.threads):
            t.join()
        with self.lock:
            self.running = False
            self.finished = time.time()
            self.message = "Parado." if self.stop_asked else "✓ Terminado."

    def _sleep(self, seconds):
        end = time.time() + seconds
        while time.time() < end and not self.stop_asked:
            time.sleep(min(0.2, max(0.0, end - time.time())))

    def _site(self, site, lang):
        state, tried, blocked_run, errors = self.sites[site], set(), 0, 0
        try:
            items = list(self.listing(site, lang))
        except Exception as error:  # noqa: BLE001
            state["over"], state["note"] = True, "Erro ao ler a fila: %s" % error
            return
        todo = [i for i in items if i.get("status") in ("new", "failed") and i["url"] not in tried]
        todo.sort(key=lambda i: i["status"] != "new")
        for item in todo:
            if self.stop_asked:
                break
            url = item["url"]
            if url in tried:
                continue
            tried.add(url)
            outcome = "failed"
            self.gate.acquire()
            try:
                if self.stop_asked:
                    break
                state["active"] = 1
                state["note"] = "a descarregar «%s»" % (item.get("title") or url)[:50]
                try:
                    self.fetch(url)
                    outcome = "saved"
                except queue_module.Blocked:
                    outcome = "blocked"
                except verse_filter.NoVerses:
                    outcome = "silent"
                except Exception as error:  # noqa: BLE001
                    state["note"] = str(error)[:120]
            finally:
                state["active"] = 0
                self.gate.release()
            with self.lock:
                key = {"saved": "saved", "silent": "silent", "blocked": "blocked", "failed": "failed"}[outcome]
                state[key] += 1
                setattr(self, key, getattr(self, key) + 1)
            blocked_run = blocked_run + 1 if outcome == "blocked" else 0
            errors = errors + 1 if outcome == "failed" else 0
            if blocked_run >= STOP_AFTER_BLOCKED:
                state["note"] = "recusa descargas automáticas: use o favorito «Guardar artigo»"
                state["stopped"] = True
                break
            self._sleep(min(self.pause * (2 ** max(0, errors - 3)) if errors > 3 else self.pause, MAX_ERROR_WAIT))
        else:
            state["note"] = "✓ nada mais por descarregar"
        state["over"] = True

    def status(self):
        with self.lock:
            active = [s for s, v in self.sites.items() if v["active"]]
            return {"running": self.running, "stopping": self.running and self.stop_asked, "slots": self.slots,
                    "pause": self.pause, "saved": self.saved, "silent": self.silent, "failed": self.failed,
                    "blocked": self.blocked, "sitesLeft": sum(1 for v in self.sites.values() if not v["over"]),
                    "sitesTotal": len(self.sites), "activeNow": len(active), "message": self.message,
                    "startedAt": self.started, "finishedAt": self.finished,
                    "sites": {k: dict(v) for k, v in self.sites.items()}}


RUNNER = Runner()
