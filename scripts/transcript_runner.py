"""Transcribes the videos of many channels at once, on the server.

The browser cannot do this by itself: it sends at most about six requests to one address at a time, so
asking for 100 videos "at the same time" ran six. Here every slot is a thread, so the number of videos read
in parallel is the number asked for, and the run goes on if the page is closed.

Slots take the next video of the next channel in turn (round robin), so every selected channel advances
together. A channel is finished when none of its videos is left to try. When YouTube refuses, every slot
waits (the wait doubles up to ten minutes) and goes on by itself.
"""
import random
import threading
import time
from collections import deque

import manual_transcripts as manual
import verse_filter

MAX_SLOTS = 48  # each slot is a yt-dlp extraction inside this process (tens of MB, all fighting for the GIL): 500 of them took 11 GB and finished almost nothing
MAX_ERROR_WAIT = 5 * 60        # seconds: errors in a row slow the run down, never stop it
MAX_REFUSAL_WAIT = 10 * 60     # seconds: YouTube refused requests
MAX_REFUSALS = 12              # refusals in a row before the run stops by itself


class Runner:
    def __init__(self, fetch=None, queue=None):
        self.fetch = fetch or manual.fetch
        self.queue = queue or manual.queue
        self.lock = threading.RLock()
        self.threads = []
        self._reset()

    def _reset(self):
        self.running = False
        self.stop_asked = False
        self.slots = 0
        self.pause = 10
        self.lang = "three"
        self.order = []
        self.turn = 0
        self.tried = set()
        self.channels = {}
        self.saved = self.silent = self.failed = self.refused = 0
        self.active = {}
        self.wait_until = 0.0
        self.wait_reason = ""
        self.errors_in_row = 0
        self.refusals_in_row = 0
        self.started = None
        self.finished = None
        self.message = ""

    # ------------------------------------------------------------------ control

    def start(self, ids, slots, pause=10, lang="three"):
        ids = [i for i in dict.fromkeys(str(x) for x in ids) if i]
        if not ids:
            raise ValueError("Escolha pelo menos um canal.")
        self._end_current()
        with self.lock:
            if self.running:  # another start got in meanwhile
                raise ValueError("Outra transcrição acabou de começar: tente de novo.")
            self._reset()
            self.running = True
            self.slots = max(1, min(int(slots or 1), MAX_SLOTS, max(1, len(ids)) * 50))
            self.pause = max(0, min(int(pause or 0), 300))
            self.lang = lang if lang in ("three", "all") else "three"
            self.order = list(ids)
            self.channels = {i: {"saved": 0, "silent": 0, "failed": 0, "over": False, "active": 0, "buffer": deque(), "loaded": False}
                             for i in ids}
            self.started = time.time()
            manual.FETCH_SLOTS = threading.Semaphore(self.slots)  # as many reads at once as slots
            self.threads = [threading.Thread(target=self._slot, name=f"transcribe-{n}", daemon=True) for n in range(self.slots)]
            for thread in self.threads:
                thread.start()
        return self.status()

    def _end_current(self, timeout=120):
        """A new run replaces the current one: stop it and wait for the videos being read to finish."""
        with self.lock:
            if not self.running:
                return
            self.stop_asked = True
            threads = list(self.threads)
        deadline = time.time() + timeout
        for thread in threads:
            thread.join(max(0.0, deadline - time.time()))
        if any(thread.is_alive() for thread in threads):
            raise ValueError("A transcrição anterior ainda está a parar: tente de novo dentro de um minuto.")

    def stop(self):
        with self.lock:
            if self.running:
                self.stop_asked = True
                self.message = "A parar: os vídeos em curso acabam primeiro."
        return self.status()

    # ------------------------------------------------------------------ the slots

    def _next(self):
        """(channel id, video) for the next free video, or None when every channel is finished.
        The listing of a channel (slow: it reads the whole catalogue) is read WITHOUT the lock,
        so the other slots and status() are never held up by it."""
        while True:
            with self.lock:
                load = None
                attempts = 0
                while self.order and attempts <= len(self.order):
                    attempts += 1
                    cid = self.order[self.turn % len(self.order)]
                    self.turn += 1
                    channel = self.channels[cid]
                    buffer = channel["buffer"]
                    while buffer and (buffer[0]["videoId"] in self.tried or buffer[0].get("noCaptions")):
                        buffer.popleft()
                    if buffer:
                        video = buffer.popleft()
                        self.tried.add(video["videoId"])
                        return cid, video
                    if not channel["loaded"]:
                        if channel.get("loading"):
                            continue  # another slot is reading this channel's listing: try the next one
                        channel["loading"] = True
                        load = (cid, channel)
                        break
                    channel["over"] = True
                    self.order = [x for x in self.order if x != cid]
                    self.turn = max(0, self.turn - 1)
                if load is None:
                    if self.order and any(self.channels[c].get("loading") for c in self.order):
                        pass  # only channels being read are left: wait for them below
                    else:
                        return None
            if load is None:
                if self.stop_asked:
                    return None
                time.sleep(0.2)
                continue
            cid, channel = load
            try:
                found = self.queue(cid, limit=60, lang=self.lang)  # no lock held here
            except Exception:  # unreadable listing: nothing to do for this channel
                found = {"next": []}
            with self.lock:
                got = found.get("next") or []
                channel["buffer"].extend(got)
                channel["loaded"] = not channel["buffer"] or len(got) < 60
                channel["loading"] = False

    def _sleep(self, seconds):
        end = time.time() + seconds
        while time.time() < end and not self.stop_asked:
            time.sleep(min(0.25, max(0.0, end - time.time())))

    def _slot(self):
        try:
            while not self.stop_asked:
                wait = self.wait_until - time.time()
                if wait > 0:
                    self._sleep(min(wait, 1.0))
                    continue
                picked = self._next()
                if picked is None:
                    break
                cid, video = picked
                self._one(cid, video)
                self._sleep(self.pause * (0.8 + 0.4 * random.random()))
        finally:
            self._slot_done()

    def _one(self, cid, video):
        vid = video["videoId"]
        channel = self.channels[cid]
        with self.lock:
            self.active[vid] = (video.get("title") or vid)[:80]
            channel["active"] += 1
        try:
            self.fetch(vid, video.get("title") or "", video.get("channel") or "")
        except verse_filter.NoVerses:
            self._count(channel, "silent", ok=True)
        except manual.RateLimited as error:
            with self.lock:
                self.tried.discard(vid)           # try it again when the wait is over
                channel["buffer"].appendleft(video)
                self.refused += 1
                self.refusals_in_row += 1
                wait = min(MAX_REFUSAL_WAIT, 60 * 2 ** (self.refusals_in_row - 1))
                self.wait_until = max(self.wait_until, time.time() + wait)
                self.wait_reason = f"O YouTube recusou pedidos: espero {wait // 60 or 1} min e continuo sozinho. ({str(error)[:90]})"
                if self.refusals_in_row >= MAX_REFUSALS:
                    self.stop_asked = True
                    self.message = "Parei: o YouTube continua a recusar pedidos. Tente mais tarde."
        except ValueError:                         # no captions, DRM, private: counts as done
            self._count(channel, "silent", ok=True)
        except Exception:                          # network, yt-dlp, disk: slow down, never stop
            with self.lock:
                channel["failed"] += 1
                self.failed += 1
                self.errors_in_row += 1
                if self.errors_in_row >= 3:
                    wait = min(MAX_ERROR_WAIT, 5 * 2 ** (self.errors_in_row - 3))
                    self.wait_until = max(self.wait_until, time.time() + wait)
                    self.wait_reason = f"O YouTube está a dar erros: abrandei e continuo sozinho dentro de {wait} s."
        else:
            self._count(channel, "saved", ok=True)
        finally:
            with self.lock:
                self.active.pop(vid, None)
                channel["active"] -= 1

    def _count(self, channel, key, ok):
        with self.lock:
            channel[key] += 1
            if key == "saved":
                self.saved += 1
            else:
                self.silent += 1
            if ok:
                self.errors_in_row = 0
                self.refusals_in_row = 0
                if self.wait_until <= time.time():
                    self.wait_reason = ""

    def _slot_done(self):
        with self.lock:
            if not any(t.is_alive() and t is not threading.current_thread() for t in self.threads):
                self.running = False
                self.finished = time.time()
                if not self.message:
                    self.message = "Parado." if self.stop_asked else "Terminado."

    # ------------------------------------------------------------------ what the page shows

    def status(self):
        with self.lock:
            now = time.time()
            channels = {cid: {"saved": c["saved"], "silent": c["silent"], "failed": c["failed"], "over": c["over"], "active": c["active"]}
                        for cid, c in self.channels.items()}
            return {"running": self.running, "stopping": self.running and self.stop_asked, "slots": self.slots, "pause": self.pause,
                    "saved": self.saved, "silent": self.silent, "failed": self.failed, "refused": self.refused,
                    "channelsLeft": len(self.order), "channelsTotal": len(self.channels),
                    "activeNow": len(self.active), "active": list(self.active.values())[:12],
                    "waitSeconds": max(0, int(self.wait_until - now)), "waitReason": self.wait_reason if self.wait_until > now else "",
                    "message": self.message, "startedAt": self.started, "finishedAt": self.finished, "channels": channels}


RUNNER = Runner()
