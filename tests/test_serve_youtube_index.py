import json
from pathlib import Path
import tempfile
import unittest
from unittest import mock

import serve


class YoutubeIndexTests(unittest.TestCase):
    def test_index_maps_verses_to_videos_and_lines(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            item = {"id": "youtube-canal-abcdefghijk", "title": "Lição 11", "channel": "Canal",
                    "language": "eng", "videoId": "abcdefghijk"}
            (root / "youtube.json").write_text(json.dumps({"version": 1, "videos": [item]}), encoding="utf-8")
            path = serve.book_path(item["id"], item, root)
            path.parent.mkdir(parents=True)
            path.write_text(json.dumps({
                "version": 1, "id": item["id"], "lines": ["Genesis 6:9", "2 Peter 2:5 and Genesis 6:9"],
                "youtube": {"videoId": "abcdefghijk", "starts": [0, 121]},
                "references": {"0.6.9": [0, 1], "60.2.5": [1], "bad": [0]},
            }), encoding="utf-8")
            with mock.patch.object(serve, "YOUTUBE_CATALOG", root / "youtube.json"), \
                 mock.patch.object(serve, "STUDY_BOOK_DIR", root), \
                 mock.patch.dict(serve.YOUTUBE_INDEX, {"stamp": object(), "videos": [], "refs": {}}):
                index = serve.youtube_index()
                self.assertEqual([v["id"] for v in index["videos"]], [item["id"]])
                self.assertEqual(index["refs"]["0.6.9"], [(0, 0), (0, 1)])
                self.assertEqual(index["refs"]["60.2.5"], [(0, 1)])
                self.assertNotIn("bad", index["refs"])
                self.assertIs(serve.youtube_index(), index)  # cached until the catalogue changes

    def test_missing_catalogue_gives_an_empty_index(self):
        with tempfile.TemporaryDirectory() as temporary:
            with mock.patch.object(serve, "YOUTUBE_CATALOG", Path(temporary) / "youtube.json"), \
                 mock.patch.dict(serve.YOUTUBE_INDEX, {"stamp": object(), "videos": [], "refs": {}}):
                self.assertEqual(serve.youtube_index()["videos"], [])


if __name__ == "__main__":
    unittest.main()
