#!/usr/bin/env python3
"""The queue of articles to download (artigo-captura.html), like the queue of videos of transcricoes.html.

Articles come from three places: a site that lists them (a WordPress API or a sitemap, read here),
links collected in the browser from any archive page (the "Recolher ligações" bookmark), or links
pasted by hand. Each item is downloaded by the server when the site lets scripts in; when it does not
(a bot check, 403, 429) the item is marked "blocked" and is captured from the person's browser with the
"Guardar artigo" bookmark instead (article_capture.py). A site's robots.txt and its crawl delay are
respected and a bot check is never worked around.

The queue is data/articles/queue.json: {"items": {url: {url, title, site, status, ...}}}; status is
new, saved, blocked, failed or skipped.
"""

import json
import os
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import urllib.robotparser
import xml.etree.ElementTree as ET
from pathlib import Path

import article_capture as capture
import import_article_sites as sites
import verse_filter

QUEUE_FILE = sites.ARTICLES_DIR / "queue.json"
USER_AGENT = "Mozilla/5.0 (compatible; bible-webapp-articles/1.0; personal Bible study)"
class _Lock:
    """Thread lock plus a file lock, so the server and the offline script can share the queue."""
    def __init__(self):
        self.thread = threading.Lock()
        self.file = None

    def __enter__(self):
        import fcntl
        self.thread.acquire()
        self.file = open(str(QUEUE_FILE) + ".lock", "w")
        fcntl.flock(self.file, fcntl.LOCK_EX)

    def __exit__(self, *exc):
        self.file.close()
        self.thread.release()


LOCK = _Lock()
HOST_GATE = threading.Lock()  # guards HOST_LOCKS; each site has its own lock, so sites go in parallel
HOST_LOCKS = {}
LAST_REQUEST = {}
ROBOTS = {}
MAX_PAGE_BYTES = 6 * 1024 * 1024
WALL = re.compile(r"Vercel Security Checkpoint|Just a moment\.\.\.|cf-browser-verification|Attention Required|"
                  r"Checking your browser|Enable JavaScript and cookies to continue|captcha", re.I)
STATUSES = ("new", "saved", "blocked", "failed", "skipped")


class Blocked(Exception):
    """The site refuses scripts (bot check, 403, 429, robots.txt): capture it from the browser."""


# ------------------------------------------------------------------ the queue file

def load():
    data = sites.read_json(QUEUE_FILE, {})
    return data if isinstance(data, dict) and isinstance(data.get("items"), dict) else {"items": {}}


def store(data):
    sites.write_json(QUEUE_FILE, data, indent=0)


def clean_url(url):
    parts = urllib.parse.urlsplit(str(url or "").strip())
    if parts.scheme not in ("http", "https") or not parts.hostname:
        return ""
    path = parts.path or "/"
    return urllib.parse.urlunsplit((parts.scheme, parts.netloc.lower(), path, parts.query, ""))


STOP = {
    "por": "de a o que para com uma os não em do da no na é um as dos das por mais como se ao seu sua pelo pela são foi está também"
           " entre sobre nos nas ou mas já só ser quando".split(),
    "spa": "de la el que en los las para con una del por es se un al su sus más como pero también entre sobre este esta ese"
           " cómo qué nuestra nuestro desde hasta ser fue son".split(),
    "eng": "the of and to in is for that with on are by as be this from you your how why what who we our it at an or not"
           " about have has will can".split(),
    "oth": "der die und das ist nicht mit ein den von für auf im zu le la les des est une pour que dans et du en un il"
           " sono che della per una di il lo gli le del een het van de en voor niet och att som det en".split(),
}
OTHER_TLDS = set("de at fr ru ua ro hr jp nl no dk se fi pl cz sk hu gr tr kr cn tw hk it rs bg lt lv ee si by kz id vn th my ph"
                 " lk in pk bd mm".split())
POR_TLDS, SPA_TLDS = {"br", "pt", "ao", "mz", "cv"}, set("es ar mx cl co pe uy py bo ec ve gt hn cu do sv ni cr pa".split())
OTHER_CODES = set("de fr ru uk ro hr ja jp nl no da dk sv fi pl cs sk hu el gr tr ko zh it sr bg lt lv et sl be kk id vi th ms"
                  " hi ta te ml bn my tl fil sw am ar he fa".split())
PATH_CODES = {"pt": "por", "pt-br": "por", "pt-pt": "por", "por": "por", "es": "spa", "es-es": "spa", "es-mx": "spa",
              "spa": "spa", "en": "eng", "en-us": "eng", "en-gb": "eng", "eng": "eng"}


