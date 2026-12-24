"""Catalogue of a Spotify artist read from the public page, with no account and no API key.

A headless Chrome (scripts/spotify_scrape.mjs) opens the artist page, then each album and each song, and the
list goes to data/spotify/<artist>.json. Only metadata is kept (title, artist, album, year, link): the lyrics
are never read or saved here (see README: the Musixmatch licence forbids storing them).
"""
import json
import re
import subprocess
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "spotify"
SCRIPT = Path(__file__).resolve().parent / "spotify_scrape.mjs"
_ARTIST = re.compile(r"^https://open\.spotify\.com/(?:intl-[a-z]{2,3}/)?artist/([0-9A-Za-z]{22})/?(?:\?.*)?$")


def artist_id(url):
    m = _ARTIST.match((url or "").strip())
    return m.group(1) if m else None


def _file(ident):
    return DATA / (ident + ".json")


def load(ident):
    try:
        data = json.loads(_file(ident).read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else None
    except (OSError, ValueError):
        return None


def saved_artists():
    out = []
    for path in sorted(DATA.glob("*.json")) if DATA.is_dir() else []:
        data = load(path.stem) if path.stem != "index" else None
        if data:
            out.append({"id": path.stem, "name": data.get("name", path.stem), "tracks": len(data.get("tracks", [])),
                        "lyrics": len(saved_lyrics(path.stem))})
    return out


def write_index():
    """data/spotify/index.json: for the Bible app, each artist with the songs that have a lyric saved (the reader page
    reads this and then data/spotify/lyrics/<artist>/<song>.txt)."""
    artists = []
    for path in sorted(DATA.glob("*.json")) if DATA.is_dir() else []:
        if path.stem == "index":
            continue
        data = load(path.stem) or {}
        have = set(saved_lyrics(path.stem))
        songs = [{"id": t["id"], "title": t.get("title", ""), "album": t.get("album", ""), "year": t.get("year", "")}
                 for t in data.get("tracks", []) if isinstance(t, dict) and t.get("id") in have]
        if songs:
            artists.append({"id": path.stem, "name": data.get("name") or path.stem, "songs": songs})
    DATA.mkdir(parents=True, exist_ok=True)
    tmp = DATA / "index.tmp"
    tmp.write_text(json.dumps({"artists": artists}, ensure_ascii=False), encoding="utf-8")
    tmp.replace(DATA / "index.json")


def _write(ident, name, tracks, albums):
    DATA.mkdir(parents=True, exist_ok=True)
    body = {"id": ident, "name": name, "url": "https://open.spotify.com/artist/" + ident, "albums": albums,
            "tracks": list(tracks.values())}
    tmp = _file(ident).with_suffix(".tmp")
    tmp.write_text(json.dumps(body, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(_file(ident))


LYRICS = DATA / "lyrics"
MAX_LYRIC = 60_000
_ID = re.compile(r"^[0-9A-Za-z]{22}$")


def _lyric_file(artist, track):
    if not (_ID.match(artist or "") and _ID.match(track or "")):
        raise ValueError("Identificador inválido.")
    return LYRICS / artist / (track + ".txt")


def saved_lyrics(artist):
    folder = LYRICS / artist if _ID.match(artist or "") else None
    return sorted(p.stem for p in folder.glob("*.txt")) if folder and folder.is_dir() else []


def get_lyric(artist, track):
    try:
        return _lyric_file(artist, track).read_text(encoding="utf-8")
    except OSError:
        return ""


def save_lyric(artist, track, text):
    """Writes a lyric the person loaded in the page (typed, pasted or from their own .txt file); an empty text removes it.
    Lyrics fetched from Musixmatch are never passed here."""
    data = load(artist)
    if not data or not any(t.get("id") == track for t in data.get("tracks", [])):
        raise ValueError("Esta faixa não está no catálogo do artista: leia primeiro o artista.")
    if not isinstance(text, str) or len(text) > MAX_LYRIC:
        raise ValueError("Letra inválida ou demasiado grande.")
    path = _lyric_file(artist, track)
    text = text.replace("\r\n", "\n").replace("\r", "\n").strip()
    if not text:
        path.unlink(missing_ok=True)
        write_index()
        return {"saved": False}
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(text + "\n", encoding="utf-8")
    tmp.replace(path)
    write_index()
    return {"saved": True}


LIST = DATA / "artists.txt"
LIST_LOCK = threading.Lock()


def entry_of(text):
    """{id, name, url} of «Name - address» or an artist address; None if it is not one."""
    text = str(text or "").strip()
    if not text or text.startswith("#"):
        return None
    name = ""
    if " - http" in text:
        name, text = text.split(" - http", 1)
        text = "http" + text
    ident = artist_id(text)
    if not ident:
        return None
    return {"id": ident, "name": name.strip(), "url": "https://open.spotify.com/artist/" + ident}


def read_list():
    try:
        lines = LIST.read_text(encoding="utf-8").splitlines()
    except OSError:
        return []
    seen, out = set(), []
    for line in lines:
        entry = entry_of(line)
        if entry and entry["id"] not in seen:
            seen.add(entry["id"])
            out.append(entry)
    return out


def add_to_list(texts):
    with LIST_LOCK:
        known = {e["id"] for e in read_list()}
        added = []
        for text in texts:
            entry = entry_of(text)
            if entry and entry["id"] not in known:
                known.add(entry["id"])
                added.append(entry)
        if added:
            DATA.mkdir(parents=True, exist_ok=True)
            with LIST.open("a", encoding="utf-8") as handle:
                for entry in added:
                    handle.write("%s - %s\n" % (entry["name"] or entry["id"], entry["url"]))
        return added


def listing():
    """The list file plus every artist already read, each with what is saved."""
    entries = {e["id"]: e for e in read_list()}
    for saved in saved_artists():
        entries.setdefault(saved["id"], {"id": saved["id"], "name": saved["name"], "url": "https://open.spotify.com/artist/" + saved["id"]})
    out = []
    for entry in entries.values():
        data = load(entry["id"]) or {}
        out.append(dict(entry, name=data.get("name") or entry["name"] or entry["id"], saved=len(data.get("tracks", [])),
                        albums=len(data.get("albums", [])), lyrics=len(saved_lyrics(entry["id"]))))
    return out


def _new_state(ident, name=""):
    return {"id": ident, "name": name, "albums": 0, "tracks": 0, "new": 0, "skipped": 0, "failed": 0, "over": False,
            "note": "à espera"}


class Runner:
    """Reads several artists at the same time (a Chrome each, at most `parallel`). Songs already saved are passed over."""

    def __init__(self):
        self.lock = threading.Lock()
        self.processes = {}
        self.state = {"running": False, "stopping": False, "message": "", "artists": {}}

    def status(self):
        with self.lock:
            return json.loads(json.dumps(self.state))

    def start(self, urls, pause=1.0, parallel=3):
        entries, seen = [], set()
        for url in urls:
            entry = entry_of(url)
            if entry and entry["id"] not in seen:
                seen.add(entry["id"])
                entries.append(entry)
        if not entries:
            raise ValueError("Cole o endereço de um artista do Spotify (open.spotify.com/…/artist/…).")
        with self.lock:
            if self.state["running"]:
                raise RuntimeError("Já há uma leitura em curso.")
            self.state = {"running": True, "stopping": False, "message": "",
                          "artists": {e["id"]: _new_state(e["id"], e["name"]) for e in entries}}
        add_to_list([e["url"] for e in entries])
        workers = max(1, min(int(parallel or 3), 6))
        pause = max(0.2, min(float(pause), 30))
        threading.Thread(target=self._all, args=(entries, pause, workers), daemon=True).start()
        return self.status()

    def stop(self):
        with self.lock:
            self.state["stopping"] = True
            processes = list(self.processes.values())
        for process in processes:
            if process.poll() is None:
                process.terminate()
        return self.status()

    def _change(self, ident, **change):
        with self.lock:
            self.state["artists"][ident].update(change)

    def _all(self, entries, pause, workers):
        gate = threading.Semaphore(workers)
        threads = []

        def one(entry):
            with gate:
                if not self.status()["stopping"]:
                    self._run(entry["url"], entry["id"], pause)
                else:
                    self._change(entry["id"], over=True, note="parado antes de começar")

        for entry in entries:
            thread = threading.Thread(target=one, args=(entry,), daemon=True)
            thread.start()
            threads.append(thread)
            time.sleep(0.3)
        for thread in threads:
            thread.join()
        state = self.status()
        total = sum(a["tracks"] for a in state["artists"].values())
        fresh = sum(a["new"] for a in state["artists"].values())
        with self.lock:
            self.state.update(running=False, stopping=False,
                              message=("Leitura parada. " if state["stopping"] else "Concluído. ") + f"{total} faixas ({fresh} novas) de {len(entries)} artistas.")

    def _run(self, url, ident, pause):
        old = load(ident) or {}
        tracks = {t["id"]: t for t in old.get("tracks", []) if isinstance(t, dict) and "id" in t}
        albums = {a["id"]: a for a in old.get("albums", []) if isinstance(a, dict) and "id" in a}
        name, error, fresh = old.get("name", ""), "", 0
        self._change(ident, note="a abrir a página", name=name, tracks=len(tracks), albums=len(albums))
        try:
            process = subprocess.Popen(["node", str(SCRIPT), url, str(pause)], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                       stderr=subprocess.DEVNULL, text=True, encoding="utf-8")
            with self.lock:
                self.processes[ident] = process
            process.stdin.write(json.dumps({"known": list(tracks)}))
            process.stdin.close()
            for line in process.stdout:
                try:
                    event = json.loads(line)
                except ValueError:
                    continue
                if "artist" in event:
                    name = event["artist"]
                    self._change(ident, name=name, note="a ler os álbuns")
                elif "album" in event:
                    albums[event["album"]["id"]] = event["album"]
                    self._change(ident, albums=len(albums), note="álbum: " + event["album"]["name"])
                elif "track" in event:
                    fresh += 1
                    tracks[event["track"]["id"]] = event["track"]
                    self._change(ident, tracks=len(tracks), new=fresh, note="faixa: " + event["track"]["title"])
                    if fresh % 10 == 0:
                        _write(ident, name, tracks, list(albums.values()))
                elif "skipped" in event:
                    self._change(ident, skipped=self.status()["artists"][ident]["skipped"] + 1)
                elif "warning" in event:
                    self._change(ident, note=event["warning"])
                elif "error" in event:
                    error = event["error"]
            process.wait()
        except OSError as problem:
            error = "não foi possível arrancar o Chrome: " + str(problem)
        if tracks:
            _write(ident, name, tracks, list(albums.values()))
        with self.lock:
            self.processes.pop(ident, None)
        self._change(ident, over=True, failed=1 if error else 0, name=name,
                     note=error or ("parado" if self.status()["stopping"] else "concluído"))


RUNNER = Runner()
