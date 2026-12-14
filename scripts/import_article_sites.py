#!/usr/bin/env python3
"""Download articles from Adventist websites and put them in the study library.

Each site keeps what was downloaded under data/articles/<site>/ (one JSON file
per issue: the articles' title, author, date, address and paragraphs), and
each issue becomes a magazine "issue" in the study library
(data/study-books/revistas/<site>/<id>.json, listed in
data/study-books/magazines.json, shown in study-library.html?collection=magazine),
one section per article, with a link back to the article's page.

    novotempo           Novo Tempo (https://www.novotempo.com, WordPress API): articles, news and
                        the blogs (health, family, Bible study); the audio pages have no text.
    ministry            Ministry, International Journal for Pastors (General
                        Conference Ministerial Association), 1928 to today:
                        https://www.ministrymagazine.org/archive/ (one issue per
                        month). Its robots.txt asks for 10 s between requests, so
                        the whole archive takes more than a day; it runs from the
                        newest issue back and can be stopped and resumed.
    licoes              Sabbath School lessons (Adventech API, MIT licence): every
                        quarterly still served in Portuguese, Spanish and English (adult
                        lesson, teacher, collegiate and Ellen White editions), one book each.
    amazing-facts       Amazing Facts (WordPress API): the free books and the Bible
                        studies, in English, Portuguese and Spanish.
    internet-archive    Books printed by the Church's publishing houses (Review and
                        Herald, Pacific Press, Southern Publishing…) that the Internet
                        Archive gives in full text (OCR), not the lending-only ones.
    ssnet               Sabbath School Net (https://ssnet.org): the daily lesson,
                        teaching aids and commentary, one "issue" per quarter of
                        the Sabbath School lesson (WordPress REST API).
    ssnet-paginas       Sabbath School Net: the site's pages (lesson archives,
                        resources, Bible study center, children and youth…),
                        one book per menu section; the stores are left out.
    ssnet-licoes        Sabbath School Net's old lesson archive (static HTML,
                        1996 to today): per quarter the adult lesson, the
                        teaching helps and the mission stories, one book each.
    inlightofthecross   In Light of the Cross (William Earnhardt): Bible study
                        guides and articles (WordPress), one book per year.
    myplacewithjesus    My Place With Jesus: Bible lessons for children
                        (WordPress pages and posts), one book.
    itiswritten         It Is Written's Bible study guides (itiswritten.study):
                        the 25 lessons are a data literal inside the Angular
                        app's main script, read as data (js_literal.py), one
                        book.
    kidsbibleinfo       KidsBibleInfo (Amazing Facts): Bible topics, stories and
                        common questions for children (from the sitemaps), one
                        book each; its Bible guides live on bibleschools.com
                        (student account) and are left out.
    revista-adventista  Revista Adventista (https://www.revistaadventista.com.br),
                        in Portuguese: articles, columns, editorials, interviews
                        and reports (not the news), one issue per month.

    python3 scripts/import_article_sites.py                         # every site
    python3 scripts/import_article_sites.py --site ssnet --site revista-adventista
    python3 scripts/import_article_sites.py --site ministry --limit 3   # 3 issues
    python3 scripts/import_article_sites.py --rebuild               # rebuild the books only
"""

import argparse
import contextlib
import fcntl
import hashlib
import html
import http.client as http_client
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

from study_book_paths import STUDY_BOOK_DIR, book_path

ROOT = Path(__file__).resolve().parent.parent
ARTICLES_DIR = ROOT / "data" / "articles"
MAGAZINE_CATALOG = STUDY_BOOK_DIR / "magazines.json"
BUILDER = Path(__file__).resolve().parent / "build_study_book.js"
USER_AGENT = "Mozilla/5.0 (compatible; bible-webapp-articles/1.0; personal Bible study)"
SITES = ("ministry", "ssnet", "ssnet-paginas", "ssnet-licoes", "inlightofthecross", "myplacewithjesus", "kidsbibleinfo", "itiswritten", "revista-adventista", "licoes", "amazing-facts",
         "internet-archive", "novotempo")
MONTHS_PT = ("janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto",
             "setembro", "outubro", "novembro", "dezembro")


def log(message):
    print(time.strftime("[%Y-%m-%d %H:%M:%S] ") + message, flush=True)


def read_json(path, default):
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return default


def write_json(path, data, indent=1):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(data, ensure_ascii=False, indent=indent), encoding="utf-8")
    os.replace(temporary, path)


def http(url, timeout=60, attempts=4):
    for attempt in range(attempts):
        try:
            request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(request, timeout=timeout) as response:
                return response.read().decode("utf-8", "replace"), response.headers
        except (urllib.error.URLError, TimeoutError, ConnectionError, http_client.HTTPException) as error:
            if attempt == attempts - 1 or (isinstance(error, urllib.error.HTTPError) and 400 <= error.code < 500
                                           and error.code != 429):
                raise
            wait = 15 * (attempt + 1)
            log(f"WARN: {error}; nova tentativa em {wait} s")
            time.sleep(wait)


def clean(fragment):
    text = re.sub(r"<br\s*/?>", " ", fragment, flags=re.I)
    text = html.unescape(re.sub(r"<[^>]+>", "", text))
    text = re.sub(r"[\ufeff\u200b\u200c\u200d\u2060]", "", text)  # zero-width marks: a paragraph of only those is empty
    return re.sub(r"\s+", " ", text.replace("\xa0", " ")).strip()


# elements that start a new paragraph; everything else is inline text
BLOCK_TAGS = r"p|div|h[1-6]|li|ul|ol|blockquote|section|article|header|footer|aside|table|tr|td|th|dl|dt|dd|pre|hr|figcaption"


