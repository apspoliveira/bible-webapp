#!/usr/bin/env python3
"""Download the 3ABN programme transcripts (https://3abn.com/Series/) that are missing and
add them to the library meanwhile, a few at a time so that imports started from
transcricoes.html are not kept waiting. Can be stopped and run again: it continues.

    python scripts/update_3abn.py
"""
import os
from pathlib import Path
import re
import subprocess
import sys
import time

SCRIPTS = Path(__file__).resolve().parent
ENV = {**os.environ, "PYTHONUTF8": "1"}


def import_some():
    """Import up to 20; True when nothing was left to import."""
    result = subprocess.run([sys.executable, str(SCRIPTS / "import_youtube_transcripts.py"), "--platform", "3abn",
                             "--limit", "20", "--wait", "300"], cwd=SCRIPTS.parent, env=ENV, encoding="utf-8",
                            errors="replace", stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    last = (result.stdout.strip().splitlines() or [""])[-1]
    print(time.strftime("[%Y-%m-%d %H:%M:%S] ") + "biblioteca: " + last, flush=True)
    found = re.search(r"e (\d+) transcrições.*?, (\d+) ignorados", last)
    return result.returncode != 0 or not found or int(found.group(1)) + int(found.group(2)) < 20


def main():
    download = subprocess.Popen([sys.executable, str(SCRIPTS / "download_media_transcripts.py"), "--platform", "3abn"],
                                cwd=SCRIPTS.parent, env=ENV)
    while download.poll() is None:
        time.sleep(120 if import_some() else 10)
    while not import_some():
        time.sleep(10)
    print("Terminado.", flush=True)
    return download.returncode


if __name__ == "__main__":
    sys.exit(main())
