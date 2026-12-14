#!/usr/bin/env python3
"""Fill the article queue offline with every ready-made site of artigo-captura.html.

  PYTHONPATH=scripts .venv/bin/python scripts/article_discover_all.py [filtro-do-site ...]

Runs without the browser (resumable: known addresses are skipped, so run it again to catch up).
"""
import re
import sys
from pathlib import Path

import article_queue as queue

ROOT = Path(__file__).resolve().parent.parent


def presets():
    return [(p["kind"], p["base"], p["name"]) for p in queue.presets()]


def main():
    only = [a.lower() for a in sys.argv[1:]]
    for kind, base, name in presets():
        if only and not any(o in base.lower() or o in name.lower() for o in only):
            continue
        total, cursor = 0, 0
        while True:
            try:
                result = queue.discover(kind, base, cursor)
            except Exception as error:  # blocked or broken site: go on with the next one
                print(f"{name}: {error}", flush=True)
                break
            total += result["added"]
            cursor = result.get("next")
            print(f"{name}: +{total}", flush=True)
            if not cursor:
                break
        print(f"== {name}: {total} novos", flush=True)
    queue.relabel()


if __name__ == "__main__":
    main()