def paragraphs_of(fragment):
    """All the text of an HTML fragment, one paragraph per block element (nothing is left out)."""
    fragment = re.sub(r"<(script|style|figure|button|svg|noscript|iframe|form|nav)\b.*?</\1\s*>", " ", fragment,
                      flags=re.S | re.I)
    fragment = re.sub(r"<!--.*?-->", " ", fragment, flags=re.S)
    fragment = re.sub(rf"</?(?:{BLOCK_TAGS})\b[^>]*>", "\n\n", fragment, flags=re.I)
    fragment = re.sub(r"<br\s*/?>", "\n", fragment, flags=re.I)
    out = []
    for block in re.split(r"\n\s*\n", fragment):
        text = clean(block)
        if text and not (out and out[-1] == text):
            out.append(text)
    return out


def chapters_of(fragment):
    """A book's HTML split at its headings: [(heading or "", [paragraphs])]."""
    parts = re.split(r"(<h[1-4]\b[^>]*>.*?</h[1-4]\s*>)", fragment, flags=re.S | re.I)
    chapters = [["", paragraphs_of(parts[0])]]
    for heading, body in zip(parts[1::2], parts[2::2]):
        chapters.append([clean(heading), paragraphs_of(body)])
    # some sites lost the breaks between paragraphs ("…este breve libro.Cuando Jesús…"):
    # a sentence end after a small letter followed at once by a capital starts a new one
    glued = re.compile(r"(?<=[a-zà-ÿ0-9][.!?…])(?=[A-ZÀ-Þ¿¡“])|(?<=[a-zà-ÿ][.!?]”)(?=[A-ZÀ-Þ¿¡“])")
    return [(title, [part.strip() for paragraph in paragraphs for part in glued.split(paragraph) if part.strip()])
            for title, paragraphs in chapters if paragraphs or title]


def month_title(year, month):
    return f"{MONTHS_PT[int(month) - 1]} de {year}"


# ------------------------------------------------------------------ Ministry

MINISTRY = "https://www.ministrymagazine.org"


def ministry(args, site_dir):
    """Newest issues first; an issue is downloaded once (its file in issues/)."""
    pause = max(args.pause, 10.0)  # robots.txt: Crawl-delay: 10
    issues_dir = site_dir / "issues"
    index_html, _ = http(MINISTRY + "/archive/")
    years = sorted({int(y) for y in re.findall(r'href="(?:https://www\.ministrymagazine\.org)?/archive/(\d{4})/"', index_html)},
                   reverse=True)
    changed, done = [], 0
    for year in years:
        if args.limit and done >= args.limit:
            break
        year_file = site_dir / "years" / f"{year}.json"
        months = read_json(year_file, None)
        if months is None or year >= time.gmtime().tm_year - 1:  # recent years may gain issues
            time.sleep(pause)
            page, _ = http(f"{MINISTRY}/archive/{year}/")
            months = sorted({m for m in re.findall(rf'/archive/{year}/(\d{{2}})/"', page)}, reverse=True)
            write_json(year_file, months)
        for month in months:
            if args.limit and done >= args.limit:
                break
            key = f"{year}-{month}"
            # recent issues are published online article by article: read them again
            if (issues_dir / f"{key}.json").exists() and (year < time.gmtime().tm_year - 1 or key in args.seen):
                continue
            args.seen.add(key)
            time.sleep(pause)
            page, _ = http(f"{MINISTRY}/archive/{year}/{month}/")
            links = []
            for link in re.findall(rf'href="((?:https://www\.ministrymagazine\.org)?/archive/{year}/{month}/[^"/#?]+)"', page):
                link = link if link.startswith("http") else MINISTRY + link
                if link not in links:
                    links.append(link)
            articles = []
            for link in links:
                time.sleep(pause)
                try:
                    articles.append(ministry_article(link, year, month))
                except (urllib.error.URLError, TimeoutError, ConnectionError, ValueError) as error:
                    log(f"WARN: {link}: {error}")
            articles = [item for item in articles if item and item["paragraphs"]]
            write_json(issues_dir / f"{key}.json", {
                "site": "ministry", "key": key, "title": f"Ministry, {month_title(year, month)}",
                "language": "eng", "url": f"{MINISTRY}/archive/{year}/{month}/", "articles": articles})
            build_books("ministry", [key])  # at once: the run can be stopped at any issue
            done += 1
            log(f"Ministry {key}: {len(articles)} artigos")
    return changed


def ministry_article(url, year, month):
    page, _ = http(url)
    body = re.search(r'<article class="[^"]*c-article__body[^"]*"[^>]*>(.*?)</article>', page, re.S)
    if not body:
        return None
    title = re.search(r'<meta property="og:title" content="([^"]*)"', page)
    names = []
    for bio in re.findall(r'<div class="author-box author-head">.*?<div class="bio">(.*?)</div>', page, re.S):
        strong = re.search(r"<strong>(.*?)</strong>", bio, re.S)
        # "<strong>Marcos A. Salas Núñez, EdD,</strong> pastors…" or "Philip R. Li Calzi is pastor of…"
        text = clean(strong.group(1)) if strong else re.split(r"\s+(?:is|was|serves|writes)\s+", clean(bio), maxsplit=1)[0]
        name = re.split(r",\s*", text.strip(" ,"), maxsplit=1)[0].strip()
        if 2 < len(name) <= 60 and name not in names:
            names.append(name)
    name = ", ".join(names)
    return {"title": html.unescape(title.group(1)).strip() if title else url.rsplit("/", 1)[-1].replace("-", " "),
            "author": name, "date": f"{year}-{month}", "url": url,
            "paragraphs": paragraphs_of(body.group(1))}


