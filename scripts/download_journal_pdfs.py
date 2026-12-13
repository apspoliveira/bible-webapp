#!/usr/bin/env python3
"""Download journal articles and bind them into one PDF per issue.

Journals publish one PDF per article; import_magazine_pdfs.py expects one PDF
per issue. This script downloads every article of every issue, then writes
one PDF per issue whose bookmarks are the article titles, so each article
becomes a section when the issue is imported.

  jats        Journal of the Adventist Theological Society. The issue list and
              article order come from digitalcommons.andrews.edu/jats/ (whose
              PDF downloads refuse automated clients); the PDFs come from the
              society's own archive at atsjats.org, matched by title.
  kerygma     Kerygma (UNASP, Brazil; Portuguese), revistas.unasp.edu.br/kerygma.
  jaas        Journal of Asia Adventist Seminary (AIIAS, Philippines; English),
              journals.aiias.edu/jaas.
  auss, jams, pd, … Journals of Andrews University's Digital Commons
              (digitalcommons.andrews.edu, see DIGITAL_COMMONS). The issue pages
              give the articles in order; their PDFs, which the site serves only
              to browsers, come from the public copies kept by the Internet
              Archive (Wayback Machine). Articles it has no copy of are left out.
  auss-car    Andrews University Seminary Studies from the open folders of
              Andrews University's Center for Adventist Research (1963-2021,
              CAR_AUSS): the whole issue PDF when there is one, otherwise its
              articles bound together, each titled from the Digital Commons
              table of contents (matched by the words of its first page).
  davarlogos  DavarLogos (publicaciones.uap.edu.ar). Like Kerygma and JAAS an Open
              Journal Systems site. Articles are grouped by
              the language of their text (spa, eng, por), one folder each,
              because each import runs with a single --language.

Downloaded articles are kept in an "articles" folder, so running again only
fetches what is new. Existing issue PDFs are not replaced.
"""

import argparse
from collections import Counter, defaultdict
import difflib
import html
import http.client
import json
from pathlib import Path
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request

HERE = Path(__file__).resolve().parent
MAGAZINE_DIR = HERE.parent / "data" / "magazines"  # this script lives in scripts/
USER_AGENT = "Mozilla/5.0 (compatible; study-library-importer)"
DELAY = 0.5

DC_BASE = "https://digitalcommons.andrews.edu/jats/"
ATS_ARCHIVE = "https://www.atsjats.org/jats-journal-online-archive"
DAVAR_BASE = "https://publicaciones.uap.edu.ar/index.php/davarlogos/"


def fetch(url, binary=False, attempts=3):
    url = urllib.parse.quote(url, safe=":/?&=%#,;@+$!*'()~[]")
    for attempt in range(attempts):
        try:
            request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(request, timeout=180) as response:
                data = response.read()
            time.sleep(DELAY)
            return data if binary else data.decode("utf-8", "replace")
        except (urllib.error.URLError, TimeoutError, ConnectionError, http.client.HTTPException) as error:
            if isinstance(error, urllib.error.HTTPError) and error.code in (403, 404, 410):
                raise
            if attempt == attempts - 1:
                raise
            time.sleep(5 * (attempt + 1))


def clean(text):
    text = html.unescape(re.sub(r"<[^>]+>", " ", text))
    return re.sub(r"\s+", " ", unicodedata.normalize("NFKC", text)).strip()


def title_key(text):
    text = unicodedata.normalize("NFKD", clean(text).casefold())
    return "".join(char for char in text if char.isalnum())


def safe_name(text):
    text = unicodedata.normalize("NFKD", text)
    text = "".join(char for char in text if not unicodedata.combining(char))
    return "_".join(re.findall(r"[A-Za-z0-9]+", text))


def download_article(url, path):
    if path.is_file() and path.stat().st_size > 0:
        return True
    try:
        data = fetch(url, binary=True)
    except (urllib.error.URLError, TimeoutError, ConnectionError) as error:
        print(f"  ! falhou {url}: {error}", file=sys.stderr)
        return False
    if not data.startswith(b"%PDF"):
        print(f"  ! não é PDF: {url}", file=sys.stderr)
        return False
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(".part")
    temporary.write_bytes(data)
    temporary.replace(path)
    return True


