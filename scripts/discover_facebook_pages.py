#!/usr/bin/env python3
"""Finds Adventist church pages of Facebook (Portugal, and the church's main pages worldwide) and adds the new ones to
data/facebook/pages.txt.

Facebook's own search needs a session and is not for programs, so this asks a search engine (DuckDuckGo's HTML page)
«site:facebook.com igreja adventista <place>» for every place of Portugal, plus a list of questions about the
church's official and well-known pages. A result is kept when its title or text says Adventist and its address is
a page or group (not a post, photo or video). For Portugal the name or text must also point to Portugal; the rest go
to data/facebook/discovery-state.json (candidates) for a look by hand. New pages are appended to pages.txt at once,
so a stop halfway keeps what was found. It can be resumed: the searches done are remembered.
  PYTHONPATH=scripts .venv/bin/python scripts/discover_facebook_pages.py [--pause 7] [--dry-run] [--max-queries N]
"""
import argparse
import datetime
import html
import json
import random
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import discover_youtube_channels as places  # noqa: E402  (the list of places of Portugal and fold())
import manual_transcripts  # noqa: E402
import social_lists  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
STATE = ROOT / "data" / "facebook" / "discovery-state.json"
AGENT = "Mozilla/5.0 (X11; Linux x86_64; rv:154.0) Gecko/20100101 Firefox/154.0"
TEMPLATES = ["site:facebook.com igreja adventista {p}", "site:facebook.com IASD {p}"]
GLOBAL_QUERIES = [
    "site:facebook.com Seventh-day Adventist Church official", "site:facebook.com Adventist Church world headquarters",
    "site:facebook.com Adventist Review", "site:facebook.com Adventist World magazine", "site:facebook.com Adventist Mission",
    "site:facebook.com ADRA Adventist Development and Relief Agency", "site:facebook.com Hope Channel", "site:facebook.com 3ABN",
    "site:facebook.com Amazing Facts", "site:facebook.com It Is Written", "site:facebook.com Voice of Prophecy",
    "site:facebook.com Adventist Health", "site:facebook.com Adventist Youth", "site:facebook.com Pathfinders Adventist",
    "site:facebook.com Adventist Book Center", "site:facebook.com Ellen G. White Estate", "site:facebook.com Sabbath School Adventist",
    "site:facebook.com Escola Sabatina adventista", "site:facebook.com Novo Tempo adventista", "site:facebook.com Igreja Adventista do Sétimo Dia Portugal",
    "site:facebook.com União Portuguesa dos Adventistas do Sétimo Dia", "site:facebook.com Igreja Adventista do Sétimo Dia oficial",
    "site:facebook.com Iglesia Adventista del Séptimo Día oficial", "site:facebook.com Adventistas Portugal", "site:facebook.com Voz da Profecia",
    "site:facebook.com Casa Publicadora Portuguesa adventista", "site:facebook.com Hope Channel Portugal", "site:facebook.com Colégio Adventista Portugal",
    "site:facebook.com Universidade Adventista Portugal", "site:facebook.com Seminário Adventista Sagunto Portugal", "site:facebook.com ASI Portugal adventista",
    "site:facebook.com Aventureiros Desbravadores Portugal", "site:facebook.com Jovens Adventistas Portugal", "site:facebook.com Rádio Novo Tempo Portugal",
]
ADVENTIST = re.compile(r"iasd|advent|s[eé]timo dia|\bsda\b|\basi\b|desbravador|escola sabatina|aventureiros|\bADRA\b|hope channel|3abn|amazing facts|voice of prophecy|it is written|novo tempo|voz da profecia", re.I)
NOT_A_PAGE = re.compile(r"/(posts|videos|reel|reels|photos|photo|watch|story\.php|permalink|events|share|hashtag|public|marketplace|login|sharer)\b|/p/[^/]*pfbid", re.I)


def fold(text):
    return places.fold(text)