# ---------------------------------------------------------------- WordPress

def wordpress_posts(base, pause, fields="id,date,link,title,content,categories,author", embed=False, rest_base="posts"):
    page, total_pages = 1, None
    while total_pages is None or page <= total_pages:
        query = {"per_page": 100, "page": page, "orderby": "date", "order": "asc", "_fields": fields}
        if embed:
            query["_embed"] = "author"
            query["_fields"] += ",_links,_embedded"
        try:
            text, headers = http(f"{base}/wp-json/wp/v2/{rest_base}?" + urllib.parse.urlencode(query))
        except urllib.error.HTTPError as error:
            if error.code < 500 or total_pages is None:
                raise
            # one broken post makes the whole page fail: fetch it in tens and skip the bad ten
            log(f"{base} ({rest_base}): página {page} dá {error.code}; a pedir em blocos de 10")
            for small in range((page - 1) * 10 + 1, page * 10 + 1):
                try:
                    text, _ = http(f"{base}/wp-json/wp/v2/{rest_base}?" + urllib.parse.urlencode(
                        {**query, "per_page": 10, "page": small}))
                except urllib.error.HTTPError as small_error:
                    log(f"WARN: bloco {small} (10 artigos) saltado: {small_error.code}")
                    continue
                yield from json.loads(text)
                time.sleep(pause)
            page += 1
            continue
        total_pages = int(headers.get("X-WP-TotalPages") or 1)
        for post in json.loads(text):
            yield post
        if page % 10 == 0:
            log(f"{base} ({rest_base}): página {page} de {total_pages}")
        page += 1
        time.sleep(pause)


def wordpress_categories(base, pause):
    names, page = {}, 1
    while True:
        try:
            text, headers = http(f"{base}/wp-json/wp/v2/categories?" + urllib.parse.urlencode(
                {"per_page": 100, "page": page, "_fields": "id,name"}))
        except urllib.error.HTTPError as error:
            if error.code == 404:  # some sites (Novo Tempo) have no categories route
                return names
            raise
        for item in json.loads(text):
            names[item["id"]] = html.unescape(item["name"])
        if page >= int(headers.get("X-WP-TotalPages") or 1):
            return names
        page += 1
        time.sleep(pause)


def wordpress_site(site_dir, site, name, base, language, pause, group, keep=lambda categories: True, embed=False,
                   types=("posts",), split=lambda post: False):
    """language: a code, or a function post -> code (None: leave the post out)."""
    categories = wordpress_categories(base, pause) if "posts" in types else {}
    issues = {}
    for rest_base in types:
        fields = "id,date,link,title,content,author" + (",categories" if rest_base == "posts" else "")
        for post in wordpress_posts(base, pause, fields=fields, embed=embed, rest_base=rest_base):
            cats = [categories.get(c, "") for c in post.get("categories") or []]
            lang = language(post) if callable(language) else language
            if not lang or not keep(cats):
                continue
            paragraphs = paragraphs_of((post.get("content") or {}).get("rendered") or "")
            if not paragraphs:
                continue
            author = ""
            if embed:
                author = next((a.get("name") or "" for a in (post.get("_embedded") or {}).get("author") or []
                               if isinstance(a, dict)), "")
            post["_type"], post["_lang"] = rest_base, lang
            grouped = group(post, cats)
            key, title = grouped[0], grouped[1]
            issue = issues.setdefault(key, {"site": site, "key": key, "title": f"{name}, {title}", "language": lang,
                                            "url": base, "articles": []})
            if len(grouped) > 2:
                issue["magazine"] = grouped[2]
            post_title = clean((post.get("title") or {}).get("rendered") or "") or "(sem título)"
            entry = {"author": author, "date": (post.get("date") or "")[:10], "url": post.get("link") or base}
            if split(post):  # a book: one section per chapter, so the table of contents lists them
                for number, (heading, chapter) in enumerate(chapters_of((post.get("content") or {}).get("rendered") or "")):
                    if not chapter:
                        continue
                    heading = heading if number else (heading or post_title)
                    issue["articles"].append(dict(entry, title=heading if issue["key"].count("-livro-") else
                                                  f"{post_title} — {heading}" if heading != post_title else post_title,
                                                  paragraphs=chapter))
                    entry = {"author": "", "date": "", "url": entry["url"]}
                continue
            issue["articles"].append(dict(entry, title=post_title, paragraphs=paragraphs))
    changed = []
    for key, issue in issues.items():
        path = site_dir / "issues" / f"{key}.json"
        if read_json(path, None) != issue:
            write_json(path, issue)
            changed.append(key)
    log(f"{name}: {sum(len(i['articles']) for i in issues.values())} artigos em {len(issues)} números "
        f"({len(changed)} novos ou alterados)")
    return changed


QUARTER = re.compile(r"^(\d{4})([a-d])\s+(.+)$")


def ssnet(args, site_dir):
    def group(post, cats):
        quarter = next((QUARTER.match(c) for c in cats if QUARTER.match(c)), None)
        if quarter:
            return f"{quarter.group(1)}{quarter.group(2)}", f"{quarter.group(1)}{quarter.group(2)} · {quarter.group(3)}"
        year, month = post["date"][:4], post["date"][5:7]
        return f"{year}-{month}", month_title(year, month)
    return wordpress_site(site_dir, "ssnet", "Sabbath School Net", "https://ssnet.org", "eng", args.pause, group)


