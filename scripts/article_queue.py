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

QUEUE_FILE = sites.ARTICLES_DIR / "queue.json"
USER_AGENT = "Mozilla/5.0 (compatible; bible-webapp-articles/1.0; personal Bible study)"
LOCK = threading.Lock()
HOST_GATE = threading.Lock()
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
            site_id, name, _ = capture.site_of(url)
            title = title or urllib.parse.unquote(urllib.parse.urlsplit(url).path.strip("/").rsplit("/", 1)[-1]).replace("-", " ") or url
            data["items"][url] = {"url": url, "title": title,
                                  "site": site_id, "siteName": name, "status": "new",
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


def listing(site="", show="", query="", limit=300):
    """The items to show: those of one site, in one state ("" = still to download), with a title filter."""
    data = load()
    items = list(data["items"].values())
    counts, per_site = {s: 0 for s in STATUSES}, {}
    for item in items:
        counts[item["status"]] = counts.get(item["status"], 0) + 1
        entry = per_site.setdefault(item["site"], {"id": item["site"], "name": item.get("siteName") or item["site"],
                                                  "total": 0, "saved": 0})
        entry["total"] += 1
        entry["saved"] += item["status"] == "saved"
    if site:
        items = [i for i in items if i["site"] == site]
    wanted = {"": ("new", "failed", "blocked"), "all": STATUSES}.get(show, (show,))
    items = [i for i in items if i["status"] in wanted]
    words = [w for w in re.split(r"\s+", query.lower().strip()) if w]
    if words:
        items = [i for i in items if all(w in (i.get("title") or i["url"]).lower() for w in words)]
    items.sort(key=lambda i: (i.get("date") or "", i["url"]), reverse=True)
    return {"items": items[:limit], "shown": len(items), "counts": counts,
            "sites": sorted(per_site.values(), key=lambda s: -s["total"])}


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
    except ValueError as error:
        mark(url, "failed", error=str(error))
        raise
    mark(url, "saved", title=result["title"], book=result["id"])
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
                    todo.append(loc)
                elif not re.search(r"\.(jpe?g|png|gif|webp|pdf|mp3|mp4|zip)(\?|$)", loc, re.I):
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
