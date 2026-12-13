#!/usr/bin/env python3
"""Create a playlist on your own YouTube account for each channel listing in
data/youtube/listings/ (one JSON per channel: {"channel", "videos": [{videoId, title}]}).

Uses the official YouTube Data API v3 with your authorisation (OAuth): no
password is ever stored here. Once only:
  1. https://console.cloud.google.com/ -> new project -> "APIs & Services" ->
     enable "YouTube Data API v3";
  2. "OAuth consent screen": External, add your own Google account as a test user;
  3. "Credentials" -> "Create credentials" -> "OAuth client ID" -> "Desktop app"
     -> download the JSON to ~/.config/bible-webapp/youtube-client-secret.json.
The first run opens the browser to authorise; the token is kept next to it.

Quota: 10 000 units a day; creating a playlist or adding a video costs 50, so
about 200 videos a day. When the quota runs out the script saves where it was
and stops: run it again the next day (state in data/youtube/playlists-state.json).
A playlist holds at most 5000 videos: bigger channels get "parte 2", "parte 3"…

Examples:
  youtube_playlists.py --dry-run                   # what it would do, and how many days
  youtube_playlists.py --max-per-channel 50        # the first 50 videos of each channel
  youtube_playlists.py --only 3abn --only ellenwhite
"""
import argparse
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LISTINGS = ROOT / "data" / "youtube" / "listings"
STATE = ROOT / "data" / "youtube" / "playlists-state.json"
CONFIG = Path.home() / ".config" / "bible-webapp"
SECRET = CONFIG / "youtube-client-secret.json"
TOKEN = CONFIG / "youtube-token.json"
SCOPES = ["https://www.googleapis.com/auth/youtube"]
PLAYLIST_MAX = 5000
COST = 50          # units per insert
DAILY = 10_000


class QuotaExceeded(Exception):
    pass


def youtube():
    from google.auth.transport.requests import Request
    from google.oauth2.credentials import Credentials
    from google_auth_oauthlib.flow import InstalledAppFlow
    from googleapiclient.discovery import build

    creds = Credentials.from_authorized_user_file(str(TOKEN), SCOPES) if TOKEN.is_file() else None
    if creds and creds.expired and creds.refresh_token:
        creds.refresh(Request())
    if not creds or not creds.valid:
        if not SECRET.is_file():
            sys.exit(f"Falta {SECRET} (ver as instruções no início deste script).")
        creds = InstalledAppFlow.from_client_secrets_file(str(SECRET), SCOPES).run_local_server(port=0)
        CONFIG.mkdir(parents=True, exist_ok=True)
        TOKEN.write_text(creds.to_json())
        TOKEN.chmod(0o600)
    return build("youtube", "v3", credentials=creds, cache_discovery=False)


def call(request):
    """Execute, retrying transient errors; QuotaExceeded when the day's quota is gone."""
    from googleapiclient.errors import HttpError
    for attempt in range(5):
        try:
            return request.execute()
        except HttpError as error:
            reason = ""
            try:
                reason = json.loads(error.content)["error"]["errors"][0]["reason"]
            except Exception:
                pass
            if reason in ("quotaExceeded", "dailyLimitExceeded"):
                raise QuotaExceeded() from error
            if error.resp.status in (409, 429, 500, 503) or reason == "rateLimitExceeded":
                time.sleep(5 * (attempt + 1))
                continue
            raise
    return request.execute()


def load_state():
    return json.loads(STATE.read_text(encoding="utf-8")) if STATE.is_file() else {}


def save_state(state):
    tmp = STATE.with_suffix(".tmp")
    tmp.write_text(json.dumps(state, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(STATE)


def listings(only):
    for path in sorted(LISTINGS.glob("*.json")):
        if only and not any(word.lower() in path.stem.lower() for word in only):
            continue
        data = json.loads(path.read_text(encoding="utf-8"))
        videos = list(dict.fromkeys(v["videoId"] for v in data.get("videos") or [] if v.get("videoId")))
        if videos:
            yield path.stem, data.get("channel") or path.stem, videos


def plan(only, limit):
    """[(listing, channel, part, title, [video ids])]"""
    out = []
    for stem, channel, videos in listings(only):
        if limit:
            videos = videos[:limit]
        parts = [videos[i:i + PLAYLIST_MAX] for i in range(0, len(videos), PLAYLIST_MAX)]
        for number, chunk in enumerate(parts, 1):
            title = channel if len(parts) == 1 else f"{channel} — parte {number}"
            out.append((stem, channel, number, title[:150], chunk))
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--only", action="append", help="só as listagens cujo nome contém isto (repetível)")
    parser.add_argument("--max-per-channel", type=int, default=0, help="no máximo N vídeos por canal (0: todos)")
    parser.add_argument("--privacy", choices=["private", "unlisted", "public"], default="private")
    parser.add_argument("--dry-run", action="store_true", help="só mostrar o que faria e quanta quota gasta")
    args = parser.parse_args()

    state = load_state()
    todo = plan(args.only, args.max_per_channel)
    units = 0
    for stem, _channel, part, _title, videos in todo:
        entry = state.get(f"{stem}#{part}", {})
        units += (0 if entry.get("playlistId") else COST) + COST * len(set(videos) - set(entry.get("added", [])))
    print(f"{len(todo)} playlists, {sum(len(t[4]) for t in todo)} vídeos; falta gastar {units} unidades "
          f"(~{units / DAILY:.1f} dias com a quota gratuita)")
    if args.dry_run:
        return

    api = youtube()
    try:
        for stem, channel, part, title, videos in todo:
            key = f"{stem}#{part}"
            entry = state.setdefault(key, {"title": title, "added": []})
            if not entry.get("playlistId"):
                body = {"snippet": {"title": title, "description":
                                    f"Vídeos do canal {channel} (lista criada pela app de estudo bíblico).",
                                    "defaultLanguage": "pt"},
                        "status": {"privacyStatus": args.privacy}}
                entry["playlistId"] = call(api.playlists().insert(part="snippet,status", body=body))["id"]
                save_state(state)
                print(f"criada: {title}", flush=True)
            added = set(entry["added"])
            for position, video in enumerate(videos):
                if video in added:
                    continue
                try:
                    call(api.playlistItems().insert(part="snippet", body={"snippet": {
                        "playlistId": entry["playlistId"],
                        "resourceId": {"kind": "youtube#video", "videoId": video}}}))
                except QuotaExceeded:
                    raise
                except Exception as error:  # removed or private video: note it and go on
                    entry.setdefault("failed", []).append(video)
                    print(f"  {video}: {str(error)[:120]}", flush=True)
                entry["added"].append(video)
                added.add(video)
                if len(entry["added"]) % 25 == 0:
                    save_state(state)
            save_state(state)
            print(f"completa: {title} ({len(videos)} vídeos)", flush=True)
    except QuotaExceeded:
        save_state(state)
        print("A quota de hoje acabou. Volte a correr o script amanhã: continua onde parou.")
        return
    print("Todas as playlists estão completas.")


if __name__ == "__main__":
    main()