SSNET_SECTIONS = {
    "study-guides": "Guias de estudo e arquivo de lições", "books": "Recursos por tema",
    "bible-study-center": "Centro de estudo bíblico", "bible-book-studies": "Estudos por livro da Bíblia",
    "links": "Recursos e ligações", "about-us": "Sobre o Sabbath School Net", "adventist-issues": "Questões adventistas",
    "children-resources": "Crianças e jovens", "juniors-teens": "Crianças e jovens", "youth-sabbath-school": "Crianças e jovens",
    "collegiate-young-adult": "Crianças e jovens", "other-age-groups": "Crianças e jovens",
}
SSNET_SKIP = ("us-store", "canada-store", "uk-store", "wordpress-technical", "help-us", "email-lists", "fscontact-admi",
              "sitemap", "my-account", "cart", "checkout")


def ssnet_pages(args, site_dir):
    def section(post):
        path = urllib.parse.urlsplit(post.get("link") or "").path.strip("/")
        return path.split("/")[0] if path else ""

    def language(post):
        first = section(post)
        return None if first in SSNET_SKIP or "privacy" in (post.get("link") or "") else "eng"

    def group(post, cats):
        first = section(post)
        if first not in SSNET_SECTIONS:
            first = "other"
        elif SSNET_SECTIONS[first] == "Crianças e jovens":
            first = "children-youth"
        return "paginas-" + first, SSNET_SECTIONS.get(first, "Crianças e jovens" if first == "children-youth" else
                                                       "Outras páginas"), "Sabbath School Net — Páginas"
    return wordpress_site(site_dir, "ssnet-paginas", "Sabbath School Net", "https://ssnet.org", language, args.pause,
                          group, types=("pages",))


SSNET = "https://ssnet.org"
SSNET_PAGE = re.compile(r'href="([^"#?:]+\.html?)"', re.I)


def http_text(url):
    """Old static pages: UTF-8, or else Windows-1252 (their smart quotes)."""
    for attempt in range(4):
        try:
            request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(request, timeout=60) as response:
                data = response.read()
            break
        except (urllib.error.URLError, TimeoutError, ConnectionError, http_client.HTTPException) as error:
            if attempt == 3 or (isinstance(error, urllib.error.HTTPError) and 400 <= error.code < 500):
                raise
            time.sleep(15 * (attempt + 1))
    try:
        return data.decode("utf-8")
    except UnicodeDecodeError:
        return data.decode("cp1252", "replace")


def ssnet_quarters():
    """(key, folder url) of every quarter of the static archive, oldest first."""
    this_year = time.gmtime().tm_year
    for year in range(1996, this_year + 1):
        for quarter in "abcd":
            yy = f"{year % 100:02d}{quarter}"
            yield f"{year}{quarter}", (f"{SSNET}/qrtrly/eng/{yy}/" if year < 1999 else f"{SSNET}/lessons/{yy}/")


def ssnet_page_title(page):
    title = re.search(r"<title[^>]*>(.*?)</title>", page, re.S | re.I)
    return clean(title.group(1)) if title else ""


def ssnet_body(page):
    body = re.search(r"<body[^>]*>(.*)</body>", page, re.S | re.I)
    return paragraphs_of(body.group(1) if body else page)


def ssnet_lessons(args, site_dir):
    """The static lesson archive: one issue per quarter, a section per page
    (lesson, teaching helps, mission story…); KJV/NKJV copies left out.
    Past quarters are read once (their file in issues/)."""
    changed = []
    this = time.gmtime()
    current = f"{this.tm_year}{'abcd'[(this.tm_mon - 1) // 3]}"
    for key, folder in ssnet_quarters():
        path = site_dir / "issues" / f"{key}.json"
        if key > current:
            break
        if path.exists() and key < current:
            continue
        try:
            index = http_text(folder)
        except (urllib.error.URLError, TimeoutError, ConnectionError) as error:
            log(f"WARN: {folder}: {error}")
            continue
        time.sleep(args.pause)
        pages, seen = [], set()

        def collect(html_text, base):
            for href in SSNET_PAGE.findall(html_text):
                url = urllib.parse.urljoin(base, href)
                if not url.startswith(folder) or re.search(r"n?kjv\.html?$", url, re.I) or url in seen:
                    continue
                seen.add(url)
                pages.append(url)
        collect(index, folder)
        helps = folder + "helps/index.html"
        if f'href="helps/' in index and helps not in seen:
            try:
                collect(http_text(helps), helps)
                time.sleep(args.pause)
            except (urllib.error.URLError, TimeoutError, ConnectionError):
                pass
        articles = []
        for url in pages:
            try:
                page = http_text(url)
            except (urllib.error.URLError, TimeoutError, ConnectionError) as error:
                log(f"WARN: {url}: {error}")
                continue
            finally:
                time.sleep(args.pause)
            paragraphs = [p for p in ssnet_body(page) if len(p) > 1]
            if sum(len(p.split()) for p in paragraphs) < 80:  # menus, covers, empty pages
                continue
            articles.append({"title": ssnet_page_title(page) or url.rsplit("/", 1)[-1], "author": "", "date": "",
                             "url": url, "paragraphs": paragraphs})
        if not articles:
            continue
        name = ssnet_page_title(index)
        issue = {"site": "ssnet-licoes", "key": key, "title": f"Sabbath School Net, {key}" + (f" · {name}" if name else ""),
                 "language": "eng", "url": folder, "magazine": "Sabbath School Net — Arquivo de lições",
                 "articles": articles}
        if read_json(path, None) != issue:
            write_json(path, issue)
            changed.append(key)
        log(f"ssnet-licoes {key}: {len(articles)} páginas")
    return changed


