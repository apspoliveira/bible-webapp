#!/usr/bin/env python3
"""For the documents of data/academia/seventh-day-adventist-theology.json that are still «to-download», look for a legally open copy
(OpenAlex: the publisher's or a repository's open-access PDF, never academia.edu itself) and download it.

  PYTHONPATH=scripts .venv/bin/python scripts/academia_open_versions.py [--limit 60] [--delay 1.5]

PDFs go to data/academia/open-pdfs/<id>.pdf; status becomes «open-downloaded» (or «no-open-copy», so it is not asked again).
Then import them: python scripts/import_academia_downloads.py data/academia/open-pdfs
OpenAlex without an API key allows about 100 searches per day (set OPENALEX_API_KEY to raise it). Nothing is sent but the title.
"""
import argparse
import difflib
import json
import os
import re
import time
import unicodedata
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIST = ROOT / "data" / "academia" / "seventh-day-adventist-theology.json"
PDFS = ROOT / "data" / "academia" / "open-pdfs"
AGENT = "bible-study-app/1.0 (personal study library; open-access lookups only)"


def norm(text):
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", text).strip()


def get(url, binary=False):
    request = urllib.request.Request(url, headers={"User-Agent": AGENT})
    with urllib.request.urlopen(request, timeout=45) as response:
        data = response.read(60_000_000)
    return data if binary else json.loads(data)


def find_pdf(title):
    params = {"filter": "title.search:" + title.replace(",", " ").replace(":", " ")[:200],
              "select": "title,best_oa_location,locations", "per-page": "5"}
    if os.environ.get("OPENALEX_API_KEY"):
        params["api_key"] = os.environ["OPENALEX_API_KEY"]
    data = get("https://api.openalex.org/works?" + urllib.parse.urlencode(params))
    for work in data.get("results", []):
        if difflib.SequenceMatcher(None, norm(title), norm(work.get("title") or "")).ratio() < 0.9:
            continue
        for location in [work.get("best_oa_location")] + (work.get("locations") or []):
            url = (location or {}).get("pdf_url")
            if url and "academia.edu" not in url:
                return url
    return None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=60)
    parser.add_argument("--delay", type=float, default=1.5)
    args = parser.parse_args()
    catalog = json.loads(LIST.read_text(encoding="utf-8"))
    PDFS.mkdir(parents=True, exist_ok=True)
    asked = found = 0
    for doc in catalog["documents"]:
        if doc["status"] != "to-download" or not doc["title"] or asked >= args.limit:
            continue
        asked += 1
        try:
            url = find_pdf(doc["title"])
            if url:
                data = get(url, binary=True)
                if data[:5] == b"%PDF-":
                    (PDFS / f"{doc['id']}.pdf").write_bytes(data)
                    doc["status"], doc["openUrl"] = "open-downloaded", url
                    found += 1
                else:
                    doc["status"] = "no-open-copy"
            else:
                doc["status"] = "no-open-copy"
        except Exception as error:  # a network or quota error: leave it for another day
            print("parou:", str(error)[:100])
            break
        print(doc["status"], doc["title"][:70], flush=True)
        time.sleep(args.delay)
    LIST.write_text(json.dumps(catalog, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{asked} procurados, {found} descarregados.")


if __name__ == "__main__":
    main()