def bind_issue(output_path, articles):
    """articles: [(title, pdf_path)] in reading order. Returns article count."""
    import pymupdf

    if output_path.exists():
        return None
    bound = pymupdf.open()
    toc = []
    for title, pdf_path in articles:
        start = bound.page_count
        try:
            with pymupdf.open(pdf_path) as source:
                if not source.page_count:
                    continue
                bound.insert_pdf(source)
            toc.append([1, title, start + 1])
        except Exception as error:  # pymupdf's FzError* (a damaged page tree) are not RuntimeErrors
            if bound.page_count > start:  # pages already copied from the broken file
                bound.delete_pages(start, bound.page_count - 1)
            print(f"  ! PDF inválido {pdf_path.name}: {error}", file=sys.stderr)
    if not toc:
        bound.close()
        return 0
    bound.set_toc(toc)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    temporary = output_path.with_suffix(".part")
    bound.save(temporary, garbage=3, deflate=True)
    bound.close()
    temporary.replace(output_path)
    return len(toc)


# --- JATS ------------------------------------------------------------------

def jats_issues():
    page = fetch(DC_BASE + "all_issues.html")
    keys = sorted({(int(v), int(i)) for v, i in re.findall(r"jats/vol(\d+)/iss(\d+)", page)})
    issues = []
    for volume, number in keys:
        page = fetch(f"{DC_BASE}vol{volume}/iss{number}/")
        year = re.search(rf'jats/vol{volume}"[^>]*>Vol\. {volume} \((\d{{4}})\)', page)
        articles = []
        for article, title in re.findall(
                rf'<p><a href="{re.escape(DC_BASE)}vol{volume}/iss{number}/(\d+)"\s*>(.*?)</a>', page, re.S):
            articles.append({"title": clean(title), "order": int(article)})
        articles.sort(key=lambda item: item["order"])
        issues.append({"volume": volume, "number": number, "year": year.group(1) if year else "", "articles": articles})
        print(f"JATS {volume}/{number}: {len(articles)} artigos no índice")
    return issues


def ats_entries():
    entries = []
    page_number = 1
    while True:
        page = fetch(f"{ATS_ARCHIVE}?page={page_number}")
        found = re.findall(
            r'<div class="archive-entry">\s*<a href="([^"]+\.pdf)"[^>]*>\s*<h2>(.*?)</h2>'
            r'(?:\s*<div class="meta">\s*(?:<h4>(.*?)</h4>)?\s*(?:<p>(.*?)</p>)?)?', page, re.S)
        new = 0
        for href, title, _author, label in found:
            url = urllib.parse.urljoin(ATS_ARCHIVE, html.unescape(href))
            if any(entry["url"] == url for entry in entries):
                continue
            entries.append({"url": url, "title": clean(title), "label": clean(label or "")})
            new += 1
        if not new or f"?page={page_number + 1}" not in page:
            break
        page_number += 1
    print(f"ATS: {len(entries)} PDFs no arquivo")
    return entries


def ats_volume(label):
    match = re.match(r"0*(\d+)/", label)
    return int(match.group(1)) if match else None


def match_ats(title, volume, entries, used):
    key = title_key(title)
    candidates = [entry for entry in entries if entry["url"] not in used]
    exact = [entry for entry in candidates if title_key(entry["title"]) == key]
    if not exact:
        scored = [(difflib.SequenceMatcher(None, key, title_key(entry["title"])).ratio(), entry)
                  for entry in candidates if key and title_key(entry["title"])]
        exact = [entry for score, entry in sorted(scored, key=lambda item: -item[0]) if score >= 0.9]
    if not exact:
        return None
    same_volume = [entry for entry in exact if ats_volume(entry["label"]) == volume]
    return (same_volume or exact)[0]