def in_light_of_the_cross(args, site_dir):
    def group(post, cats):
        year = post["date"][:4]
        return year, year
    return wordpress_site(site_dir, "inlightofthecross", "In Light of the Cross", "https://inlightofthecross.com", "eng",
                          args.pause, group, types=("posts", "pages"))


def my_place_with_jesus(args, site_dir):
    def language(post):
        return "spa" if "/es/" in (post.get("link") or "") or "espanol" in (post.get("link") or "") else "eng"

    def group(post, cats):
        return ("estudos-" + post["_lang"], "Estudos bíblicos para crianças" + (" (espanhol)" if post["_lang"] == "spa" else ""))
    return wordpress_site(site_dir, "myplacewithjesus", "My Place With Jesus", "https://myplacewithjesus.com", language,
                          args.pause, group, types=("pages", "posts"))


KIDS_BIBLE_INFO = "https://kidsbibleinfo.com"
KIDS_SECTIONS = (("topics", "temas", "Temas bíblicos"), ("stories", "historias", "Histórias"),
                 ("questions", "perguntas", "Perguntas frequentes"))


def kids_bible_info(args, site_dir):
    """Custom post types that the REST API does not list: their sitemaps, then
    each page's <h1> and entry-content (Divi theme)."""
    changed = []
    for kind, key, title in KIDS_SECTIONS:
        sitemap = http_text(f"{KIDS_BIBLE_INFO}/wp-sitemap-posts-{kind}-1.xml")
        urls = [u for u in re.findall(r"<loc>([^<]+)</loc>", sitemap) if "sample-" not in u]
        issue = {"site": "kidsbibleinfo", "key": key, "title": f"KidsBibleInfo, {title}", "language": "eng",
                 "url": f"{KIDS_BIBLE_INFO}/", "articles": []}
        for url in urls:
            try:
                page = http_text(url)
            except urllib.error.HTTPError as error:  # the sitemap lists some pages that are gone
                log(f"WARN: {url}: {error.code}")
                continue
            finally:
                time.sleep(args.pause)
            start = page.find('class="entry-content')
            if start < 0:
                log(f"WARN: sem conteúdo em {url}")
                continue
            end = min(i for i in (page.find("et_post_meta_wrapper", start), page.find("</article>", start), len(page))
                      if i >= 0)
            paragraphs = paragraphs_of(page[page.index(">", start) + 1:end])
            heading = re.search(r'entry-category.*?<h1[^>]*>(.*?)</h1>', page, re.S)
            if paragraphs:
                issue["articles"].append({"title": clean(heading.group(1)) if heading else url.rstrip("/").rsplit("/", 1)[-1],
                                          "author": "", "date": "", "url": url, "paragraphs": paragraphs})
        issue["articles"].sort(key=lambda a: a["title"].lower())
        path = site_dir / "issues" / f"{key}.json"
        if issue["articles"] and read_json(path, None) != issue:
            write_json(path, issue)
            changed.append(key)
        log(f"KidsBibleInfo, {title}: {len(issue['articles'])} de {len(urls)} páginas")
    return changed


IT_IS_WRITTEN = "https://itiswritten.study/"


def it_is_written(args, site_dir):
    """Each question: the question, its verses (text, then the reference) and
    the explanation; the lesson's opening text first."""
    from js_literal import parse
    index = http_text(IT_IS_WRITTEN)
    script = next(name for name in re.findall(r'src="([^"]+\.js)"', index) if name.startswith("main-es5"))
    source = http_text(IT_IS_WRITTEN + script)
    lessons = parse(source, source.index("[", source.index("var lessons = [")))
    cards = {c["id"]: c for c in parse(source, source.index("[", source.index("lessonsCards: [")))}
    issue = {"site": "itiswritten", "key": "guias", "title": "It Is Written, Guias de estudo bíblico", "language": "eng",
             "url": IT_IS_WRITTEN, "articles": []}
    for lesson in lessons:
        steps = sorted(lesson.values(), key=lambda q: q.get("questionID", 0))
        number = steps[0].get("lessonID") if steps else None
        paragraphs = []
        for step in steps:
            if step.get("question"):
                paragraphs.append(clean(step["question"]))
            for verse in step.get("verses") or []:
                paragraphs += [clean(part) for part in re.split(r"\n\s*\n", verse.get("body") or "") if clean(part)]
                if verse.get("ref"):
                    paragraphs.append(clean(verse["ref"]))
            paragraphs += [clean(part) for part in re.split(r"\n\s*\n", step.get("body") or "") if clean(part)]
        card = cards.get(number, {})
        if paragraphs:
            issue["articles"].append({"title": f"{number}. {card.get('title') or ''}".strip(), "author": "", "date": "",
                                      "url": IT_IS_WRITTEN, "paragraphs": paragraphs})
    path = site_dir / "issues" / "guias.json"
    changed = ["guias"] if issue["articles"] and read_json(path, None) != issue else []
    if changed:
        write_json(path, issue)
    log(f"It Is Written: {len(issue['articles'])} lições")
    return changed


RA_KEEP = {"Artigos", "Colunistas", "Editorial", "Entrevista", "Reportagem", "Bússola", "Em família", "Olhar RA",
           "Estante", "Edição Atual"}


def revista_adventista(args, site_dir):
    def group(post, cats):
        year, month = post["date"][:4], post["date"][5:7]
        return f"{year}-{month}", month_title(year, month)
    return wordpress_site(site_dir, "revista-adventista", "Revista Adventista", "https://revistaadventista.com.br", "por",
                          args.pause, group, keep=lambda cats: bool(RA_KEEP.intersection(cats)), embed=True)


