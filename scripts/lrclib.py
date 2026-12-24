"""Lyrics of Adventist and other Christian singers and groups from https://lrclib.net (open API, no key), for personal reading.

    python3 scripts/lrclib.py                              # every artist of both lists
    python3 scripts/lrclib.py "Arautos do Rei"             # only these (new ones join artists.txt, the Adventists)
    python3 scripts/lrclib.py --cristaos "Aline Barros"    # other Christian artists: artists-christian.txt

One line per artist in the lists of data/lrclib/: «Name | other spelling | …»; «#» starts a comment. Saved as
data/lrclib/index.json and data/lrclib/lyrics/<artist>/<id>.txt, which «As minhas letras» reads.
The folder is not committed: the lyrics belong to their authors.

The search answers at most 20 songs and has no pages, so each artist is asked again with the albums found and with
common words; a run brings most songs, not necessarily all. Running it again adds what is new. Run one at a time: two
together are refused (429) and would overwrite each other's index.
"""
import json
import re
import sys
import time
import unicodedata
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

DATA = Path(__file__).resolve().parent.parent / "data" / "lrclib"
AGENT = "bible-webapp-lyrics/1.0"
PAUSE = 1.0
TRIES = 6
LISTS = {"adventist": "artists.txt", "christian": "artists-christian.txt"}
WORDS = ("Deus", "Jesus", "meu", "amor", "vida", "céu", "luz", "paz", "canto", "Senhor",
         "God", "Lord", "love", "my", "Dios", "Señor")


def plain(text):
    text = unicodedata.normalize("NFKD", text or "").encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


def is_by(credit, names):
    """One of `names` (already plain) is the artist, alone or among others («A;B», «A, B», «A & B», «A feat. B»)."""
    if plain(credit) in names:
        return True
    parts = re.split(r"[;,&/]|\b(?:feat|ft)\.?\s| e | and ", credit or "", flags=re.I)
    return any(plain(part) in names for part in parts)


def search(query):
    request = Request("https://lrclib.net/api/search?" + urlencode({"q": query}), headers={"User-Agent": AGENT})
    for attempt in range(TRIES):
        try:
            with urlopen(request, timeout=30) as response:
                found = json.load(response)
            return found if isinstance(found, list) else []
        except (URLError, TimeoutError, OSError, ValueError) as error:
            problem = error
            wait = 2 * (attempt + 1)
            if isinstance(error, HTTPError) and error.code == 429:  # asked too often: wait as long as it says
                after = error.headers.get("Retry-After", "") if error.headers else ""
                wait = int(after) if after.isdigit() else 20 * (attempt + 1)
            if attempt < TRIES - 1:
                time.sleep(min(wait, 120))
    print(f"  pesquisa falhada («{query}»): {problem}", file=sys.stderr)
    return []


def collect(spellings, ask=search, pause=PAUSE):
    """{plain title: song} of one artist; of repeated titles the longest lyric stays."""
    names = {plain(s) for s in spellings}
    queries = [*spellings, *(f"{spellings[0]} {word}" for word in WORDS)]
    asked, songs = set(), {}
    while queries:
        query = queries.pop(0)
        if plain(query) in asked:
            continue
        asked.add(plain(query))
        for item in ask(query):
            if not is_by(item.get("artistName"), names):
                continue
            album = (item.get("albumName") or "").strip()
            if album:
                queries.append(f"{spellings[0]} {album}")
            text = (item.get("plainLyrics") or "").strip()
            title = (item.get("trackName") or "").strip()
            key = plain(title)
            if text and key and len(text) > len(songs.get(key, {}).get("text", "")):
                songs[key] = {"id": str(int(item["id"])), "title": title, "album": album, "year": "", "text": text}
        time.sleep(pause)
    return songs


def save(name, songs, folder=DATA, group="adventist"):
    """Writes one artist and rewrites index.json; songs saved before and not found now are kept."""
    slug = plain(name).replace(" ", "-")
    index_file = folder / "index.json"
    try:
        artists = {a["id"]: a for a in json.loads(index_file.read_text(encoding="utf-8"))["artists"]}
    except (OSError, ValueError, KeyError):
        artists = {}
    kept = {plain(s["title"]): s for s in artists.get(slug, {}).get("songs", [])}
    lyrics = folder / "lyrics" / slug
    lyrics.mkdir(parents=True, exist_ok=True)
    for key, song in songs.items():
        old = kept.get(key)
        if old and old["id"] != song["id"]:
            (lyrics / f"{old['id']}.txt").unlink(missing_ok=True)
        (lyrics / f"{song['id']}.txt").write_text(song["text"] + "\n", encoding="utf-8")
        kept[key] = {k: song[k] for k in ("id", "title", "album", "year")}
    if kept:
        artists[slug] = {"id": slug, "name": name, "group": group, "songs": sorted(kept.values(), key=lambda s: plain(s["title"]))}
    tmp = folder / "index.tmp"
    tmp.write_text(json.dumps({"artists": sorted(artists.values(), key=lambda a: plain(a["name"]))}, ensure_ascii=False),
                   encoding="utf-8")
    tmp.replace(index_file)
    return len(kept)


def read_list(path):
    try:
        lines = path.read_text(encoding="utf-8").splitlines()
    except OSError:
        return []
    out = []
    for line in lines:
        spellings = [s.strip() for s in line.split("#")[0].split("|") if s.strip()]
        if spellings:
            out.append(spellings)
    return out


def main(args):
    """Adventist artists and other Christian ones have a list each; «--cristaos» puts new names in the second."""
    wanted = [a for a in args if a != "--cristaos"]
    new_group = "christian" if "--cristaos" in args else "adventist"
    DATA.mkdir(parents=True, exist_ok=True)
    listed = [(group, spellings) for group, file in LISTS.items() for spellings in read_list(DATA / file)]
    if wanted:
        known = {plain(s): entry for entry in listed for s in entry[1]}
        with (DATA / LISTS[new_group]).open("a", encoding="utf-8") as handle:
            for name in wanted:
                if plain(name) not in known:
                    handle.write(name + "\n")
        listed = [known.get(plain(name), (new_group, [name])) for name in wanted]
    elif new_group == "christian":
        listed = [entry for entry in listed if entry[0] == "christian"]
    if not listed:
        sys.exit("As listas de data/lrclib/ estão vazias: escreva um artista por linha ou passe os nomes como argumentos.")
    total = 0
    for group, spellings in listed:
        saved = save(spellings[0], collect(spellings), group=group)
        total += saved
        print(f"{spellings[0]}: {saved} letras", flush=True)
    print(f"Total: {total} letras de {len(listed)} artistas.")


if __name__ == "__main__":
    main(sys.argv[1:])
