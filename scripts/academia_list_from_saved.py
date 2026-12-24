#!/usr/bin/env python3
"""List the documents of Academia.edu listing pages that the user SAVED from the browser (File > Save page). Nothing is fetched.

  PYTHONPATH=scripts .venv/bin/python scripts/academia_list_from_saved.py [pasta] [saida.json]
Reads every MostDownloaded*.html / *.html with an Academia listing in the folder; merges by document id; keeps existing entries.
"""
import html, json, re, sys
from pathlib import Path

folder = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.home() / "Transferências"
out = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parent.parent / "data" / "academia" / "seventh-day-adventist-theology.json"
docs = {d["id"]: d for d in json.loads(out.read_text())["documents"]} if out.is_file() else {}
for f in sorted(folder.glob("*.html")):
    text = f.read_text("utf-8", "replace")
    if "Academia.edu" not in text[:5000] or "Research Papers" not in text[:20000]:
        continue
    for m in re.finditer(r'<a[^>]+href="(https://[^"/]*academia\.edu/(\d+)/[^"?#]*)[^>]*>(.*?)</a>', text, re.S):
        url, id_, inner = m.groups()
        title = html.unescape(re.sub(r"<[^>]+>|\s+", " ", inner)).strip()
        d = docs.setdefault(id_, {"id": id_, "url": url, "title": "", "status": "to-download"})
        if len(title) > len(d["title"]):
            d["title"] = title
status_file = out.with_name("import-status.json")
if status_file.is_file():  # what scripts/import_academia_downloads.py has already done with each document
    for id_, info in json.loads(status_file.read_text()).get("documents", {}).items():
        if id_ in docs:
            docs[id_]["status"] = info.get("status", docs[id_]["status"])
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps({"source": "https://www.academia.edu/Documents/in/Seventh-day_adventist_theology", "documents": sorted(docs.values(), key=lambda d: int(d["id"]))}, ensure_ascii=False, indent=1))
print(len(docs), "documentos ->", out)