# ----------------------------------------------------------------- Novo Tempo

def novo_tempo(args, site_dir):
    """Novo Tempo (https://www.novotempo.com, WordPress API): the articles and news ("posts", one
    issue per month) and the blogs' posts ("blog-post", one issue per blog and year: health,
    family, Bible study…). The 27 000 audio pages carry no text and the programme pages only a
    short description, so they are left out."""
    def group(post, cats):
        year, month = post["date"][:4], post["date"][5:7]
        post["link"] = re.sub(r"^http://", "https://", post.get("link") or "")  # the book builder takes https only
        blog = re.search(r"/blogs/([^/]+)/", post.get("link") or "")
        if post.get("_type") == "blog-post" and blog:
            return (f"blog-{blog.group(1)}-{year}", f"Blog {blog.group(1).replace('-', ' ')}, {year}",
                    f"Novo Tempo — Blog {blog.group(1).replace('-', ' ')}")
        return f"{year}-{month}", month_title(year, month)
    return wordpress_site(site_dir, "novotempo", "Novo Tempo", "https://www.novotempo.com", "por", args.pause, group,
                          types=("posts", "blog-post"))


# ----------------------------------------------------- Sabbath School lessons

ADVENTECH = "https://sabbath-school.adventech.io/api/v2"
LESSON_LANGS = {"pt": "por", "es": "spa", "en": "eng"}
# the adult lesson and its teacher (pt), collegiate (cq) and Ellen White (er) editions
LESSON_KINDS = re.compile(r"^\d{4}-\d{2}(?:-(?:pt|cq|er))?$")


def licoes(args, site_dir):
    """Every quarterly the Adventech API still serves, one book each (a section per day)."""
    changed = []
    this_year = time.gmtime().tm_year
    for code, language in LESSON_LANGS.items():
        quarterlies = json.loads(http(f"{ADVENTECH}/{code}/quarterlies/index.json")[0])
        for quarterly in quarterlies:
            qid = quarterly["id"]
            key = f"{code}-{qid}"
            if not LESSON_KINDS.match(qid) or (
                    (site_dir / "issues" / f"{key}.json").exists() and int(qid[:4]) < this_year):
                continue
            time.sleep(args.pause)
            lessons = json.loads(http(f"{ADVENTECH}/{code}/quarterlies/{qid}/index.json")[0]).get("lessons") or []
            articles = []
            for lesson in lessons:
                time.sleep(args.pause)
                try:
                    days = json.loads(http(lesson["full_path"] + "/index.json")[0]).get("days") or []
                except (urllib.error.URLError, TimeoutError, ConnectionError, ValueError) as error:
                    log(f"WARN: {lesson.get('full_path')}: {error}")
                    continue
                for day in days:
                    time.sleep(args.pause)
                    try:
                        read = json.loads(http(day["full_read_path"] + "/index.json")[0])
                    except (urllib.error.URLError, TimeoutError, ConnectionError, ValueError) as error:
                        log(f"WARN: {day.get('full_read_path')}: {error}")
                        continue
                    paragraphs = paragraphs_of(read.get("content") or "")
                    if not paragraphs:
                        continue
                    articles.append({
                        "title": f"{int(lesson['id']) if lesson['id'].isdigit() else lesson['id']}. "
                                 f"{lesson.get('title') or ''} — {read.get('title') or day.get('title') or ''}".strip(" —"),
                        "author": "", "date": day.get("date") or "",
                        "url": f"https://sabbath.school/{code}/{qid}/{lesson['id']}/{day['id']}",
                        "paragraphs": paragraphs})
            if not articles:
                continue
            group = (quarterly.get("quarterly_group") or {}).get("name") or ""
            write_json(site_dir / "issues" / f"{key}.json", {
                "site": "licoes", "key": key, "language": language, "url": f"https://sabbath.school/{code}/{qid}",
                "title": f"{quarterly.get('title') or qid} ({quarterly.get('human_date') or qid}"
                         f"{' · ' + group if group else ''})",
                "magazine": {"por": "Lição da Escola Sabatina", "spa": "Lección de Escuela Sabática",
                             "eng": "Sabbath School Lesson"}[language],
                "articles": articles})
            build_books("licoes", [key])
            log(f"Lições {key}: {len(articles)} dias")
    return changed


# ------------------------------------------------------------- Amazing Facts

AF = "https://www.amazingfacts.org"
# only the books and the Bible studies (doctrinal teaching), not the news, devotionals or blog
AF_KINDS = {"free-book": "Livros", "bible-study": "Estudos bíblicos"}


def af_language(post):
    prefix = re.match(r"https://www\.amazingfacts\.org/([a-z]{2})/", post.get("link") or "")
    return {None: "eng", "pt": "por", "es": "spa"}.get(prefix.group(1) if prefix else None)


def safe_key(text):
    return re.sub(r"-+", "-", re.sub(r"[^a-z0-9-]", "-", urllib.parse.unquote(str(text)).lower())).strip("-")[:60]


def amazing_facts(args, site_dir):
    def group(post, cats):
        kind, lang, date = post["_type"], post["_lang"], post.get("date") or ""
        title = clean((post.get("title") or {}).get("rendered") or "")
        if kind == "free-book":
            return f"{lang}-livro-{post['id']}", title, "Amazing Facts — Livros"
        if kind == "bible-study":
            series = [part for part in urllib.parse.urlparse(post.get("link") or "").path.split("/") if part][-2:-1]
            series = series[0] if series else "estudos"
            return (f"{lang}-estudos-{safe_key(series)}", urllib.parse.unquote(series).replace("-", " ").capitalize(),
                    "Amazing Facts — Estudos bíblicos")
        raise ValueError(kind)
    return wordpress_site(site_dir, "amazing-facts", "Amazing Facts", AF, af_language, args.pause, group,
                          types=tuple(AF_KINDS), split=lambda post: True)


