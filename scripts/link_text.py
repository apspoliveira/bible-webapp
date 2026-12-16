"""Reads the text of the web pages a post links to (an article, a devotional), so that verses cited there count.

Used by the Facebook runner when neither the post's text nor its pictures cite a verse. Bounded on purpose: a few
links per post, only public http(s) pages (never the machine's own or private addresses), a size and time limit,
and only the readable text (scripts, menus and styles dropped)."""
import ipaddress
import re
import socket
import urllib.parse
import urllib.request
from html.parser import HTMLParser

MAX_LINKS = 2
MAX_BYTES = 1_500_000
MAX_CHARS = 8000
TIMEOUT = 10
AGENT = "Mozilla/5.0 (X11; Linux x86_64) Chrome/120 Safari/537.36"
SKIP_HOSTS = re.compile(r"(^|\.)(facebook\.com|fb\.com|instagram\.com|youtube\.com|youtu\.be|tiktok\.com|twitter\.com|x\.com|t\.me|wa\.me|whatsapp\.com|bit\.ly)$", re.I)
SKIP_EXT = re.compile(r"\.(jpe?g|png|gif|webp|svg|mp3|mp4|zip|pdf)(\?|$)", re.I)


def public(url):
    """True for an http(s) address of a public host (checks every address the name resolves to)."""
    parts = urllib.parse.urlsplit(url)
    if parts.scheme not in ("http", "https") or not parts.hostname or SKIP_HOSTS.search(parts.hostname) or SKIP_EXT.search(parts.path or ""):
        return False
    try:
        for info in socket.getaddrinfo(parts.hostname, parts.port or 80, proto=socket.IPPROTO_TCP):
            if not ipaddress.ip_address(info[4][0]).is_global:
                return False
    except (OSError, ValueError):
        return False
    return True


class _Text(HTMLParser):
    DROP = {"script", "style", "noscript", "nav", "header", "footer", "aside", "form", "svg", "iframe"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.depth, self.parts = 0, []

    def handle_starttag(self, tag, attrs):
        if tag in self.DROP:
            self.depth += 1

    def handle_endtag(self, tag):
        if tag in self.DROP and self.depth:
            self.depth -= 1
        elif tag in ("p", "li", "div", "br", "h1", "h2", "h3", "blockquote"):
            self.parts.append("\n")

    def handle_data(self, data):
        if not self.depth:
            self.parts.append(data)


class _NoRedirectToPrivate(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not public(newurl):
            return None
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def text_of_page(url):
    if not public(url):
        return ""
    opener = urllib.request.build_opener(_NoRedirectToPrivate)
    try:
        with opener.open(urllib.request.Request(url, headers={"User-Agent": AGENT, "Accept-Language": "pt,en;q=0.8"}), timeout=TIMEOUT) as response:
            if "html" not in (response.headers.get("Content-Type") or "").lower():
                return ""
            raw = response.read(MAX_BYTES)
            charset = response.headers.get_content_charset() or "utf-8"
    except (OSError, ValueError):
        return ""
    parser = _Text()
    try:
        parser.feed(raw.decode(charset, "replace"))
    except Exception:  # noqa: BLE001  (broken markup)
        return ""
    lines = [re.sub(r"\s+", " ", line).strip() for line in "".join(parser.parts).splitlines()]
    return "\n".join(line for line in lines if len(line) > 25)[:MAX_CHARS]


def text_of(urls, limit=MAX_LINKS):
    found = []
    for url in list(dict.fromkeys(urls or []))[:limit]:
        text = text_of_page(url)
        if text:
            found.append(text)
    return "\n\n".join(found)
