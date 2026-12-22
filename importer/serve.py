"""Loopback-only server of the importer: a separate app that only fills data/
(transcripts of videos and audios, articles of sites). The Bible app (../serve.py)
reads what is saved here. Port 8792."""
import http.server
import json
import os
import signal
import socketserver
import subprocess
import sys
import time
from pathlib import Path
from urllib.parse import urlsplit, parse_qs

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT / "scripts"))
import presence  # noqa: E402

PORT = int(os.environ.get("IMPORTER_PORT", "8792"))
STARTED = time.time()


def source_changed_at():
    """Newest change in the server code (this file and scripts/): when it is later than STARTED the running server is out of date."""
    newest = 0.0
    for path in [Path(__file__), *(ROOT / "scripts").glob("*.py"), *(ROOT / "scripts").glob("*.mjs")]:
        try:
            newest = max(newest, path.stat().st_mtime)
        except OSError:
            pass
    return newest

POSTS = ("/presence", "/transcript-save", "/transcript-skip", "/transcript-fetch", "/transcript-list", "/transcript-run", "/transcript-run-stop", "/live-start", "/live-stop", "/live-clock",
         "/article-save", "/article-queue-add", "/article-discover", "/article-fetch", "/article-skip", "/article-run", "/article-run-stop",
         "/instagram-save", "/instagram-transcribe", "/instagram-account-run", "/instagram-account-stop", "/instagram-account-status", "/whatsapp-save", "/facebook-save", "/facebook-account-run", "/facebook-account-stop", "/facebook-account-status", "/social-list", "/spotify-artist-run", "/spotify-artist-stop", "/spotify-list", "/spotify-artist-status", "/spotify-artist", "/spotify-saved", "/spotify-lyrics", "/spotify-lyric-save", "/spotify-lyric-get",
         "/academia-run", "/academia-stop")
BIG_POSTS = ("/transcript-save", "/transcript-run", "/article-run", "/article-save", "/article-queue-add", "/instagram-save", "/whatsapp-save", "/facebook-save", "/facebook-account-run", "/instagram-account-run", "/social-list", "/spotify-lyric-save", "/academia-run")


