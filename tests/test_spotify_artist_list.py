import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import spotify_artist

A, B = "7HMkkJU8KMSMpEZ1RA8gvK", "4uLU6hMCjMI75M1A2tKUQC"


class ListTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        root = Path(self.tmp.name)
        for name, value in (("DATA", root), ("LIST", root / "artists.txt"), ("LYRICS", root / "lyrics")):
            patcher = patch.object(spotify_artist, name, value)
            patcher.start()
            self.addCleanup(patcher.stop)

    def test_add_dedupes_and_ignores_other_addresses(self):
        added = spotify_artist.add_to_list(["Arautos - https://open.spotify.com/intl-pt/artist/" + A,
                                            "https://open.spotify.com/artist/" + A, "https://evil.example/artist/" + B, "x", "# c"])
        self.assertEqual([e["id"] for e in added], [A])
        self.assertEqual(spotify_artist.read_list()[0]["name"], "Arautos")
        self.assertEqual(spotify_artist.listing()[0]["saved"], 0)

    def test_start_validates_and_runs_several(self):
        runner = spotify_artist.Runner()
        with self.assertRaises(ValueError):
            runner.start(["nada"])
        with patch.object(spotify_artist.Runner, "_all"), patch("threading.Thread"):
            status = runner.start(["https://open.spotify.com/artist/" + A, "https://open.spotify.com/artist/" + B], 1, 99)
        self.assertEqual(set(status["artists"]), {A, B})
        with self.assertRaises(RuntimeError):
            runner.start(["https://open.spotify.com/artist/" + A])


if __name__ == "__main__":
    unittest.main()