def read_state():
    try:
        return json.loads(STATE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {"done": [], "candidates": {}}


def write_state(state):
    STATE.parent.mkdir(parents=True, exist_ok=True)
    STATE.write_text(json.dumps(state, ensure_ascii=False, indent=1), encoding="utf-8")


def search(query):
    """[(title, address, snippet)] of the first page of DuckDuckGo's HTML results."""
    request = urllib.request.Request("https://html.duckduckgo.com/html/?q=" + urllib.parse.quote_plus(query), headers={"User-Agent": AGENT})
    with urllib.request.urlopen(request, timeout=30) as response:
        page = response.read().decode("utf-8", "replace")
        if response.status != 200 or "anomaly" in page[:4000].lower():
            raise RuntimeError("O motor de pesquisa pediu verificação (HTTP %s)" % response.status)
    found = []
    for block in re.split(r'<div class="result[ "]', page)[1:]:
        link = re.search(r'class="result__a"[^>]*href="([^"]+)"[^>]*>(.*?)</a>', block, re.S)
        if not link:
            continue
        target = html.unescape(link.group(1))
        match = re.search(r"uddg=([^&]+)", target)
        address = urllib.parse.unquote(match.group(1)) if match else target
        snippet = re.search(r'class="result__snippet"[^>]*>(.*?)</a>', block, re.S)
        clean = lambda text: html.unescape(re.sub(r"<[^>]+>", "", text or "")).strip()
        found.append((clean(link.group(2)), address, clean(snippet.group(1) if snippet else "")))
    return found


def page_of(address):
    """(slug, canonical address) when `address` is a Facebook page or group; else None."""
    parts = urllib.parse.urlsplit(address)
    if not re.search(r"(^|\.)facebook\.com$", parts.hostname or "", re.I) or NOT_A_PAGE.search(parts.path):
        return None
    segments = [s for s in parts.path.split("/") if s]
    if not segments:
        return None
    if segments[0] == "groups" and len(segments) > 1:
        return "groups/" + segments[1], "https://www.facebook.com/groups/" + segments[1]
    if segments[0] in ("p", "people") and len(segments) > 1:
        return "/".join(segments[:3 if segments[0] == "people" else 2]), "https://www.facebook.com/" + "/".join(segments[:3 if segments[0] == "people" else 2])
    if segments[0] in ("pages",) and len(segments) > 2:
        return "pages/" + segments[-1], "https://www.facebook.com/pages/" + "/".join(segments[1:3])
    if re.fullmatch(r"[A-Za-z0-9.\-_]{3,}", segments[0]) and segments[0] not in ("watch", "events", "login", "help", "policies", "profile.php"):
        return segments[0].lower(), "https://www.facebook.com/" + segments[0]
    return None


def clean_name(title):
    title = re.sub(r"\s*[|\-–·]\s*(Facebook|Home|Início|Publicações|Posts|Fotos|Photos|Vídeos|Videos).*$", "", title, flags=re.I)
    return re.sub(r"\s+", " ", re.sub(r"[^\w .,&'’()/-]", "", title)).strip()[:70]


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--pause", type=float, default=7)
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--max-queries", type=int, default=0)
    args = parser.parse_args()

    names = list(dict.fromkeys(p.strip() for p in places.PLACES if p.strip()))
    place_words = sorted({fold(p) for p in names if fold(p) not in ("portugal", "madeira", "santa cruz", "viana", "figueira")}, key=len, reverse=True)
    local = [t.format(p=p) for p in names for t in TEMPLATES]
    random.Random(11).shuffle(local)
    queries = GLOBAL_QUERIES + local
    state = read_state()
    done = set(state["done"])
    known = {e["key"] for e in social_lists.read("facebook")}
    known_names = {re.sub(r"\W+", "", fold(e["name"])) for e in social_lists.read("facebook")}
    todo = [q for q in queries if q not in done]
    if args.max_queries:
        todo = todo[:args.max_queries]
    added = 0
    failures = 0
    print("%d pesquisas por fazer (%d já feitas); %d páginas já na lista" % (len(todo), len(done), len(known)), flush=True)
    for number, query in enumerate(todo, 1):
        try:
            results = search(query)
            failures = 0
        except (urllib.error.URLError, RuntimeError, OSError) as error:
            failures += 1
            print("[%d/%d] erro em «%s»: %s" % (number, len(todo), query, str(error)[:100]), flush=True)
            if failures >= 4:
                print("Demasiados erros seguidos (o motor pode ter pedido verificação): paro; volte a correr mais tarde, retoma daqui.", flush=True)
                break
            time.sleep(60 * failures)
            continue
        fresh = 0
        is_global = query in GLOBAL_QUERIES
        for title, address, snippet in results:
            page = page_of(address)
            if not page or not ADVENTIST.search(title + " " + snippet):
                continue
            slug, canonical = page
            name = clean_name(title) or slug
            text = fold(name + " " + snippet)
            portuguese = is_global or manual_transcripts.region_of(name) == "pt" or "portugal" in text or any(re.search(r"\b%s\b" % re.escape(w), text) for w in place_words)
            if manual_transcripts.BRAZIL_PLACES.search(text) and "portugal" not in text:
                portuguese = False
            slot = state["candidates"].setdefault(slug, {"name": name, "url": canonical, "pt": portuguese, "queries": []})
            if query not in slot["queries"]:
                slot["queries"].append(query)
            key = social_lists.entry_of("facebook", canonical)
            key = key["key"] if key else slug
            nkey = re.sub(r"\W+", "", fold(name))
            if portuguese and key not in known and nkey not in known_names:
                known.add(key)
                known_names.add(nkey)
                fresh += 1
                added += 1
                print("   + %s - %s" % (name, canonical), flush=True)
                if not args.dry_run:
                    with social_lists.FILES["facebook"].open("a", encoding="utf-8") as handle:
                        if added == 1:
                            handle.write("\n# Encontradas por discover_facebook_pages.py (%s)\n" % datetime.date.today().strftime("%d-%m-%Y"))
                        handle.write("%s - %s\n" % (name, canonical))
        if not args.dry_run:
            done.add(query)
            state["done"] = sorted(done)
            write_state(state)
        print("[%d/%d] %s: %d resultados, %d páginas novas (total %d)" % (number, len(todo), query, len(results), fresh, added), flush=True)
        time.sleep(args.pause + random.random() * args.pause)
    print("Acrescentadas a pages.txt: %d%s" % (added, " (dry-run)" if args.dry_run else ""), flush=True)
    print("Candidatos sem sinais de Portugal (ver à mão em discovery-state.json): %d" % sum(1 for v in state["candidates"].values() if not v["pt"]), flush=True)


if __name__ == "__main__":
    main()