def verse_filter_NoVerses():
    import verse_filter
    return verse_filter.NoVerses


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(HERE), **kwargs)

    def json_response(self, data, status=200):
        payload = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    translation_response = json_response

    def local_host(self):
        return urlsplit("http://" + self.headers.get("Host", "")).hostname in ("127.0.0.1", "localhost")

    def do_POST(self):
        path = urlsplit(self.path).path
        if path not in POSTS:
            self.send_error(404)
            return
        host = self.headers.get("Host", "")
        if not self.local_host():
            self.json_response({"error": "Servidor local não autorizado."}, 403)
            return
        origin = self.headers.get("Origin")
        if origin:
            parsed = urlsplit(origin)
            if parsed.scheme != "http" or parsed.netloc != host:
                self.json_response({"error": "Origem não autorizada."}, 403)
                return
        if self.headers.get_content_type() != "application/json":
            self.json_response({"error": "O pedido deve conter JSON."}, 415)
            return
        length = self.headers.get("Content-Length", "")
        max_body = (20 if path == "/whatsapp-save" else 5) * 1024 * 1024 if path in BIG_POSTS else 32768
        if not length.isdigit() or not 1 <= int(length) <= max_body:
            self.json_response({"error": "Tamanho do pedido inválido."}, 400)
            return
        try:
            request = json.loads(self.rfile.read(int(length)).decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            self.json_response({"error": "JSON inválido."}, 400)
            return
        if not isinstance(request, dict):
            self.json_response({"error": "Pedido inválido."}, 400)
            return
        if path == "/presence":
            presence.seen(request.get("page"), request.get("kind"), request.get("closing") is True)
            self.json_response({"ok": True})
        elif path.startswith("/live-"):
            self.live(path, request)
        elif path.startswith("/article-"):
            self.article(path, request)
        elif path.startswith("/academia-"):
            self.academia(path, request)
        elif path.startswith("/instagram-"):
            self.instagram(path, request)
        elif path == "/social-list":
            self.social_list(request)
        elif path.startswith("/facebook-"):
            self.facebook(request)
        elif path.startswith("/spotify-"):
            self.spotify(path, request)
        elif path == "/whatsapp-save":
            self.whatsapp(request)
        else:
            self.transcript(path, request)

    def academia(self, path, request):
        import academia_importer
        try:
            if path == "/academia-run":
                result = academia_importer.RUNNER.start(request.get("ids"), request.get("mode"),
                                                        str(request.get("folder") or ""))
            else:
                result = academia_importer.RUNNER.stop()
        except ValueError as error:
            self.json_response({"error": str(error)}, 400)
            return
        except OSError as error:
            self.log_error("Academia import failed: %s", error)
            self.json_response({"error": str(error)}, 500)
            return
        self.json_response(result)

    def spotify(self, path, request):
        """The catalogue of a Spotify artist (public page, no account) is saved as metadata only. Lyrics are shown one
        song at a time from Musixmatch and never saved: its licence forbids storing, caching or indexing them (README)."""
        import musixmatch
        import spotify_artist
        runner = spotify_artist.RUNNER
        try:
            if path == "/spotify-artist-run":
                urls = request.get("urls") if isinstance(request.get("urls"), list) else [request.get("url")]
                result = runner.start([str(u or "") for u in urls], float(request.get("pause") or 1), int(request.get("parallel") or 3))
            elif path == "/spotify-artist-stop":
                result = runner.stop()
            elif path == "/spotify-artist-status":
                result = runner.status()
            elif path == "/spotify-list":
                added = spotify_artist.add_to_list([str(t) for t in request.get("add") or [] if isinstance(t, str)])
                result = {"entries": spotify_artist.listing(), "added": len(added)}
            elif path == "/spotify-saved":
                result = {"artists": spotify_artist.saved_artists()}
            elif path == "/spotify-artist":
                data = spotify_artist.load(str(request.get("id") or "")) if spotify_artist.artist_id(
                    "https://open.spotify.com/artist/" + str(request.get("id") or "")) else None
                if not data:
                    self.json_response({"error": "Artista ainda não lido."}, 404)
                    return
                result = dict(data, lyrics=spotify_artist.saved_lyrics(data["id"]))
            elif path == "/spotify-lyric-save":
                result = spotify_artist.save_lyric(str(request.get("id") or ""), str(request.get("track") or ""), request.get("text"))
            elif path == "/spotify-lyric-get":
                result = {"text": spotify_artist.get_lyric(str(request.get("id") or ""), str(request.get("track") or ""))}
            else:
                artist, title = str(request.get("artist") or ""), str(request.get("title") or "")
                found = [t for t in musixmatch.search_tracks(artist, title, 1)["tracks"] if not t["restricted"]]
                if not found:
                    raise musixmatch.MusixmatchError("A Musixmatch não tem letra disponível para esta música.", 404)
                result = musixmatch.get_lyrics(found[0]["id"])
                result["match"] = found[0]["title"] + " — " + found[0]["artist"]
        except musixmatch.MusixmatchError as error:
            self.log_error("Spotify page request failed: %s", error)
            self.json_response({"error": str(error)}, error.status)
            return
        except (ValueError, TypeError) as error:
            self.json_response({"error": str(error)}, 400)
            return
        except RuntimeError as error:
            self.json_response({"error": str(error)}, 409)
            return
        self.json_response(result)

    def live(self, path, request):
        import live_transcribe
        import manual_transcripts
        session = live_transcribe.SESSION
        try:
            if path == "/live-clock":
                session.clock(float(request.get("t") or 0), bool(request.get("playing")))
                result = {"ok": True}
            elif path == "/live-start":
                video_id = manual_transcripts.video_id_of(str(request.get("videoId") or ""))
                if not video_id:
                    raise ValueError("Vídeo inválido.")
                session.start(video_id, str(request.get("language") or ""))
                result = {"ok": True}
            else:
                session.stop()
                status = session.status()
                result = {"saved": None, "count": status["count"]}
                if request.get("save") and status["lines"]:
                    result["saved"] = manual_transcripts.save(
                        status["videoId"], live_transcribe.as_text(status["lines"]),
                        str(request.get("title") or ""), str(request.get("channel") or ""))
        except (ValueError, TypeError) as error:
            self.json_response({"error": str(error)}, 400)
            return
        except (OSError, RuntimeError, subprocess.SubprocessError) as error:
            self.log_error("Live transcription failed: %s", error)
            self.json_response({"error": str(error)}, 500)
            return
        self.json_response(result)

    def instagram(self, path, request):
        if path.startswith("/instagram-account-"):
            import instagram_account
            runner = instagram_account.RUNNER
            try:
                if path.endswith("-run"):
                    accounts = request.get("accounts") if isinstance(request.get("accounts"), list) else []
                    result = runner.start(accounts, request.get("limit") or 0, request.get("pause"), request.get("parallel") or 1,
                                          request.get("ocr") is not False)
                else:
                    result = runner.stop() if path.endswith("-stop") else runner.status()
            except (ValueError, TypeError) as error:
                self.json_response({"error": str(error)}, 400)
                return
            self.json_response(result)
            return
        import instagram_capture
        try:
            result = (instagram_capture.save if path == "/instagram-save" else instagram_capture.transcribe)(request)
        except verse_filter_NoVerses() as error:
            self.json_response({"error": str(error), "noVerses": True}, 422)
            return
        except ValueError as error:
            self.json_response({"error": str(error)}, 400)
            return
        except (OSError, RuntimeError, subprocess.SubprocessError) as error:
            self.log_error("Instagram capture failed: %s", error)
            self.json_response({"error": str(error)}, 500)
            return
        self.json_response(result)

    def social_list(self, request):
        """The list of Instagram accounts / Facebook pages (data/instagram/accounts.txt, data/facebook/pages.txt),
        with what is saved of each; `add` (a list of names or addresses) appends the new ones first."""
        import social_lists
        platform = str(request.get("platform") or "")
        if platform not in social_lists.FILES:
            self.json_response({"error": "Plataforma inválida."}, 400)
            return
        added = social_lists.add(platform, [str(x) for x in request.get("add")[:500]]) if isinstance(request.get("add"), list) else []
        self.json_response({"entries": social_lists.listing(platform), "added": len(added)})

    def facebook(self, request):
        if self.path.split("?")[0].startswith("/facebook-account-"):
            import facebook_account
            path, runner = self.path.split("?")[0], facebook_account.RUNNER
            try:
                if path.endswith("-run"):
                    pages = request.get("accounts") if isinstance(request.get("accounts"), list) else []
                    result = runner.start(pages, request.get("limit") or 0, request.get("pause"), request.get("parallel") or 1,
                                          request.get("ocr") is not False)
                else:
                    result = runner.stop() if path.endswith("-stop") else runner.status()
            except (ValueError, TypeError) as error:
                self.json_response({"error": str(error)}, 400)
                return
            self.json_response(result)
            return
        import facebook_capture
        try:
            result = facebook_capture.save(request)
        except verse_filter_NoVerses() as error:
            self.json_response({"error": str(error), "noVerses": True}, 422)
            return
        except ValueError as error:
            self.json_response({"error": str(error)}, 400)
            return
        except (OSError, RuntimeError, subprocess.SubprocessError) as error:
            self.log_error("Facebook capture failed: %s", error)
            self.json_response({"error": str(error)}, 500)
            return
        self.json_response(result)

    def whatsapp(self, request):
        import whatsapp_capture
        try:
            result = whatsapp_capture.save(request)
        except ValueError as error:
            self.json_response({"error": str(error)}, 400)
            return
        except (OSError, RuntimeError, subprocess.SubprocessError) as error:
            self.log_error("WhatsApp capture failed: %s", error)
            self.json_response({"error": str(error)}, 500)
            return
        self.json_response(result)

    def article(self, path, request):
        import article_capture
        import article_queue
        try:
            if path == "/article-save":  # from the bookmark: also settles the queued item
                result = article_capture.save(request)
                article_queue.add([{"url": request.get("url"), "title": result["title"]}])
                article_queue.mark(request.get("url"), "saved", title=result["title"], book=result["id"])
            elif path == "/article-queue-add":
                result = article_queue.add(request.get("links") if isinstance(request.get("links"), list) else [])
            elif path == "/article-discover":
                result = article_queue.discover(str(request.get("source") or ""), str(request.get("base") or ""),
                                                request.get("cursor") or 0)
            elif path == "/article-run":
                import article_runner
                ids = request.get("ids") if isinstance(request.get("ids"), list) else []
                result = article_runner.RUNNER.start(ids, request.get("slots") or 1, request.get("pause") or 0,
                                                     str(request.get("lang") or "three"))
            elif path == "/article-run-stop":
                import article_runner
                result = article_runner.RUNNER.stop()
            elif path == "/article-skip":
                article_queue.mark(str(request.get("url") or ""), "skipped")
                result = {"ok": True}
            else:
                result = article_queue.fetch(str(request.get("url") or ""))
        except article_queue.Blocked as error:
            self.json_response({"error": str(error), "blocked": True}, 409)
            return
        except article_queue.verse_filter.NoVerses as error:
            self.json_response({"error": str(error), "noVerses": True}, 422)
            return
        except ValueError as error:
            self.json_response({"error": str(error)}, 400)
            return
        except (OSError, RuntimeError, subprocess.SubprocessError) as error:
            self.log_error("Article capture failed: %s", error)
            self.json_response({"error": str(error)}, 500)
            return
        self.json_response(result)

    def transcript(self, path, request):
        import manual_transcripts
        try:
            if path == "/transcript-skip":
                manual_transcripts.skip(str(request.get("videoId") or ""))
                result = {"ok": True}
            elif path == "/transcript-run":
                import transcript_runner
                ids = request.get("ids") if isinstance(request.get("ids"), list) else []
                result = transcript_runner.RUNNER.start(ids, request.get("slots") or 1, request.get("pause") or 0,
                                                        str(request.get("lang") or "three"))
            elif path == "/transcript-run-stop":
                import transcript_runner
                result = transcript_runner.RUNNER.stop()
            elif path == "/transcript-list":
                result = manual_transcripts.list_channel(str(request.get("id") or ""))
            elif path == "/transcript-fetch":
                result = manual_transcripts.fetch(str(request.get("videoId") or ""), str(request.get("title") or ""),
                                                  str(request.get("channel") or ""))
            else:
                result = manual_transcripts.save(str(request.get("link") or ""), str(request.get("text") or ""),
                                                 str(request.get("title") or ""), str(request.get("channel") or ""))
        except ValueError as error:
            self.json_response({"error": str(error)}, 400)
            return
        except manual_transcripts.RateLimited as error:
            self.json_response({"error": str(error)}, 429)
            return
        except (OSError, RuntimeError, subprocess.SubprocessError) as error:
            self.log_error("Manual transcript failed: %s", error)
            self.json_response({"error": str(error)}, 500)
            return
        self.json_response(result)

    def do_GET(self):
        request = urlsplit(self.path)
        if request.path == "/app-health":
            self.json_response({"service": "biblia-importer", "version": 1, "startedAt": STARTED, "sourceChangedAt": source_changed_at()})
        elif request.path == "/academia-list":
            if not self.local_host():
                self.json_response({"error": "Servidor local não autorizado."}, 403)
                return
            import academia_importer
            try:
                result = academia_importer.RUNNER.listing()
                result["defaultFolder"] = str(Path.home() / "Transferências")
                self.json_response(result)
            except (OSError, ValueError) as error:
                self.log_error("Academia listing failed: %s", error)
                self.json_response({"error": str(error)}, 500)
        elif request.path == "/live-status":
            import live_transcribe
            since = parse_qs(request.query).get("since", ["0"])[0]
            self.json_response(live_transcribe.SESSION.status(int(since) if since.isdigit() else 0))
        elif request.path == "/transcript-run-status":
            import transcript_runner
            self.json_response(transcript_runner.RUNNER.status())
        elif request.path == "/article-run-status":
            import article_runner
            self.json_response(article_runner.RUNNER.status())
        elif request.path == "/article-progress":
            import article_queue
            lang = parse_qs(request.query).get("lang", ["three"])[0]
            self.json_response({"sites": article_queue.site_progress(lang)})
        elif request.path in ("/article-queue", "/article-text"):
            self.article_queue(request)
        elif request.path == "/transcript-progress":
            import manual_transcripts
            lang = parse_qs(request.query).get("lang", ["three"])[0]
            self.json_response({"channels": manual_transcripts.progress(lang if lang in ("three", "all") else "three")})
        elif request.path in ("/transcript-sources", "/transcript-queue", "/transcript-text"):
            self.transcript_queue(request)
        else:
            super().do_GET()

    def article_queue(self, request):
        import article_queue
        query = parse_qs(request.query)
        first = lambda name: query.get(name, [""])[0]  # noqa: E731
        if request.path == "/article-text":
            try:
                self.json_response(article_queue.text_of(first("url")))
            except article_queue.Blocked as error:
                self.json_response({"error": str(error), "blocked": True}, 409)
            except ValueError as error:
                self.json_response({"error": str(error)}, 400)
            return
        self.json_response(article_queue.listing(first("site"), first("show"), first("q"), lang=first("lang")))

    def transcript_queue(self, request):
        import manual_transcripts
        if not self.local_host():
            self.json_response({"error": "Servidor local não autorizado."}, 403)
            return
        try:
            if request.path == "/transcript-sources":
                result = {"sources": manual_transcripts.sources()}
            elif request.path == "/transcript-text":
                result = manual_transcripts.transcript(parse_qs(request.query).get("v", [""])[0]) or {"cues": [], "item": None}
            else:
                query = parse_qs(request.query)
                first = lambda name: query.get(name, [""])[0][:300]  # noqa: E731
                result = manual_transcripts.queue(first("source"), min_seconds=int(first("min") or 0) if first("min").isdigit() else 0,
                                                  contains=first("q"), exclude=first("exclude"), order=first("order"),
                                                  show=first("show"), lang=first("lang") or "three")
        except ValueError as error:
            self.json_response({"error": str(error)}, 400)
            return
        except RuntimeError as error:
            self.json_response({"error": str(error)}, 503)
            return
        except Exception as error:  # the playlist needs the API: token, network…
            self.log_error("Transcript queue failed: %s", error)
            self.json_response({"error": "Não foi possível ler a playlist: " + str(error)[:200]}, 503)
            return
        self.json_response(result)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


class ThreadingTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    daemon_threads = True
    allow_reuse_address = os.name != "nt"
    request_queue_size = 128


if __name__ == "__main__":
    sys.path.insert(0, str(HERE.parent / "scripts"))
    import chrome_guard
    chrome_guard.sweep()  # browsers left behind by an earlier run
    presence.watch()  # stops what no open page is watching

    def leave(*_):
        presence.stop_jobs()
        presence.stop_children()
        sys.exit(0)

    for number in (signal.SIGTERM, signal.SIGINT):
        signal.signal(number, leave)
    with ThreadingTCPServer(("127.0.0.1", PORT), Handler) as httpd:
        httpd.serve_forever()
