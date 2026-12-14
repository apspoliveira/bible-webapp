#!/usr/bin/env python3
"""Articles captured from pages that block scripts (artigo-captura.html).

Adventist Review, Hope Channel, Adventist World, AWR, adventist.org, the Adventist Archives…
refuse requests that are not made by a person's browser, so a bookmark in the browser reads
the article the person has open and sends it here. Each article is kept like the other sites'
(import_article_sites.py): data/articles/<site>/issues/<year-month>-<language>.json, and the
issue becomes a magazine in the study library (study-library.html?collection=magazine).
"""

import re
import time
import unicodedata
from pathlib import Path
from urllib.parse import urlsplit

import import_article_sites as sites
import verse_filter

# host (without www.) -> (site id, name in the library, language when the page does not say)
KNOWN_SITES = {
    "adventistreview.org": ("adventist-review", "Adventist Review", "eng"),
    "adventistworld.org": ("adventist-world", "Adventist World", "eng"),
    "hopetv.org": ("hope-channel", "Hope Channel", "eng"),
    "hopechannel.com": ("hope-channel", "Hope Channel", "eng"),
    "awr.org": ("awr", "Adventist World Radio", "eng"),
    "documents.adventistarchives.org": ("adventist-archives", "Adventist Archives", "eng"),
    "adventistarchives.org": ("adventist-archives", "Adventist Archives", "eng"),
    "adventist.org": ("adventist-org", "Adventist.org", "eng"),
    "adventistbiblicalresearch.org": ("biblical-research-institute", "Biblical Research Institute", "eng"),
    "adventistas.org": ("adventistas-org", "Adventistas.org", "por"),
    "cpb.com.br": ("cpb", "Casa Publicadora Brasileira", "por"),
    "novotempo.com": ("novotempo", "Novo Tempo", "por"),
    "revistaadventista.com.br": ("revista-adventista", "Revista Adventista", "por"),
    "ministrymagazine.org": ("ministry", "Ministry", "eng"),
    "whiteestate.org": ("white-estate", "Ellen G. White Estate", "eng"),
    "egwwritings.org": ("egw-writings", "Ellen G. White Writings", "eng"),
}
SUBDOMAINS = {"adventistarchives.org", "hopechannel.com"}  # sites whose subdomains belong to the same site
LANGUAGES = {"pt": "por", "es": "spa", "en": "eng", "fr": "fra", "de": "deu", "it": "ita", "ro": "ron", "ru": "rus"}
MAX_PARAGRAPHS, MAX_PARAGRAPH_CHARS, MIN_CHARS = 4000, 6000, 200


def slug(text):
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-")


def site_of(url):
    """(site id, name, default language) of an article address: a known site, else its host name."""
    parts = urlsplit(url)
    if parts.scheme not in ("http", "https") or not parts.hostname:
        raise ValueError("O endereço do artigo não é válido.")
    host = parts.hostname.lower()
    host = host[4:] if host.startswith("www.") else host
    for known, value in KNOWN_SITES.items():
        if host == known or (known in SUBDOMAINS and host.endswith("." + known)):
            return value
    return slug(host) or "outros", host, "eng"


def language_of(code, default):
    return LANGUAGES.get(re.split(r"[-_]", str(code or "").lower())[0], default)


def date_of(text):
    found = re.match(r"(\d{4})-(\d{2})-(\d{2})", str(text or ""))
    return found.group(0) if found and 1 <= int(found.group(2)) <= 12 else ""


def save(data):
    """Keep one captured article and add it to the library; returns what was stored."""
    if not isinstance(data, dict):
        raise ValueError("Pedido inválido.")
    url = re.sub(r"^http://", "https://", str(data.get("url") or "").strip())  # the library links https pages only
    site, name, default_language = site_of(url)
    paragraphs, seen = [], set()
    for paragraph in data.get("paragraphs") or []:
        text = re.sub(r"\s+", " ", str(paragraph)).strip()[:MAX_PARAGRAPH_CHARS]
        if text and text not in seen:
            seen.add(text)
            paragraphs.append(text)
    paragraphs = paragraphs[:MAX_PARAGRAPHS]
    if sum(len(p) for p in paragraphs) < MIN_CHARS:
        raise ValueError("Não encontrei texto no artigo. Selecione o texto na página (ou abra a versão para imprimir) "
                         "e carregue outra vez no favorito.")
    verse_filter.require("\n".join(paragraphs), "artigo")
    title = re.sub(r"\s+", " ", str(data.get("title") or "")).strip()[:300] or "(sem título)"
    language = language_of(data.get("language"), default_language)
    date = date_of(data.get("date")) or time.strftime("%Y-%m-%d")
    year, month = date[:4], date[5:7]
    key = f"{year}-{month}-{language}"
    path = sites.ARTICLES_DIR / site / "issues" / f"{key}.json"
    issue = sites.read_json(path, None) or {"site": site, "key": key, "title": f"{name}, {sites.month_title(year, month)}",
                                           "language": language, "url": "{0.scheme}://{0.netloc}".format(urlsplit(url)),
                                           "magazine": name, "articles": []}
    article = {"title": title, "author": re.sub(r"\s+", " ", str(data.get("author") or "")).strip()[:200],
               "date": date, "url": url, "paragraphs": paragraphs}
    issue["articles"] = [a for a in issue["articles"] if a.get("url") != url] + [article]
    sites.write_json(path, issue)
    sites.build_books(site, [key])
    identifier = sites.book_id(site, key)
    return {"id": identifier, "site": name, "title": title, "paragraphs": len(paragraphs),
            "characters": sum(len(p) for p in paragraphs), "issue": issue["title"], "articles": len(issue["articles"]),
            "href": "study-library.html?collection=magazine&studyBook=" + identifier}
