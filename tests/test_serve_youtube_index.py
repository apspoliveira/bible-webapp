import json
import os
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
                self.assertTrue((root / "youtube-references.cache.json").is_file())

    def test_other_platforms_join_the_index_and_rebuilt_items_are_read_again(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            item = {"id": "media-audioverse-restoration-ministry-12", "title": "An Issue of the Heart",
                    "channel": "AudioVerse · Restoration Ministry", "language": "eng", "platform": "audioverse",
                    "platformName": "AudioVerse", "source": "Restoration Ministry", "url": "https://av/12",
                    "media": "https://av/12.mp3"}
            catalog = root / "youtube.json"
            catalog.write_text(json.dumps({"version": 1, "videos": [item]}), encoding="utf-8")
            path = serve.book_path(item["id"], item, root)
            self.assertEqual(path.parent, root / "media" / "audioverse" / "restoration-ministry")
            path.parent.mkdir(parents=True)

            def write(references):
                path.write_text(json.dumps({"version": 1, "id": item["id"], "lines": ["Proverbs 23:7"],
                                            "media": {"platform": "audioverse", "url": item["url"], "starts": [95]},
                                            "references": references}), encoding="utf-8")
            write({"19.23.7": [0]})
            with mock.patch.object(serve, "YOUTUBE_CATALOG", catalog), \
                 mock.patch.object(serve, "STUDY_BOOK_DIR", root), \
                 mock.patch.dict(serve.YOUTUBE_INDEX, {"stamp": object(), "videos": [], "refs": {}}):
                self.assertEqual(serve.youtube_index()["refs"], {"19.23.7": [(0, 0)]})
                self.assertEqual(serve.media_starts(serve.read_youtube_item(item)), [95])
                public = serve.youtube_public(item)
                self.assertEqual((public["platformName"], public["media"]), ("AudioVerse", "https://av/12.mp3"))
                write({"19.23.8": [0]})
                os.utime(path, ns=(1, 1))
                serve.YOUTUBE_INDEX["stamp"] = object()  # as if the catalogue changed
                self.assertEqual(serve.youtube_index()["refs"], {"19.23.8": [(0, 0)]})

    def test_window_brings_verses_cited_near_the_requested_one(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            item = {"id": "youtube-canal-abcdefghijk", "title": "Sermão", "channel": "Canal",
                    "language": "eng", "videoId": "abcdefghijk"}
            (root / "youtube.json").write_text(json.dumps({"version": 1, "videos": [item]}), encoding="utf-8")
            path = serve.book_path(item["id"], item, root)
            path.parent.mkdir(parents=True)
            path.write_text(json.dumps({
                "version": 1, "id": item["id"],
                "lines": ["Romans 6:23", "intro", "John 3:16 and 1 John 4:8", "after", "Romans 5:8", "much later Acts 2:38"],
                "youtube": {"videoId": "abcdefghijk", "starts": [0, 60, 100, 130, 160, 900]},
                "references": {"44.6.23": [0], "42.3.16": [2], "61.4.8": [2], "44.5.8": [4], "43.2.38": [5]},
            }), encoding="utf-8")
            replies = []
            handler = mock.Mock(json_response=lambda data, status=200: replies.append(data))
            with mock.patch.object(serve, "YOUTUBE_CATALOG", root / "youtube.json"), \
                 mock.patch.object(serve, "STUDY_BOOK_DIR", root), \
                 mock.patch.dict(serve.YOUTUBE_INDEX, {"stamp": object(), "videos": [], "refs": {}}):
                serve.Handler.serve_youtube_verses(handler, mock.Mock(query="refs=42.3.16&window=120"))
            (video,) = replies[0]["videos"]
            (hit,) = video["hits"]
            self.assertEqual(hit["allRefs"], ["42.3.16", "61.4.8"])
            self.assertEqual((hit["before"], hit["after"]), ("intro", "after"))
            self.assertEqual([(n["start"], n["refs"]) for n in hit["near"]], [(0, ["44.6.23"]), (160, ["44.5.8"])])
            self.assertEqual(video["nearCount"], 3)  # 1 John 4:8, Romans 6:23, Romans 5:8 (not Acts 2:38)

    def test_missing_catalogue_gives_an_empty_index(self):
        with tempfile.TemporaryDirectory() as temporary:
            with mock.patch.object(serve, "YOUTUBE_CATALOG", Path(temporary) / "youtube.json"), \
                 mock.patch.dict(serve.YOUTUBE_INDEX, {"stamp": object(), "videos": [], "refs": {}}):
                self.assertEqual(serve.youtube_index()["videos"], [])


if __name__ == "__main__":
    unittest.main()
