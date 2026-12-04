#!/usr/bin/env python3
"""Import individually marked public-domain hymns from the 1852 Advent hymnal."""

import html
import json
import re
from urllib.parse import urljoin, urlparse

from import_poetry import assign_verses, build_study_book, fetch, html_to_text, write_json
from study_book_paths import STUDY_BOOK_DIR, book_path

SOURCE = "https://www.adventhymnals.org/hymns-for-second-advent-believers/"
BOOK_ID = "music-hymns-second-advent-1852"
TITLE = "Hymns for Second Advent Believers (1852)"


def hymn_urls(markup):
    paths = re.findall(r'<li class="ah-row"[^>]*><a href="([^"]+)"', markup)
    if not paths:
        raise ValueError("Não foram encontrados hinos na página do hinário.")
    urls = []
    for path in paths:
        url = urljoin(SOURCE, html.unescape(path))
        parsed = urlparse(url)
        if parsed.netloc != urlparse(SOURCE).netloc or not parsed.path.startswith(
                "/hymns-for-second-advent-believers/hymn-"):
            raise ValueError(f"Endereço de hino inesperado: {url}")
        if url not in urls:
            urls.append(url)
    if len(urls) != len(paths):
        print(f"Aviso: {len(paths) - len(urls)} entradas repetem o mesmo endereço; guardadas uma vez.")
    return urls


def parse_hymn(markup, url):
    copyright_match = re.search(r'<p class="ah-copy">([^<]+)</p>', markup)
    if not copyright_match:
        raise ValueError(f"Não foi possível verificar os direitos: {url}")
    if html.unescape(copyright_match.group(1)).strip() != "Public Domain":
        return None
    scripts = re.findall(r'<script type="application/ld\+json">(.*?)</script>', markup, re.S)
    compositions = [value for value in (json.loads(script) for script in scripts)
                    if isinstance(value, dict) and value.get("@type") == "MusicComposition"]
    if len(compositions) != 1:
        raise ValueError(f"Metadados de hino inválidos: {url}")
    hymn = compositions[0]
    lyrics = hymn.get("lyrics", {}).get("text")
    if (str(hymn.get("dateCreated")) != "1852" or not isinstance(hymn.get("position"), int)
            or not isinstance(hymn.get("name"), str) or not isinstance(lyrics, str) or not lyrics.strip()):
        raise ValueError(f"Letra ou metadados incompletos: {url}")
    scripture = re.search(r"<dt>Scripture</dt><dd>(.*?)</dd>", markup, re.S)
    scripture_text = html_to_text(scripture.group(1)) if scripture else ""
    author = hymn.get("author")
    author_name = author.get("name") if isinstance(author, dict) else None
    details = [f"Fonte: {url}", "Hinário publicado em 1852; domínio público segundo a fonte."]
    if author_name:
        details.append(f"Autor da letra: {author_name}")
    if scripture_text:
        details.append(f"Passagem indicada pela fonte: {scripture_text}")
    return {
        "title": f"{hymn['position']}. {hymn['name']}",
        "subtitle": "\n".join(details),
        "text": lyrics.strip(),
        "comments": [],
    }, scripture_text


def main():
    listing, _ = fetch(SOURCE)
    urls = hymn_urls(listing.decode("utf-8"))
    poems, headings, skipped = [], [], 0
    for index, url in enumerate(urls, 1):
        body, _ = fetch(url)
        result = parse_hymn(body.decode("utf-8"), url)
        if result is None:
            skipped += 1
        else:
            poem, scripture = result
            poems.append(poem)
            headings.append(scripture)
        if index % 20 == 0 or index == len(urls):
            print(f"Verificados {index}/{len(urls)} hinos ({skipped} não marcados como domínio público).", flush=True)
    if not poems:
        raise ValueError("Nenhum hino foi marcado como domínio público; catálogo não alterado.")
    assign_verses(poems, headings)
    study_book = build_study_book(BOOK_ID, TITLE, poems)
    write_json(book_path(BOOK_ID), study_book)
    write_json(STUDY_BOOK_DIR / "music.json", {
        "version": 1,
        "books": [{"id": BOOK_ID, "title": TITLE, "language": "eng",
                   "group": "Hinários históricos", "poems": len(poems)}],
    })
    associated = sum(bool(poem["verses"]) for poem in poems)
    print(f"Importados {len(poems)} hinos; {associated} com referências ou sugestões pesquisáveis.")


if __name__ == "__main__":
    main()