# --------------------------------------------- Internet Archive (books, OCR)

# only books from the Church's own publishing houses (not newsletters, scans of
# private collections or books written against the Church)
ARCHIVE_TEXTS = ('(publisher:"review and herald" OR publisher:"pacific press" OR publisher:"southern publishing" OR '
                 'publisher:"seventh-day adventist publishing" OR publisher:"steam press of the seventh-day adventist" OR '
                 'publisher:"signs of the times publishing" OR publisher:"international tract society") AND mediatype:texts')
MIN_BOOK_VERSES = 50
PERIODICAL = re.compile(r"\b(?:Vol|Iss|No)\.? ?\d|\bIndex\b|\d{4}-\d{2}-\d{2}", re.I)
LENDING = {"inlibrary", "printdisabled", "lendinglibrary", "internetarchivebooks", "browserlending"}


def archive_paragraphs(text):
    paragraphs = []
    for block in re.split(r"\n\s*\n", text.replace("\r", "")):
        line = re.sub(r"-\n(?=[a-z])", "", block)  # words split at the end of a line
        line = re.sub(r"\s+", " ", line).strip()
        if len(line) > 1 and re.search(r"[A-Za-zÀ-ÿ]{2}", line):
            paragraphs.append(line)
    return paragraphs


def internet_archive_books(args, site_dir):
    identifiers, page = [], 1
    while True:
        query = urllib.parse.urlencode([("q", ARCHIVE_TEXTS), ("fl[]", "identifier"), ("fl[]", "collection"), ("fl[]", "title"),
                                        ("rows", "1000"), ("page", str(page)), ("output", "json")])
        docs = json.loads(http(f"https://archive.org/advancedsearch.php?{query}", timeout=180)[0])["response"]["docs"]
        for doc in docs:
            collections = doc.get("collection") or []
            collections = collections if isinstance(collections, list) else [collections]
            title = str(doc.get("title") or "")
            # books only: no magazines (Liberty, Listen, Junior Guide…) or their indexes
            if (not LENDING.intersection(collections) and not PERIODICAL.search(title) and
                    not any(c == "periodicals" or c.startswith(("sim_", "pub_")) for c in collections)):
                identifiers.append(doc["identifier"])
        if len(docs) < 1000:
            break
        page += 1
    progress_path = site_dir / "progress.json"
    checked = set(read_json(progress_path, {}).get("checked") or [])
    log(f"Internet Archive: {len(identifiers)} textos adventistas de acesso livre, {len(checked)} já vistos")
    done = 0
    for identifier in identifiers:
        if identifier in checked:
            continue
        if args.limit and done >= args.limit:
            break
        time.sleep(args.pause)
        try:
            meta = json.loads(http(f"https://archive.org/metadata/{urllib.parse.quote(identifier)}")[0])
            info = meta.get("metadata") or {}
            names = [f["name"] for f in meta.get("files") or [] if f["name"].endswith("_djvu.txt")]
            if names and str(info.get("access-restricted-item")).lower() != "true":
                time.sleep(args.pause)
                text = http(f"https://archive.org/download/{urllib.parse.quote(identifier)}/{urllib.parse.quote(names[0])}",
                            timeout=180)[0]
                paragraphs = archive_paragraphs(text)
                language = str((info.get("language") if not isinstance(info.get("language"), list) else info["language"][0]) or "eng").lower()
                language = "por" if language.startswith(("por", "pt")) else "spa" if language.startswith(("spa", "es")) else "eng"
                if len(paragraphs) >= 5:
                    def first(value):
                        return (value[0] if isinstance(value, list) and value else value or "")
                    title = re.sub(r"\s+", " ", str(first(info.get("title")) or identifier)).strip()
                    year = str(first(info.get("date")) or "")[:4]
                    creator = str(first(info.get("creator")) or "")
                    url = f"https://archive.org/details/{identifier}"
                    articles = [{"title": f"{title} — parte {n // 150 + 1}" if len(paragraphs) > 150 else title,
                                 "author": creator if n == 0 else "", "date": year if n == 0 else "", "url": url,
                                 "paragraphs": paragraphs[n:n + 150]} for n in range(0, len(paragraphs), 150)]
                    if re.search(r"white,?\s+(?:ellen|e\.\s*g)", creator, re.I):  # already in the Spirit of Prophecy collection
                        raise ValueError("Ellen G. White (já na coleção Espírito de Profecia)")
                    key = safe_key(identifier)
                    write_json(site_dir / "issues" / f"{key}.json", {
                        "site": "internet-archive", "key": key, "language": language, "url": url,
                        "title": title + (f" ({year})" if year.isdigit() else "") + (f" — {creator}" if creator else ""),
                        "magazine": "Livros adventistas (Internet Archive)", "articles": articles})
                    build_books("internet-archive", [key])
                    verses = len(read_json(book_path(book_id("internet-archive", key)), {}).get("references") or {})
                    if verses < MIN_BOOK_VERSES:  # not a Bible-study book (history, cookery, school books…)
                        drop_book("internet-archive", key)
                        raise ValueError(f"só {verses} versículos citados: posto de parte")
                    done += 1
                    log(f"Internet Archive: {title[:70]} ({len(paragraphs)} parágrafos, {verses} versículos)")
        except (urllib.error.URLError, TimeoutError, ConnectionError, ValueError) as error:
            log(f"WARN: {identifier}: {error}")
            continue
        checked.add(identifier)
        if len(checked) % 20 == 0:
            write_json(progress_path, {"checked": sorted(checked)})
    write_json(progress_path, {"checked": sorted(checked)})
    return []