def guess_language(url, title="", default="eng"):
    """eng / por / spa, or "oth" for any other language: from the address, the title, the site's country."""
    parts = urllib.parse.urlsplit(url)
    host = (parts.hostname or "").lower()
    segments = [x for x in parts.path.lower().split("/") if x][:2] + host.split(".")[:1]
    for segment in segments:
        if segment in PATH_CODES:
            return PATH_CODES[segment]
        if segment in OTHER_CODES and len(segment) <= 3:
            return "oth"
    text = title or urllib.parse.unquote(parts.path.rsplit("/", 1)[-1]).replace("-", " ")
    if re.search(r"[\u0400-\u04ff\u0590-\u06ff\u0900-\u0dff\u0e00-\u0e7f\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]", text):
        return "oth"
    words = re.findall(r"[a-zà-ÿ]+", text.lower())
    scores = {k: sum(w in v for w in words) for k, v in STOP.items()}
    if len(words) >= 3:
        best = max(scores, key=scores.get)
        if scores[best] >= 2 and sorted(scores.values())[-2] < scores[best]:
            return best
    tld = host.rsplit(".", 1)[-1]
    if tld in POR_TLDS:
        return "por"
    if tld in SPA_TLDS:
        return "spa"
    if tld in OTHER_TLDS:
        return "oth"
    return default if default in ("eng", "por", "spa") else "eng"


NOISE_SEGMENTS = set("""contact contact-us contactus about about-us aboutus donate donation donations give giving privacy privacy-policy
terms terms-of-use terms-and-conditions cookie cookies cookie-policy login log-in register signup sign-up account my-account cart
checkout basket search tag tags category categories author authors page feed comments wp-content wp-admin wp-json wp-login.php
sitemap faq faqs careers jobs staff team our-team directory locations location find-a-church events event calendar subscribe
newsletter unsubscribe thank-you thanks 404 attachment attachments product product-category product-tag shop store""".split())
NOISE_SUBSITEMAPS = ("page-sitemap", "pages-sitemap", "product", "category", "categories", "tag", "tags", "author", "user",
                     "attachment", "elementor", "wp_template", "nav_menu", "location", "event", "staff", "team", "taxonomy")


def is_noise(url):
    """True for addresses that are not articles: the home page, contact/donate/about pages, tag and category lists…"""
    parts = urllib.parse.urlsplit(url)
    segments = [x.lower() for x in parts.path.split("/") if x]
    if not segments or re.search(r"(^|&)(s|replytocom|share|print)=", parts.query):
        return True
    if any(x in NOISE_SEGMENTS for x in segments[:2]) or (segments and segments[-1] in NOISE_SEGMENTS):
        return True
    return bool(re.fullmatch(r"page|\d{1,3}", segments[-1]) and len(segments) > 1 and segments[-2] == "page")


def add(links, source=""):
    """Add [{url, title}] (or plain addresses) to the queue; returns {"added": n, "known": n}."""
    added = known = 0
    with LOCK:
        data = load()
        for link in links:
            url = clean_url(link.get("url") if isinstance(link, dict) else link)
            if not url:
                continue
            if url in data["items"]:
                known += 1
                continue
            title = re.sub(r"\s+", " ", str(link.get("title") or "")).strip()[:300] if isinstance(link, dict) else ""
            site_id, name, default_language = capture.site_of(url)
            title = title or urllib.parse.unquote(urllib.parse.urlsplit(url).path.strip("/").rsplit("/", 1)[-1]).replace("-", " ") or url
            data["items"][url] = {"url": url, "title": title,
                                  "site": site_id, "siteName": name, "status": "new",
                                  "lang": guess_language(url, title, default_language),
                                  "date": (link.get("date") or "")[:10] if isinstance(link, dict) else ""}
            added += 1
        store(data)
    return {"added": added, "known": known}


def mark(url, status, **extra):
    url = clean_url(url)
    with LOCK:
        data = load()
        item = data["items"].get(url)
        if item is None:
            return
        item["status"] = status
        item.pop("error", None)
        item.update(extra)
        store(data)


def reconcile(urls_kept):
    """Items marked saved whose article is no longer in any issue file become skipped (one pass over the queue)."""
    changed = 0
    with LOCK:
        data = load()
        for url, item in data["items"].items():
            if item["status"] == "saved" and url not in urls_kept:
                item["status"] = "skipped"
                item["error"] = "O artigo não cita versículos da Bíblia, por isso foi removido."
                changed += 1
        store(data)
    return changed