def run_jats(output_dir):
    articles_dir = output_dir / "articles"
    entries = ats_entries()
    issues = jats_issues()
    used = set()
    plan = []
    for issue in issues:
        matched = []
        for article in issue["articles"]:
            entry = match_ats(article["title"], issue["volume"], entries, used)
            if entry is None:
                print(f"  - sem PDF na ATS: {issue['volume']}/{issue['number']} «{article['title']}»")
                continue
            used.add(entry["url"])
            matched.append((article["title"], entry["url"]))
        name = f"Vol_{issue['volume']}_No_{issue['number']}" + (f"_{issue['year']}" if issue["year"] else "")
        plan.append((name, matched))

    # Issues published on atsjats.org but not (yet) on Digital Commons.
    last_volume = max((issue["volume"] for issue in issues), default=0)
    newer = defaultdict(list)
    for entry in entries:
        volume = ats_volume(entry["label"])
        if entry["url"] not in used and volume and volume > last_volume:
            newer[entry["label"]].append((entry["title"], entry["url"]))
    for label, matched in sorted(newer.items()):
        match = re.match(r"0*(\d+)/([\d-]+).*?(\d{4})", label)
        name = f"Vol_{match.group(1)}_No_{match.group(2)}_{match.group(3)}" if match else safe_name(label)
        plan.append((name, list(reversed(matched))))

    for name, matched in plan:
        output_path = output_dir / f"{name}.pdf"
        if output_path.exists() or not matched:
            continue
        files = []
        for title, url in matched:
            path = articles_dir / (safe_name(Path(urllib.parse.unquote(urllib.parse.urlparse(url).path)).stem)[:120] + ".pdf")
            if download_article(url, path):
                files.append((title, path))
        count = bind_issue(output_path, files)
        print(f"{name}: {count} artigos")


# --- DavarLogos ------------------------------------------------------------

LANGUAGE_WORDS = {
    "spa": {"el", "los", "las", "del", "una", "con", "por", "para", "que", "como", "también", "según", "esta", "sus"},
    "eng": {"the", "of", "and", "to", "in", "is", "that", "with", "for", "this", "which", "be", "are", "from"},
    "por": {"o", "os", "não", "uma", "com", "do", "da", "dos", "das", "também", "pelo", "pela", "são", "seu"},
}


def detect_language(pdf_path):
    import pymupdf

    words = []
    with pymupdf.open(pdf_path) as document:
        for number in range(min(6, document.page_count)):  # only the pages read: a damaged one further on is no matter
            try:
                text = document.load_page(number).get_text()
            except Exception:  # a broken page tree (pymupdf FzErrorFormat): skip the page
                continue
            words += re.findall(r"[^\W\d_]+", text.casefold())
    counts = Counter(words)
    scores = {language: sum(counts[word] for word in vocabulary) for language, vocabulary in LANGUAGE_WORDS.items()}
    language = max(scores, key=scores.get)
    return language if scores[language] else None  # no text (a scanned PDF): the caller decides


# Open Journal Systems (OJS) journals: base URL, the language most articles are
# written in (the bound issues are grouped by language) and the galley label to
# prefer when an article has several.
OJS = {
    "davarlogos": {"base": DAVAR_BASE, "language": "spa", "prefer": r"español|spanish|^\s*pdf\s*$"},
    "kerygma": {"base": "https://revistas.unasp.edu.br/kerygma/", "language": "por", "prefer": r"portugu|^\s*pdf\s*$"},
    "jaas": {"base": "https://journals.aiias.edu/jaas/", "language": "eng", "prefer": r"english|^\s*pdf\s*$"},
}


def ojs_issue_ids(journal):
    base = OJS[journal]["base"]
    ids = []
    page_number = 1
    while True:
        url = base + "issue/archive" + (f"/{page_number}" if page_number > 1 else "")
        try:
            page = fetch(url)
        except urllib.error.HTTPError as error:
            if error.code == 404 and ids:
                break
            raise
        found = [int(value) for value in re.findall(r'/issue/view/(\d+)"', page)]
        new = [value for value in dict.fromkeys(found) if value not in ids]
        if not new:
            break
        ids += new
        page_number += 1
    print(f"{journal}: {len(ids)} números")
    return ids