# ------------------------------------------------------------ study library

MAGAZINE_NAMES = {"ministry": "Ministry", "ssnet": "Sabbath School Net", "ssnet-paginas": "Sabbath School Net — Páginas",
                  "ssnet-licoes": "Sabbath School Net — Arquivo de lições",
                  "inlightofthecross": "In Light of the Cross (William Earnhardt)", "myplacewithjesus": "My Place With Jesus", "kidsbibleinfo": "KidsBibleInfo", "itiswritten": "It Is Written — Guias de estudo bíblico",
                  "revista-adventista": "Revista Adventista",
                  "licoes": "Lição da Escola Sabatina", "amazing-facts": "Amazing Facts",
                  "internet-archive": "Livros adventistas (Internet Archive)",
                  "novotempo": "Novo Tempo"}


@contextlib.contextmanager
def catalog_lock():
    """Several imports (one per site) may run at once: one writes the catalogue at a time."""
    MAGAZINE_CATALOG.parent.mkdir(parents=True, exist_ok=True)
    with open(MAGAZINE_CATALOG.with_suffix(".lock"), "w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        yield


def book_id(site, key):
    return f"magazine-{site}-{key.lower()}"


def build_books(site, keys):
    """Build the study books of these issues and list them in magazines.json."""
    site_dir = ARTICLES_DIR / site
    jobs, entries = [], []
    for key in keys:
        issue = read_json(site_dir / "issues" / f"{key}.json", None)
        if not issue or not issue.get("articles"):
            continue
        identifier = book_id(site, key)
        jobs.append({"id": identifier, "title": issue["title"], "output": str(book_path(identifier)),
                     "source": {"language": issue["language"], "articles": issue["articles"]}})
        entries.append({"id": identifier, "title": issue["title"], "magazine": issue.get("magazine") or MAGAZINE_NAMES[site],
                        "language": issue["language"], "source": issue.get("url", ""), "articles": len(issue["articles"])})
    script = ("const fs=require('fs'),path=require('path');const b=require(process.argv[1]);"
              "const jobs=JSON.parse(fs.readFileSync(0,'utf8'));for(const j of jobs){"
              "const data=b.buildArticlesBook(j.id,j.title,j.source);fs.mkdirSync(path.dirname(j.output),{recursive:true});"
              "fs.writeFileSync(j.output+'.tmp',JSON.stringify(data));fs.renameSync(j.output+'.tmp',j.output);}")
    for start in range(0, len(jobs), 100):
        subprocess.run(["node", "-e", script, str(BUILDER)], input=json.dumps(jobs[start:start + 100]),
                       text=True, check=True)
    with catalog_lock():
        update_catalog(entries)
    return len(jobs)


def update_catalog(entries):
    catalog = read_json(MAGAZINE_CATALOG, {"version": 1, "issues": []})
    if not isinstance(catalog, dict) or catalog.get("version") != 1 or not isinstance(catalog.get("issues"), list):
        raise SystemExit(f"Catálogo de revistas inválido: {MAGAZINE_CATALOG}")
    known = {entry["id"]: entry for entry in entries}
    issues = [known.pop(item["id"], item) for item in catalog["issues"]]
    issues += known.values()
    issues.sort(key=lambda item: (item.get("magazine", ""), item["id"]))
    write_json(MAGAZINE_CATALOG, {"version": 1, "issues": issues})


def drop_book(site, key):
    """Take an issue out of the library again (its downloaded file, its book and its catalogue entry)."""
    identifier = book_id(site, key)
    with catalog_lock():  # out of the catalogue first: serve.py checks every listed book exists
        catalog = read_json(MAGAZINE_CATALOG, {"version": 1, "issues": []})
        catalog["issues"] = [item for item in catalog["issues"] if item.get("id") != identifier]
        write_json(MAGAZINE_CATALOG, catalog)
    for path in (ARTICLES_DIR / site / "issues" / f"{key}.json", book_path(identifier)):
        if path.exists():
            path.unlink()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--site", choices=SITES, action="append", help="site a importar (repetível; por omissão todos)")
    parser.add_argument("--limit", type=int, default=0, help="Ministry e Internet Archive: parar depois de N números ou livros novos")
    parser.add_argument("--pause", type=float, default=1.0, help="segundos entre pedidos (a Ministry usa no mínimo 10)")
    parser.add_argument("--rebuild", action="store_true", help="só reconstruir os livros a partir do que já foi descarregado")
    args = parser.parse_args()
    args.seen = set()
    for site in args.site or SITES:
        site_dir = ARTICLES_DIR / site
        if args.rebuild:
            keys = sorted(path.stem for path in (site_dir / "issues").glob("*.json"))
        else:
            keys = {"ministry": ministry, "ssnet": ssnet, "ssnet-paginas": ssnet_pages, "ssnet-licoes": ssnet_lessons,
                    "inlightofthecross": in_light_of_the_cross, "myplacewithjesus": my_place_with_jesus, "kidsbibleinfo": kids_bible_info, "itiswritten": it_is_written,
                    "revista-adventista": revista_adventista, "licoes": licoes,
                    "amazing-facts": amazing_facts, "internet-archive": internet_archive_books,
                    "novotempo": novo_tempo}[site](args, site_dir)
        count = build_books(site, keys)
        log(f"{site}: {count} números construídos na biblioteca")


if __name__ == "__main__":
    sys.exit(main())
