import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import spotify_artist

A, T = "7HMkkJU8KMSMpEZ1RA8gvK", "6ySBsRjqNXGlqB72XlLhIK"


class SpotifyArtistTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        root = Path(self.tmp.name)
        for name, value in (("DATA", root), ("LYRICS", root / "lyrics")):
            patcher = patch.object(spotify_artist, name, value)
            patcher.start()
            self.addCleanup(patcher.stop)
        (root / (A + ".json")).write_text(json.dumps({"id": A, "name": "X", "tracks": [{"id": T, "title": "t"}]}))

    def test_artist_id(self):
        self.assertEqual(spotify_artist.artist_id("https://open.spotify.com/intl-pt/artist/" + A), A)
        self.assertIsNone(spotify_artist.artist_id("https://evil.example/artist/" + A))

    def test_save_read_and_remove_lyric(self):
        self.assertEqual(spotify_artist.save_lyric(A, T, "linha 1\r\nlinha 2 "), {"saved": True})
        self.assertEqual(spotify_artist.get_lyric(A, T), "linha 1\nlinha 2\n")
        self.assertEqual(spotify_artist.saved_lyrics(A), [T])
        self.assertEqual(spotify_artist.saved_artists()[0]["lyrics"], 1)
        self.assertEqual(spotify_artist.save_lyric(A, T, "  "), {"saved": False})
        self.assertEqual(spotify_artist.saved_lyrics(A), [])

    def test_rejects_unknown_track_and_bad_ids(self):
        with self.assertRaises(ValueError):
            spotify_artist.save_lyric(A, "0" * 22, "x")
        with self.assertRaises(ValueError):
            spotify_artist.save_lyric("../../etc", T, "x")
        with self.assertRaises(ValueError):
            spotify_artist.save_lyric(A, T, "x" * 70_000)


if __name__ == "__main__":
    unittest.main()
