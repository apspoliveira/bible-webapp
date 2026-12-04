import http.client
import io
import json
import threading
import unittest
from unittest.mock import patch
from urllib.error import URLError

import musixmatch
import serve


def response(body, status=200):
    return io.BytesIO(json.dumps({"message": {
        "header": {"status_code": status}, "body": body,
    }}).encode("utf-8"))


TRACK = {
    "commontrack_id": 42, "track_name": "Example song", "artist_name": "Example artist",
    "track_share_url": "https://www.musixmatch.com/lyrics/example/song",
    "restricted": 0,
}
LYRIC = {
    "lyrics_body": "Example text created for this test.",
    "lyrics_copyright": "Example copyright",
    "pixel_tracking_url": "https://tracking.musixmatch.com/t1.0/example",
}


class MusixmatchTests(unittest.TestCase):
    def setUp(self):
        self.environment = patch.dict("os.environ", {
            "MUSIXMATCH_API_KEY": "test-key", "MUSIXMATCH_LICENSE_CONFIRMED": "1",
        })
        self.environment.start()
        self.addCleanup(self.environment.stop)

    def test_search_and_licensed_display(self):
        with patch("musixmatch.urlopen", side_effect=[
                response({"track_list": [{"track": TRACK}]}),
                response({"track": TRACK}), response({"lyrics": LYRIC})]) as fetch:
            found = musixmatch.search_tracks("Example artist", "", 1)
            self.assertEqual(found["tracks"][0]["id"], 42)
            lyrics = musixmatch.get_lyrics(42)
            self.assertEqual(lyrics["text"], LYRIC["lyrics_body"])
            self.assertEqual(lyrics["copyright"], LYRIC["lyrics_copyright"])
            self.assertEqual(lyrics["backlink"], TRACK["track_share_url"])
            self.assertEqual(lyrics["trackingUrl"], LYRIC["pixel_tracking_url"])
            self.assertEqual(fetch.call_count, 3)

    def test_requires_license_and_valid_search(self):
        with patch.dict("os.environ", {"MUSIXMATCH_LICENSE_CONFIRMED": "0"}):
            with self.assertRaises(musixmatch.MusixmatchError) as error:
                musixmatch.search_tracks("Artist", "", 1)
            self.assertEqual(error.exception.status, 503)
        for args in [("", "", 1), ("Artist", "", True), ("Artist", "", 1001)]:
            with self.assertRaises(musixmatch.MusixmatchError) as error:
                musixmatch.search_tracks(*args)
            self.assertEqual(error.exception.status, 400)

    def test_last_search_page_does_not_offer_an_invalid_next_page(self):
        with patch("musixmatch.urlopen", return_value=response({"track_list": [{"track": TRACK}] * 20})):
            self.assertFalse(musixmatch.search_tracks("Artist", "", 1000)["hasMore"])

    def test_restricted_or_unverifiable_lyrics_are_never_returned(self):
        for changes in [
            {"lyrics_body": ""},
            {"restricted": 1},
            {"region_restriction": {"allowed": ["XW"], "blocked": ["PT"]}},
            {"pixel_tracking_url": "https://evil.example/track"},
            {"lyrics_copyright": ""},
        ]:
            with self.subTest(changes=changes), patch("musixmatch.urlopen", side_effect=[
                    response({"track": TRACK}), response({"lyrics": {**LYRIC, **changes}})]):
                with self.assertRaises(musixmatch.MusixmatchError):
                    musixmatch.get_lyrics(42)
        with patch("musixmatch.urlopen", return_value=response({"track": {**TRACK, "restricted": 1}})):
            with self.assertRaises(musixmatch.MusixmatchError):
                musixmatch.get_lyrics(42)
        with patch("musixmatch.urlopen", return_value=response({"track": {
                **TRACK, "region_restriction": {"allowed": ["PT"], "blocked": ["XW"]}}})):
            with self.assertRaises(musixmatch.MusixmatchError):
                musixmatch.get_lyrics(42)
        with patch("musixmatch.urlopen", return_value=response({"track": {**TRACK, "commontrack_id": 43}})):
            with self.assertRaises(musixmatch.MusixmatchError):
                musixmatch.get_lyrics(42)

    def test_explicit_worldwide_permission_is_accepted(self):
        track = {**TRACK, "region_restriction": {"allowed": ["XW"], "blocked": []}}
        lyric = {**LYRIC, "region_restriction": {"allowed": ["XW"], "blocked": []}}
        with patch("musixmatch.urlopen", side_effect=[response({"track": track}), response({"lyrics": lyric})]):
            self.assertEqual(musixmatch.get_lyrics(42)["text"], LYRIC["lyrics_body"])

    def test_upstream_errors_are_explicit_and_never_expose_the_key(self):
        with patch("musixmatch.urlopen", return_value=response([], 401)):
            with self.assertRaises(musixmatch.MusixmatchError) as error:
                musixmatch.search_tracks("Artist", "", 1)
            self.assertEqual(error.exception.status, 403)
        with patch("musixmatch.urlopen", side_effect=URLError("test-key")):
            with self.assertRaises(musixmatch.MusixmatchError) as error:
                musixmatch.search_tracks("Artist", "", 1)
            self.assertNotIn("test-key", str(error.exception))


class MusixmatchServerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = serve.ThreadingTCPServer(("127.0.0.1", 0), serve.Handler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()

    def post(self, path, body, headers=None):
        connection = http.client.HTTPConnection("127.0.0.1", self.server.server_address[1])
        connection.request("POST", path, body=body, headers=headers or {"Content-Type": "application/json"})
        response = connection.getresponse()
        result = response.status, dict(response.getheaders()), json.loads(response.read())
        connection.close()
        return result

    def test_local_json_requests_only_and_no_cache(self):
        with patch.object(musixmatch, "search_tracks", return_value={"tracks": [], "page": 1, "hasMore": False}) as search:
            status, headers, body = self.post("/musixmatch/search", '{"artist":"Example"}')
            self.assertEqual(status, 200)
            self.assertEqual(headers["Cache-Control"], "no-store")
            search.assert_called_once_with("Example", "", 1)
            self.assertEqual(body["tracks"], [])
        status, _, _ = self.post("/musixmatch/search", '{"artist":"Example"}', {
            "Content-Type": "application/json", "Origin": "https://evil.example",
        })
        self.assertEqual(status, 403)
        self.assertEqual(self.post("/musixmatch/search", "not-json")[0], 400)
        self.assertEqual(self.post("/musixmatch/lyrics", "[]")[0], 400)


if __name__ == "__main__":
    unittest.main()