def ojs_issue(journal, issue_id):
    base = OJS[journal]["base"]
    page = fetch(f"{base}issue/view/{issue_id}")
    heading = re.search(r"<h1>(.*?)</h1>", page, re.S)
    name = clean(heading.group(1)) if heading else f"Issue {issue_id}"
    articles = []
    for block in re.split(r'<div class="obj_article_summary">', page)[1:]:
        title = re.search(r'<h3 class="title">\s*<a[^>]*>(.*?)</a>', block, re.S)
        galleys = re.findall(
            r'<a class="obj_galley_link pdf[^"]*" href="([^"]*)/article/view/(\d+)/(\d+)"[^>]*>(.*?)</a>', block, re.S)
        if not title or not galleys:
            continue
        # Prefer the galley in the journal's own language when several exist.
        galleys.sort(key=lambda galley: 0 if re.search(OJS[journal]["prefer"], clean(galley[3]), re.I) else 1)
        host, article, galley, _label = galleys[0]
        articles.append({
            "title": clean(title.group(1)),
            "url": f"{host}/article/download/{article}/{galley}",
            "file": f"{article}-{galley}.pdf",
        })
    return name, articles


def run_ojs(journal, output_dir):
    articles_dir = output_dir / "articles"
    names = Counter()
    main_language = OJS[journal]["language"]
    suffixes = {"spa": "_ES", "eng": "_EN", "por": "_PT"}
    for issue_id in ojs_issue_ids(journal):
        name, articles = ojs_issue(journal, issue_id)
        base = safe_name(re.sub(r":\s*[^:]+$", "", name) if ":" in name else name)
        base = safe_name(base.replace("Núm.", "Num"))
        names[base] += 1
        if names[base] > 1:
            base += f"_{issue_id}"
        if any((output_dir / language / f"{base}{'' if language == main_language else suffixes[language]}.pdf").exists()
               for language in suffixes):
            continue
        by_language = defaultdict(list)
        for article in articles:
            path = articles_dir / article["file"]
            if not download_article(article["url"], path):
                continue
            by_language[detect_language(path) or main_language].append((article["title"], path))
        for language, files in by_language.items():
            suffix = "" if language == main_language else suffixes[language]
            count = bind_issue(output_dir / language / f"{base}{suffix}.pdf", files)
            if count is not None:
                print(f"{name} [{language}]: {count} artigos")


# --- Andrews University Digital Commons, PDFs from the Internet Archive --------

DC_ROOT = "https://digitalcommons.andrews.edu/"
DIGITAL_COMMONS = {
    "auss": "Andrews University Seminary Studies",
    "aussj": "Andrews University Seminary Student Journal",
    "ewcis": "Ellen White and Current Issues Symposium",
    "ewis": "Ellen White Issues Symposium",
    "jala": "Journal of Adventist Libraries and Archives",
    "jams": "Journal of Adventist Mission Studies",
    "jas": "Journal of Adventist Studies",
    "jayyam": "Journal of Adventist Youth and Young Adult Ministries",
    "jacl": "Journal of Applied Christian Leadership",
    "pd": "Perspective Digest",
    "shabbat-shalom": "Shabbat Shalom",
}
WAYBACK_CDX = "https://web.archive.org/cdx/search/cdx"
FULL_ISSUE = re.compile(r"\b(full|complete|entire|whole)\s+issue\b", re.I)


def dc_issues(journal):
    """[(volume, number, url)] of a Digital Commons journal, oldest first."""
    page = fetch(f"{DC_ROOT}{journal}/all_issues.html")
    keys = sorted({(int(v), int(i)) for v, i in re.findall(rf"{re.escape(journal)}/vol(\d+)/iss(\d+)", page)})
    return [(volume, number, f"{DC_ROOT}{journal}/vol{volume}/iss{number}/") for volume, number in keys]


def dc_issue(journal, url):
    """Heading ("Volume 61, Number 1 (2023)") and articles [{title, article}] in order."""
    page = fetch(url)
    heading = re.search(r"<h1>(.*?)</h1>", page, re.S)
    articles = []
    for block in re.findall(r'<div class="doc">(.*?)</div>', page, re.S):
        number = re.search(rf"viewcontent\.cgi\?article=(\d+)&(?:amp;)?context={re.escape(journal)}\b", block)
        title = re.search(r'<p><a href="[^"]+"\s*>(.*?)</a>', block, re.S)
        if number and title and not any(item["article"] == number.group(1) for item in articles):
            articles.append({"title": clean(title.group(1)), "article": number.group(1)})
    return clean(heading.group(1)) if heading else "", articles


