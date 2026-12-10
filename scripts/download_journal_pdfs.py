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
        except (urllib.error.URLError, TimeoutError, ConnectionError) as error:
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
        try:
            with pymupdf.open(pdf_path) as source:
                if not source.page_count:
                    continue
                toc.append([1, title, bound.page_count + 1])
                bound.insert_pdf(source)
        except (RuntimeError, ValueError) as error:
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
        for page in list(document)[:6]:
            words += re.findall(r"[^\W\d_]+", page.get_text().casefold())
    counts = Counter(words)
    scores = {language: sum(counts[word] for word in vocabulary) for language, vocabulary in LANGUAGE_WORDS.items()}
    language = max(scores, key=scores.get)
    return language if scores[language] else "spa"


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
            by_language[detect_language(path)].append((article["title"], path))
        for language, files in by_language.items():
            suffix = "" if language == main_language else suffixes[language]
            count = bind_issue(output_dir / language / f"{base}{suffix}.pdf", files)
            if count is not None:
                print(f"{name} [{language}]: {count} artigos")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("journal", choices=["jats"] + list(OJS))
    parser.add_argument("--output", type=Path, help="pasta de destino (predefinição: data/magazines/<revista>)")
    args = parser.parse_args()
    output_dir = args.output or MAGAZINE_DIR / args.journal
    output_dir.mkdir(parents=True, exist_ok=True)
    if args.journal == "jats":
        run_jats(output_dir)
    else:
        run_ojs(args.journal, output_dir)
    summary = {path.parent.name: 0 for path in output_dir.rglob("*.pdf") if path.parent.name != "articles"}
    for path in output_dir.rglob("*.pdf"):
        if path.parent.name != "articles":
            summary[path.parent.name] += 1
    print(json.dumps(summary, ensure_ascii=False))


if __name__ == "__main__":
    main()
