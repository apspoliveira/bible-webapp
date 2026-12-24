import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import lrclib


def item(i, artist, title, text, album=""):
    return {"id": i, "artistName": artist, "trackName": title, "plainLyrics": text, "albumName": album}


class LrclibTest(unittest.TestCase):
    def test_credit(self):
        names = {lrclib.plain("Leonardo Gonçalves")}
        self.assertTrue(lrclib.is_by("Paulo Cesar Baruk;leonardo goncalves", names))
        self.assertFalse(lrclib.is_by("Leonardo", names))

    def test_collect_follows_albums_and_keeps_longest(self):
        def ask(query):
            if query == "Coro":
                return [item(1, "Coro", "Paz", "curta", "Disco"), item(2, "Outro", "X", "y")]
            if query == "Coro Disco":
                return [item(3, "Coro", "PAZ", "uma letra mais longa"), item(4, "Coro", "Luz", None)]
            return []
        songs = lrclib.collect(["Coro"], ask, pause=0)
        self.assertEqual(list(songs), ["paz"])
        self.assertEqual(songs["paz"]["id"], "3")

    def test_save_keeps_old_songs(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            song = lambda i, title: {"id": i, "title": title, "album": "", "year": "", "text": "a"}
            lrclib.save("Coro", {"paz": song("1", "Paz")}, folder)
            self.assertEqual(lrclib.save("Coro", {"luz": song("2", "Luz")}, folder), 2)
            index = json.loads((folder / "index.json").read_text(encoding="utf-8"))
            self.assertEqual([s["title"] for s in index["artists"][0]["songs"]], ["Luz", "Paz"])


if __name__ == "__main__":
    unittest.main()