def fetch_patiently(url, attempts=8):
    """fetch() for the Internet Archive's index, which often answers 502/504 for a while."""
    for attempt in range(attempts):
        try:
            return fetch(url, attempts=1)
        except (urllib.error.URLError, TimeoutError, ConnectionError) as error:
            if attempt == attempts - 1:
                raise
            wait = 30 * (attempt + 1)
            print(f"  ! {error}; nova tentativa em {wait} s")
            time.sleep(wait)


def wayback_index(output_root):
    """[(original, timestamp)] of every PDF of the Digital Commons the Internet
    Archive keeps, read page by page (a filter over the whole site times out).
    Each page is kept in data/magazines/.wayback-andrews/ for a week, so an
    interrupted reading goes on where it stopped."""
    folder = output_root / ".wayback-andrews"
    folder.mkdir(parents=True, exist_ok=True)
    base = urllib.parse.urlencode([("url", f"{DC_ROOT}cgi/viewcontent.cgi"), ("matchType", "prefix")])
    count_file = folder / "pages.txt"
    if not count_file.is_file() or time.time() - count_file.stat().st_mtime > 7 * 86400:
        count_file.write_text(fetch_patiently(f"{WAYBACK_CDX}?{base}&showNumPages=true").strip() or "0")
    pages = int(count_file.read_text())
    rows = []
    for page in range(pages):
        cache = folder / f"page-{page}.json"
        if cache.is_file() and time.time() - cache.stat().st_mtime < 7 * 86400:
            found = json.loads(cache.read_text(encoding="utf-8"))
        else:
            query = base + "&" + urllib.parse.urlencode([
                ("filter", "statuscode:200"), ("filter", "mimetype:application/pdf"),
                ("fl", "original,timestamp"), ("page", str(page))])
            found = [line.split() for line in fetch_patiently(f"{WAYBACK_CDX}?{query}").splitlines()
                     if len(line.split()) == 2]
            temporary = cache.with_suffix(".tmp")
            temporary.write_text(json.dumps(found), encoding="utf-8")
            temporary.replace(cache)
            print(f"  índice do Internet Archive: página {page + 1}/{pages}, {len(found)} PDFs")
        rows += found
    return rows


def wayback_copies(journal, output_root=MAGAZINE_DIR):
    """{article number: Wayback URL of its PDF} for the copies the Internet Archive keeps."""
    copies = {}
    for original, timestamp in wayback_index(output_root):
        match = re.search(r"article=(\d+)\b.*?[&;]context=([a-z-]+)", original)
        if match and match.group(2) == journal:
            copies[match.group(1)] = f"https://web.archive.org/web/{timestamp}id_/{original}"
    return copies


def issue_name(volume, number, heading):
    year = re.search(r"\((?:[^)]*?)(\d{4})\)", heading)
    return f"Vol_{volume}_No_{number}" + (f"_{year.group(1)}" if year else "")


def local_copies(journal, local_dir):
    """{article number: path} of PDFs saved by hand as <journal>-<article>.pdf
    (e.g. with DownThemAll! from the page --links writes)."""
    if not local_dir or not local_dir.is_dir():
        return {}
    found = {}
    for path in local_dir.glob(f"{journal}-*.pdf"):
        match = re.fullmatch(rf"{re.escape(journal)}-(\d+)(?:\s*\(\d+\))?\.pdf", path.name)
        if match and path.stat().st_size and path.read_bytes()[:4] == b"%PDF":
            found[match.group(1)] = path
    return found


def write_links(links_path, journal, missing):
    """Append to an HTML page the Digital Commons links of the articles still missing,
    each labelled <journal>-<article> (DownThemAll! mask: *text*.pdf)."""
    if not links_path or not missing:
        return
    new = not links_path.exists()
    with links_path.open("a", encoding="utf-8") as page:
        if new:
            page.write('<!DOCTYPE html><meta charset="utf-8"><title>PDFs em falta (Digital Commons)</title>\n'
                       '<p>Descarregue com o DownThemAll! (máscara <code>*text*.pdf</code>) para a pasta indicada.</p>\n')
        page.write(f"<h2>{html.escape(DIGITAL_COMMONS[journal])} ({len(missing)})</h2>\n<ul>\n")
        for heading, item in missing:
            url = f"{DC_ROOT}cgi/viewcontent.cgi?article={item['article']}&context={journal}"
            page.write(f'<li><a href="{html.escape(url)}">{journal}-{item["article"]}</a> '
                       f'{html.escape(heading)} — {html.escape(item["title"])}</li>\n')
        page.write("</ul>\n")


