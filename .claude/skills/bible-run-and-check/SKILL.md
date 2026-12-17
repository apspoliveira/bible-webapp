---
name: bible-run-and-check
description: "Use when asked to run, restart, test, rebuild or check this Bible study app (serve.py on 8791, importer on 8792, React build in frontend/, service worker cache, headless screenshots). Not for importing content (see bible-import-content)."
---

# Run and check the Bible app

## Start

Both apps run as systemd **user services** that start at boot (linger is on) and restart themselves if they die:

- `bible-app.service`: `serve.py` on port 8791 (`PYTHONPATH=scripts`, interpreter `.venv/bin/python`). React app: http://localhost:8791/app/ ; old pages stay at the root (`biblia.html`, `index.html`, …).
- `bible-importer.service`: `importer/serve.py` on port 8792 (the separate app that only fills `data/`).
- Units live in `~/.config/systemd/user/`. Manage them with `systemctl --user status|restart|stop|disable bible-app bible-importer`; logs with `journalctl --user -u bible-app -f`. `Restart=always`, so only `stop` keeps one down.
- **Do not start a second copy by hand** (`serve.py`, `./start-importer.sh`): the port is taken. To pick up code changes in Python, `systemctl --user restart bible-app`; static files (legacy JS/CSS, `app/`) need no restart.
- Plain `python3 serve.py` fails anyway: it needs `scripts/` on the path and `pymupdf` from `.venv`.
- Before restarting the importer, check its log for a running POST or a running channel/site run: the user may be saving transcripts, and an interrupted run restarts from `progress.json`.
- If systemd is not available, run them in the background by hand (`PYTHONPATH=scripts .venv/bin/python serve.py`, `./start-importer.sh`), note the PIDs and **stop only what you started, by PID**; never `pkill -f`/`pgrep -f` with a pattern that also appears in your own shell command.

## Test

- Python: `PYTHONPATH=scripts .venv/bin/python -m unittest discover -s tests` (no pytest in `.venv`).
- JS: `node tests/<file>.js` (Node's test runner), e.g. `tests/test_free_practice.js`.
- Types: `cd frontend && npx tsc --noEmit -p .`

## Rebuild the React app

`cd frontend && npm run build`. It writes to `app/` (committed), so the build changes many hashed files in `git status`: that is expected. Source is `frontend/src/`; never edit `app/`.

## Service worker cache

Bump `CACHE_NAME` in `sw.js` (`biblia-app-vNNN`) whenever any cached file changes (legacy JS/CSS, `app/`). Legacy pages load scripts with `?v=N` query strings in the `.html` files: bump those too when the script changes.

## Look at the UI without a person

`node scripts/ui_shot.mjs out.png WIDTH HEIGHT URL "js to run" waitMs [dark]` (headless Chrome through CDP, node 24). The JS runs in the page and its return value is printed as `JS -> …`; wrap awaits in an async function. Check desktop (1280) and phone (390). Say plainly what was verified this way and what was not (sound, Firefox, real phones).

## Rules of the project

- The user writes pt-PT: answer in Portuguese.
- Nothing is committed or pushed without being asked. `data/study-books/`, `data/commentary/`, `data/magazines/` and local indexes are git-ignored on purpose.
