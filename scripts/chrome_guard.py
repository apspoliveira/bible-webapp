"""Closes the headless Chromes of the Facebook readers that were left behind (their reader is gone).

Only processes of this user whose profile folder is one the readers create (~/.cache/bible-webapp/chrome/fb-scrape-…, fb-search-…)
and whose parent is not one of the reader scripts are touched, so a reading in progress is never closed."""
import os
import re
import shutil
import signal
import subprocess
import time
from pathlib import Path

PROFILES = Path.home() / ".cache" / "bible-webapp" / "chrome"  # on disk: /tmp is held in memory
PROFILE = re.compile(r"--user-data-dir=(%s/fb-(?:scrape|search)-[A-Za-z0-9_]+)(?=\s|$)" % re.escape(str(PROFILES)))
READERS = ("facebook_scrape.mjs", "facebook_search.mjs")
MEMORY, CPU = "5G", "400%"  # 400% = four processors


def _command(pid):
    try:
        return Path("/proc/%s/cmdline" % pid).read_bytes().replace(b"\0", b" ").decode("utf-8", "replace")
    except OSError:
        return ""


def _parent(pid):
    try:
        return Path("/proc/%s/stat" % pid).read_text().rsplit(")", 1)[1].split()[1]
    except (OSError, IndexError):
        return ""


_cage = None


def limited(command):
    """The command with limits the system itself enforces, so that a reader (and its Chrome) cannot stall the
    computer: at most MEMORY of RAM and no swap, at most CPU of the processors, the lowest priority for processor and
    disk, and the first to be closed if memory runs out. Each limit is used where the system has it."""
    global _cage
    if _cage is None:
        cage = ["systemd-run", "--user", "--scope", "--quiet", "--collect", "-p", "MemoryMax=" + MEMORY,
                "-p", "MemorySwapMax=0", "-p", "CPUQuota=" + CPU, "--"]
        try:
            _cage = cage if subprocess.run(cage + ["true"], capture_output=True, timeout=20).returncode == 0 else []
        except (OSError, subprocess.SubprocessError):
            _cage = []
        if not _cage:
            print("Aviso: não há limite de memória do sistema para o Chrome (systemd-run indisponível).", flush=True)
    prefix = list(_cage)
    for tool in (["choom", "-n", "800", "--"], ["ionice", "-c", "3"], ["nice", "-n", "15"]):
        if shutil.which(tool[0]):
            prefix += tool
    return prefix + list(command)


def sweep():
    """Kills the orphaned Chromes and removes their profiles. Returns how many browsers were closed."""
    closed = 0
    for entry in Path("/proc").glob("[0-9]*"):
        command = _command(entry.name)
        found = PROFILE.search(command)
        if not found or "--type=" in command:  # only the browser process; its children follow it
            continue
        if any(reader in _command(_parent(entry.name)) for reader in READERS):
            continue
        try:
            os.kill(int(entry.name), signal.SIGTERM)
        except (OSError, ValueError):
            continue
        closed += 1
        shutil.rmtree(found.group(1), ignore_errors=True)
    remove_abandoned()
    return closed


def remove_abandoned(older=120):
    """Removes the profile folders no process uses (a reader that was killed could not remove its own)."""
    used = " ".join(_command(e.name) for e in Path("/proc").glob("[0-9]*"))
    for folder in PROFILES.glob("fb-*"):
        try:
            if folder.name not in used and time.time() - folder.stat().st_mtime > older:
                shutil.rmtree(folder, ignore_errors=True)
        except OSError:
            pass


def reading():
    """True while a page is being read (the search for new pages waits for it)."""
    return any("facebook_scrape.mjs" in _command(e.name).split(" --")[0] and "node" in _command(e.name).split(" ")[0]
               for e in Path("/proc").glob("[0-9]*"))
