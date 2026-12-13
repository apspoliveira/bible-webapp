#!/usr/bin/env python3
"""Index GRI article titles and links without copying article texts."""

import json
import re
import sys
import tempfile
import time
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from urllib.request import Request, urlopen

BASE = "https://www.grisda.org"
OUTPUT = Path(__file__).resolve().parent.parent / "data" / "grisda-articles.json"


def safe_url(url):
    parsed = urlsplit(url)
    if parsed.scheme != "https" or parsed.netloc != "www.grisda.org":
        raise ValueError(f"Endereço fora do site GRI: {url}")
    return url


class ArticleIndexParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.div_depth = 0
        self.card_depth = None
        self.anchor = None
        self.heading = None
        self.articles = []
        self.next_url = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "link" and "next" in attrs.get("rel", "").split():
            if self.next_url:
                raise ValueError("Mais de uma ligação para a página seguinte.")
            self.next_url = safe_url(urljoin(BASE, attrs["href"]))
        if tag == "div":
            self.div_depth += 1
            if self.card_depth is None and "grid-line" in attrs.get("class", "").split():
                self.card_depth = self.div_depth
        if self.card_depth is not None:
            if tag == "a":
                self.anchor = attrs.get("href")
            elif tag == "h3" and self.anchor:
                self.heading = []

    def handle_data(self, data):
        if self.heading is not None:
            self.heading.append(data)

    def handle_endtag(self, tag):
        if tag == "h3" and self.heading is not None:
            title = re.sub(r"\s+", " ", "".join(self.heading)).strip()
            if not title:
                raise ValueError("Título de artigo vazio.")
            self.articles.append({"title": title, "url": safe_url(urljoin(BASE, self.anchor))})
            self.heading = None
        elif tag == "a":
            self.anchor = None
        elif tag == "div":
            if self.div_depth == self.card_depth:
                self.card_depth = None
            self.div_depth -= 1


def collect():
    url = BASE + "/articles"
    visited = set()
    articles = []
    seen = set()
    while url:
        if url in visited or len(visited) >= 1000:
            raise ValueError("Paginação circular ou excessiva.")
        visited.add(url)
        request = Request(url, headers={"User-Agent": "BibleStudyArticleIndex/1.0"})
        with urlopen(request, timeout=30) as response:
            safe_url(response.geturl())
            html = response.read().decode("utf-8")
        parser = ArticleIndexParser()
        parser.feed(html)
        if not parser.articles:
            raise ValueError(f"Não foram encontrados artigos em {url}.")
        for article in parser.articles:
            if article["url"] not in seen:
                seen.add(article["url"])
                articles.append(article)
        print(f"Página {len(visited)}: {len(parser.articles)} artigos", flush=True)
        url = parser.next_url
        if url:
            time.sleep(0.2)
    return {
        "version": 1,
        "source": BASE + "/articles",
        "pages": len(visited),
        "articles": articles,
    }


def main():
    data = collect()
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=OUTPUT.parent,
                                         prefix="grisda-", suffix=".tmp", delete=False) as handle:
            temporary = Path(handle.name)
            json.dump(data, handle, ensure_ascii=False, indent=2)
            handle.write("\n")
        temporary.replace(OUTPUT)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)
    print(f"{len(data['articles'])} artigos indexados em {OUTPUT}")


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(f"Não foi possível atualizar o índice GRI: {error}", file=sys.stderr)
        sys.exit(1)
