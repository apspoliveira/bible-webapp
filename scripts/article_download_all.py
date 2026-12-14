#!/usr/bin/env python3
"""Download the queued articles without the browser, keeping only those that cite Bible verses.

  PYTHONPATH=scripts .venv/bin/python scripts/article_download_all.py [--site ID ...] [--lang three|eng|por|spa]
                                                                      [--limit N] [--workers 6]

One request per second per site (more sites at once), robots.txt respected, resumable: it only takes items still
"new" (add --retry to include the failed ones). A site that refuses 5 times in a row is left to the bookmarklets.
Stop with Ctrl+C or `touch data/articles/queue.stop`.
"""
import argparse
import collections
import itertools
import sys
import threading
import time

import article_capture as capture
import article_queue as queue
import verse_filter

STOP_FILE = queue.QUEUE_FILE.with_name("queue.stop")
SAVE_LOCK = threading.Lock()  # one article at a time into the issue files
STOP_AFTER_BLOCKED = 5


def interleave(items):
    """Items round-robin by site, so every site is served at once instead of one after another."""
    by_site = collections.defaultdict(list)
    for item in items:
        by_site[item["site"]].append(item)
    return [x for group in itertools.zip_longest(*by_site.values()) for x in group if x]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--site", action="append", default=[], help="only this site id (repeatable)")
    parser.add_argument("--lang", default="three", choices=["three", "eng", "por", "spa", "oth", "all"])
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--workers", type=int, default=6)
    parser.add_argument("--retry", action="store_true")
    args = parser.parse_args()

    states = ("new", "failed") if args.retry else ("new",)
    langs = {"three": ("eng", "por", "spa"), "all": None}.get(args.lang, (args.lang,))
    items = [i for i in queue.load()["items"].values() if i["status"] in states and not queue.is_noise(i["url"])
             and (not args.site or i["site"] in args.site) and (langs is None or i.get("lang", "eng") in langs)]
    items = interleave(sorted(items, key=lambda i: i.get("date") or "", reverse=True))
    if args.limit:
        items = items[:args.limit]
    STOP_FILE.unlink(missing_ok=True)
    stats = collections.Counter()
    refused = collections.Counter()
    gave_up = set()
    lock = threading.Lock()
    started, total = time.time(), len(items)
    cursor = iter(items)

    def report():
        done = sum(stats[k] for k in ("saved", "noverses", "failed", "blocked"))
        rate = done / max(1, time.time() - started)
        left = (total - done) / rate if rate else 0
        print(f"[{done}/{total}] guardados {stats['saved']}, sem versículos {stats['noverses']}, "
              f"bloqueados {stats['blocked']}, erros {stats['failed']} · {rate * 60:.0f}/min · faltam ~{left / 60:.0f} min", flush=True)

    def worker():
        while not STOP_FILE.exists():
            with lock:
                item = next(cursor, None)
            if item is None:
                return
            if item["site"] in gave_up:
                continue
            try:
                page = queue.fetch_page(item["url"])
                with SAVE_LOCK:
                    queue.fetch_saved(item["url"], page)
                result = "saved"
            except verse_filter.NoVerses as error:
                queue.mark(item["url"], "skipped", error=str(error))
                result = "noverses"
            except queue.Blocked as error:
                queue.mark(item["url"], "blocked", error=str(error))
                result = "blocked"
            except Exception as error:  # noqa: BLE001 — one bad page must not stop the run
                queue.mark(item["url"], "failed", error=str(error)[:300])
                result = "failed"
            with lock:
                stats[result] += 1
                if result == "blocked":
                    refused[item["site"]] += 1
                    if refused[item["site"]] >= STOP_AFTER_BLOCKED and item["site"] not in gave_up:
                        gave_up.add(item["site"])
                        print(f"-- {item['siteName']}: recusa descargas automáticas, deixado para os favoritos", flush=True)
                elif result != "failed":
                    refused[item["site"]] = 0
                if sum(stats.values()) % 25 == 0:
                    report()

    print(f"{total} artigos por descarregar ({args.workers} sites em paralelo)", flush=True)
    threads = [threading.Thread(target=worker, daemon=True) for _ in range(args.workers)]
    try:
        for thread in threads:
            thread.start()
        for thread in threads:
            while thread.is_alive():
                thread.join(1)
    except KeyboardInterrupt:
        STOP_FILE.touch()
        print("A parar…", flush=True)
        for thread in threads:
            thread.join(60)
    queue.relabel()
    report()
    STOP_FILE.unlink(missing_ok=True)


if __name__ == "__main__":
    sys.exit(main())