def run_digital_commons(journal, output_dir, local_dir=None, links_path=None, partial=False):
    """Issues whose articles are all at hand (saved by hand or kept by the
    Internet Archive) are bound; the others wait, their missing articles listed
    with --links, unless --partial binds them with what there is."""
    articles_dir = output_dir / "articles"
    copies = wayback_copies(journal)
    local = local_copies(journal, local_dir)
    print(f"{DIGITAL_COMMONS[journal]}: {len(copies)} PDFs no Internet Archive, {len(local)} descarregados à mão")
    missing_all, waiting = [], 0
    for volume, number, url in dc_issues(journal):
        heading, articles = dc_issue(journal, url)
        output_path = output_dir / f"{issue_name(volume, number, heading)}.pdf"
        if output_path.exists() or not articles:
            continue
        full = [item for item in articles if FULL_ISSUE.search(item["title"])]
        parts = [item for item in articles if item not in full]
        at_hand = lambda item: item["article"] in local or item["article"] in copies
        have = [item for item in parts if at_hand(item)]
        if full and at_hand(full[0]) and len(have) < len(parts):
            chosen, missing = [(heading or full[0]["title"], full[0])], []
        else:
            chosen, missing = [(item["title"], item) for item in have], [item for item in parts if not at_hand(item)]
        if missing:
            missing_all += [(heading, item) for item in missing]
            if not partial or not chosen:
                waiting += 1
                continue
        files = []
        for title, item in chosen:
            if item["article"] in local:
                files.append((title, local[item["article"]]))
                continue
            path = articles_dir / f"{item['article']}.pdf"
            if download_article(copies[item["article"]], path):
                files.append((title, path))
        count = bind_issue(output_path, files)
        print(f"{heading or output_path.stem}: {count} artigos" + (f" ({len(missing)} em falta)" if missing else ""))
    write_links(links_path, journal, missing_all)
    if missing_all:
        print(f"{len(missing_all)} artigos sem cópia; {waiting} números à espera deles" +
              (f" (lista em {links_path})" if links_path else " (use --links para os listar)"))


# --- AUSS from the Center for Adventist Research's open folders -------------

CAR_AUSS = "https://www.andrews.edu/library/car/cardigital/Periodicals/AUSS/"
AUSS_FIRST_YEAR = 1963  # volume 1


def car_listing(path=""):
    """(folders, PDF files) of an Apache directory listing under CAR_AUSS."""
    page = fetch(CAR_AUSS + urllib.parse.quote(path))
    names = [urllib.parse.unquote(html.unescape(name)) for name in re.findall(r'href="([^"?/][^"?]*)"', page)
             if not name.startswith("http")]
    return [name for name in names if name.endswith("/")], [name for name in names if name.lower().endswith(".pdf")]


def auss_car_plan():
    """{(year, number): {"full": path} or {"articles": [paths]}} from the folders."""
    plan = {}
    full_patterns = [r"(\d{4})_v\d+_n(\d)\.pdf", r"(\d{4})_\d+_0?(\d)\.pdf", r"(\d{4})-(\d)\.pdf"]

    def scan(path):
        folders, files = car_listing(path)
        for name in files:
            for pattern in full_patterns:
                match = re.fullmatch(pattern, name)
                if match:
                    plan.setdefault((int(match.group(1)), int(match.group(2))), {})["full"] = path + name
                    break
            else:
                match = re.fullmatch(r"(\d{4})-(\d)-\d+(?:-\d+)?\.pdf", name)
                if match:
                    plan.setdefault((int(match.group(1)), int(match.group(2))), {}).setdefault("articles", []).append(path + name)
        for folder in folders:
            if re.match(r"\d{4}", folder):
                scan(path + folder)

    scan("")
    for entry in plan.values():
        if "articles" in entry:
            # 00-0, 00-1, 00-2 (cover, contents) first, then the articles in order
            entry["articles"].sort(key=lambda name: [int(n) for n in re.findall(r"\d+", name.rsplit("/", 1)[-1])[2:]])
    return plan