def presets():
    """The ready-made sites (scripts/article_sites.json): [{kind: wordpress|sitemap, base, name}]."""
    return json.loads((Path(__file__).with_name("article_sites.json")).read_text(encoding="utf-8"))


def listing(site="", show="", query="", limit=300, lang=""):
    """The items to show: those of one site, in one state ("" = still to download), with a title filter."""
    data = load()
    items = list(data["items"].values())
    counts, per_site = {s: 0 for s in STATUSES}, {}
    for item in items:
        if not site or item["site"] == site:
            counts[item["status"]] = counts.get(item["status"], 0) + 1
        entry = per_site.setdefault(item["site"], {"id": item["site"], "name": item.get("siteName") or item["site"],
                                                  "total": 0, "saved": 0})
        entry["total"] += 1
        entry["saved"] += item["status"] == "saved"
    for preset in presets():  # the ready-made sites show up even before their first article
        site_id, name, _ = capture.site_of(preset["base"])
        entry = per_site.setdefault(site_id, {"id": site_id, "name": name, "total": 0, "saved": 0})
        entry["name"], entry["preset"] = preset["name"], {"kind": preset["kind"], "base": preset["base"]}
    if site:
        items = [i for i in items if i["site"] == site]
    if lang:
        wanted_langs = {"three": ("eng", "por", "spa")}.get(lang, (lang,))
        items = [i for i in items if i.get("lang", "eng") in wanted_langs]
    wanted = {"": ("new", "failed", "blocked"), "all": STATUSES}.get(show, (show,))
    items = [i for i in items if i["status"] in wanted]
    words = [w for w in re.split(r"\s+", query.lower().strip()) if w]
    if words:
        items = [i for i in items if all(w in (i.get("title") or i["url"]).lower() for w in words)]
    items.sort(key=lambda i: (i["status"] == "new", i.get("date") or "", i["url"]), reverse=True)  # untried first
    return {"items": items[:limit], "shown": len(items), "counts": counts,
            "sites": sorted(per_site.values(), key=lambda s: (-s["total"], s["name"].lower()))}


def site_progress(lang="three"):
    """For each site: how many of its queued articles are done. Done = saved, cited no verse (skipped); the others
    (new, failed, blocked) are still to do. The ready-made sites with nothing queued yet are listed too."""
    wanted_langs = {"three": ("eng", "por", "spa"), "all": None}.get(lang, (lang,))
    per_site = {}
    for item in load()["items"].values():
        if wanted_langs and item.get("lang", "eng") not in wanted_langs:
            continue
        entry = per_site.setdefault(item["site"], {"id": item["site"], "name": item.get("siteName") or item["site"],
                                                  "total": 0, "saved": 0, "skipped": 0, "blocked": 0, "failed": 0, "new": 0})
        entry["total"] += 1
        entry[item["status"]] = entry.get(item["status"], 0) + 1
    for preset in presets():
        site_id, name, _ = capture.site_of(preset["base"])
        entry = per_site.setdefault(site_id, {"id": site_id, "name": name, "total": 0, "saved": 0, "skipped": 0,
                                              "blocked": 0, "failed": 0, "new": 0})
        entry["name"], entry["preset"] = preset["name"], {"kind": preset["kind"], "base": preset["base"]}
    out = []
    for entry in per_site.values():
        entry["finished"] = entry["saved"] + entry["skipped"]
        out.append(entry)
    return sorted(out, key=lambda e: (-e["total"], e["name"].lower()))


# ------------------------------------------------------------------ polite fetching