def first_page_words(path):
    import pymupdf

    try:
        with pymupdf.open(path) as document:
            text = " ".join(document.load_page(i).get_text() for i in range(min(2, document.page_count)))
    except Exception:  # a damaged file: no title from it
        return "", set()
    return text, set(re.findall(r"[a-z0-9]+", title_key_spaced(text)))


def title_key_spaced(text):
    text = unicodedata.normalize("NFKD", clean(text).casefold())
    return "".join(char for char in text if not unicodedata.combining(char))


def article_title(path, titles, number):
    """The table-of-contents title whose words the first page carries, else its first line."""
    text, words = first_page_words(path)
    best, best_score = None, 0
    for title in titles:
        wanted = [word for word in re.findall(r"[a-z0-9]+", title_key_spaced(title)) if len(word) > 3]
        if not wanted:
            continue
        score = sum(word in words for word in wanted) / len(wanted)
        if score > best_score:
            best, best_score = title, score
    if best and best_score >= 0.6:
        return best
    lines = [line.strip() for line in text.splitlines() if len(re.findall(r"[A-Za-z]", line)) >= 4]
    return (lines[0][:90] if lines else f"Parte {number}")


def run_auss_car(output_dir):
    articles_dir = output_dir / "articles"
    known = {(volume, number) for volume, number, _ in dc_issues("auss")}
    plan = auss_car_plan()
    print(f"AUSS: {len(plan)} números nas pastas da biblioteca, {len(known)} no Digital Commons")
    for (year, number), entry in sorted(plan.items()):
        volume = year - AUSS_FIRST_YEAR + 1
        if (volume, number) not in known:
            print(f"  - {year}-{number}: não está no índice do Digital Commons, ignorado")
            continue
        output_path = output_dir / f"Vol_{volume}_No_{number}_{year}.pdf"
        if output_path.exists():
            continue
        if "full" in entry:
            if download_article(CAR_AUSS + entry["full"], output_path):
                print(f"Vol. {volume} No. {number} ({year}): número completo")
            continue
        heading, toc = dc_issue("auss", f"{DC_ROOT}auss/vol{volume}/iss{number}/")
        titles = [item["title"] for item in toc]
        files = []
        for index, name in enumerate(entry["articles"], 1):
            path = articles_dir / name.replace("/", "_")
            if download_article(CAR_AUSS + name, path):
                files.append((article_title(path, titles, index), path))
        count = bind_issue(output_path, files)
        print(f"{heading or output_path.stem}: {count} partes")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("journal", choices=["jats", "auss-car"] + list(OJS) + list(DIGITAL_COMMONS))
    parser.add_argument("--output", type=Path, help="pasta de destino (predefinição: data/magazines/<revista>)")
    parser.add_argument("--local", type=Path, help="Digital Commons: pasta com PDFs descarregados à mão (<revista>-<artigo>.pdf)")
    parser.add_argument("--links", type=Path, help="Digital Commons: página HTML onde juntar as ligações dos PDFs em falta")
    parser.add_argument("--partial", action="store_true", help="Digital Commons: juntar também os números a que faltam artigos")
    args = parser.parse_args()
    output_dir = args.output or MAGAZINE_DIR / args.journal.replace("-car", "")
    output_dir.mkdir(parents=True, exist_ok=True)
    if args.journal == "jats":
        run_jats(output_dir)
    elif args.journal == "auss-car":
        run_auss_car(output_dir)
    elif args.journal in DIGITAL_COMMONS:
        run_digital_commons(args.journal, output_dir, args.local, args.links, args.partial)
    else:
        run_ojs(args.journal, output_dir)
    summary = {path.parent.name: 0 for path in output_dir.rglob("*.pdf") if path.parent.name != "articles"}
    for path in output_dir.rglob("*.pdf"):
        if path.parent.name != "articles":
            summary[path.parent.name] += 1
    print(json.dumps(summary, ensure_ascii=False))


if __name__ == "__main__":
    main()