def robots_allows(url):
    parts = urllib.parse.urlsplit(url)
    origin = f"{parts.scheme}://{parts.netloc}"
    if origin not in ROBOTS:
        parser = urllib.robotparser.RobotFileParser()
        try:
            request = urllib.request.Request(origin + "/robots.txt", headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(request, timeout=20) as response:
                parser.parse(response.read().decode("utf-8", "replace").splitlines())
        except urllib.error.HTTPError as error:
            parser.parse([] if error.code in (404, 410) else ["User-agent: *", "Disallow: /"])
        except (urllib.error.URLError, TimeoutError, OSError):
            parser.parse([])
        ROBOTS[origin] = parser
    parser = ROBOTS[origin]
    return parser.can_fetch(USER_AGENT, url), parser.crawl_delay(USER_AGENT) or 0


def get(url, accept="text/html,application/xhtml+xml"):
    """GET one page, one request at a time per site, waiting the site's crawl delay (at least a second)."""
    allowed, delay = robots_allows(url)
    if not allowed:
        raise Blocked("O robots.txt do site não permite a descarga automática.")
    host = urllib.parse.urlsplit(url).netloc
    with HOST_GATE:
        host_lock = HOST_LOCKS.setdefault(host, threading.Lock())
    with host_lock:
        wait = max(1.0, min(float(delay), 15.0)) - (time.time() - LAST_REQUEST.get(host, 0))
        if wait > 0:
            time.sleep(wait)
        LAST_REQUEST[host] = time.time()
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": accept, "Accept-Language": "pt,en;q=0.8"})
    try:
        with urllib.request.urlopen(request, timeout=45) as response:
            body = response.read(MAX_PAGE_BYTES)
            charset = response.headers.get_content_charset() or "utf-8"
            return body.decode(charset, "replace"), response.headers
    except urllib.error.HTTPError as error:
        if error.code in (401, 403, 429, 503):
            raise Blocked(f"O site recusou o pedido automático (HTTP {error.code}).") from None
        raise ValueError(f"O site respondeu HTTP {error.code}.") from None
    except (urllib.error.URLError, TimeoutError, OSError) as error:
        raise ValueError(f"Não foi possível ligar ao site: {error}") from None


# ------------------------------------------------------------------ reading an article page

def meta(html, *names):
    for name in names:
        for pattern in (rf'<meta[^>]+(?:property|name)=["\']{re.escape(name)}["\'][^>]*content=["\']([^"\']*)["\']',
                        rf'<meta[^>]+content=["\']([^"\']*)["\'][^>]*(?:property|name)=["\']{re.escape(name)}["\']'):
            found = re.search(pattern, html, re.I)
            if found and found.group(1).strip():
                return sites.html.unescape(found.group(1)).strip()
    return ""


def best_block(html):
    """The page's main text block: the longest <article>, else <main>, else the body."""
    for tag in ("article", "main"):
        blocks = re.findall(rf"<{tag}\b.*?</{tag}\s*>", html, re.S | re.I)
        blocks = [b for b in blocks if len(re.sub(r"<[^>]+>", "", b)) > 600]
        if blocks:
            return max(blocks, key=len)
    found = re.search(r"<body\b.*?</body\s*>", html, re.S | re.I)
    return found.group(0) if found else html


def read_page(html, url):
    """{title, author, date, language, paragraphs} of an article's HTML (no parser library needed)."""
    block = best_block(html)
    for tag in ("aside", "footer", "header", "nav", "form", "dialog"):
        block = re.sub(rf"<{tag}\b.*?</{tag}\s*>", " ", block, flags=re.S | re.I)
    paragraphs = sites.paragraphs_of(block)
    heading = re.search(r"<h1\b[^>]*>(.*?)</h1\s*>", html, re.S | re.I)
    title = (meta(html, "og:title") or (sites.clean(heading.group(1)) if heading else "") or
             sites.clean((re.search(r"<title[^>]*>(.*?)</title\s*>", html, re.S | re.I) or [None, ""])[1]))
    paragraphs = [p for p in paragraphs if p != title]
    date = meta(html, "article:published_time", "date", "DC.date", "og:article:published_time")
    if not date:
        found = re.search(r'"datePublished"\s*:\s*"([^"]+)"', html) or re.search(r'<time[^>]+datetime=["\']([^"\']+)', html, re.I)
        date = found.group(1) if found else ""
    language = (re.search(r"<html[^>]+lang=[\"']([^\"']+)", html, re.I) or [None, ""])[1]
    return {"url": url, "title": title, "author": meta(html, "author", "article:author"), "date": date,
            "language": language, "paragraphs": paragraphs}


def fetch_page(url):
    url = clean_url(url)
    if not url:
        raise ValueError("Endereço inválido.")
    html, _ = get(url)
    if WALL.search(html[:6000]) and len(re.sub(r"<[^>]+>", "", html)) < 6000:
        raise Blocked("O site pede uma verificação de navegador.")
    return read_page(html, url)


def fetch(url):
    """Download one queued article and add it to the library; Blocked when the site refuses scripts."""
    url = clean_url(url)
    try:
        page = fetch_page(url)
        result = capture.save(page)
    except Blocked as error:
        mark(url, "blocked", error=str(error))
        raise
    except verse_filter.NoVerses as error:
        mark(url, "skipped", error=str(error))
        raise
    except ValueError as error:
        mark(url, "failed", error=str(error))
        raise
    mark(url, "saved", title=result["title"], book=result["id"])
    return result


def fetch_saved(url, page):
    """Save a page already downloaded (see fetch); NoVerses / ValueError leave the queue untouched, the caller marks it."""
    result = capture.save(page)
    mark(clean_url(url), "saved", title=result["title"], book=result["id"])
    return result


def text_of(url):
    """The text to preview: the saved article, else the page read live (not saved)."""
    url = clean_url(url)
    item = load()["items"].get(url) or {}
    if item.get("status") == "saved" and item.get("book"):
        match = re.match(r"magazine-(.+)-(\d{4}-\d{2}-[a-z]{3})$", item["book"])
        issue = sites.read_json(sites.ARTICLES_DIR / match.group(1) / "issues" / f"{match.group(2)}.json", None) if match else None
        for article in (issue or {}).get("articles", []):
            if article.get("url") == url:
                return dict(article, saved=True, book=item["book"], href="study-library.html?collection=magazine&studyBook=" + item["book"])
    page = fetch_page(url)
    return dict(page, saved=False)


# ------------------------------------------------------------------ finding articles

def discover_wordpress(base, cursor=0, pages=5):
    """Articles of a WordPress site (its REST API): posts and, when there are any, the blogs' posts."""
    base = base.rstrip("/")
    types = ["posts"] + (["blog-post"] if "novotempo.com" in base else [])
    kind, page = divmod(int(cursor or 0), 100000)
    links, total_pages = [], None
    while kind < len(types) and len(links) < pages * 100:
        query = urllib.parse.urlencode({"per_page": 100, "page": page + 1, "orderby": "date", "order": "desc",
                                        "_fields": "id,date,link,title"})
        try:
            text, headers = get(f"{base}/wp-json/wp/v2/{types[kind]}?{query}", accept="application/json")
        except ValueError as error:
            if "HTTP 400" in str(error):  # past the last page
                kind, page = kind + 1, 0
                continue
            raise
        for post in json.loads(text):
            links.append({"url": post.get("link"), "title": sites.clean((post.get("title") or {}).get("rendered") or ""),
                          "date": post.get("date") or ""})
        total_pages = int(headers.get("X-WP-TotalPages") or 1)
        page += 1
        if page >= total_pages:
            kind, page = kind + 1, 0
    result = add(links)
    result["next"] = kind * 100000 + page if kind < len(types) else None
    return result


def discover_sitemap(base, cursor=0, limit=3000):
    """Addresses listed in a site's sitemap.xml (and the sitemaps it points to)."""
    base = base.rstrip("/")
    todo = [base + "/sitemap.xml"] if not base.endswith(".xml") else [base]
    urls, seen = [], set()
    while todo and len(urls) < limit:
        sitemap = todo.pop(0)
        if sitemap in seen:
            continue
        seen.add(sitemap)
        text, _ = get(sitemap, accept="application/xml,text/xml")
        try:
            root = ET.fromstring(text.encode("utf-8"))
        except ET.ParseError:
            raise ValueError("O sitemap não é um XML válido.") from None
        for node in root.iter():
            tag = node.tag.rsplit("}", 1)[-1]
            if tag == "loc" and node.text:
                loc = node.text.strip()
                if loc.endswith(".xml") or ".xml?" in loc or "sitemap" in loc.rsplit("/", 1)[-1]:
                    if not any(word in loc.rsplit("/", 1)[-1].lower() for word in NOISE_SUBSITEMAPS):
                        todo.append(loc)  # skips the sitemaps of pages, products, tags, authors…
                elif not re.search(r"\.(jpe?g|png|gif|webp|pdf|mp3|mp4|zip)(\?|$)", loc, re.I) and not is_noise(loc):
                    urls.append(loc)
    return dict(add([{"url": u} for u in urls[:limit]]), next=None)


def discover(source, base="", cursor=0):
    if source == "novotempo":
        return discover_wordpress("https://www.novotempo.com", cursor)
    if source == "wordpress":
        return discover_wordpress(base, cursor)
    if source == "sitemap":
        return discover_sitemap(base, cursor)
    raise ValueError("Fonte desconhecida.")


def relabel():
    """Give every queued item the site its address belongs to (after the site list changed)."""
    changed = 0
    with LOCK:
        data = load()
        for item in data["items"].values():
            site_id, name, default_language = capture.site_of(item["url"])
            language = guess_language(item["url"], item.get("title") or "", default_language)
            if (item.get("site"), item.get("siteName"), item.get("lang")) != (site_id, name, language):
                item["site"], item["siteName"], item["lang"] = site_id, name, language
                changed += 1
        store(data)
    return changed


def purge_noise():
    """Drop the not yet downloaded items whose address is no article; returns how many."""
    with LOCK:
        data = load()
        drop = [u for u, i in data["items"].items() if i["status"] in ("new", "failed", "skipped") and is_noise(u)]
        for u in drop:
            del data["items"][u]
        store(data)
    return len(drop)
