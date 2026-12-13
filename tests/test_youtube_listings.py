import json
from pathlib import Path
import tempfile
import unittest
from unittest import mock

import list_youtube_channels as listings


class YoutubeListingsTests(unittest.TestCase):
    def test_existing_listing_is_preserved_and_missing_listing_is_written(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            channels = root / "channels.txt"
            channels.write_text(
                "Existing - https://www.youtube.com/@existing\n"
                "New - https://www.youtube.com/@new\n",
                encoding="utf-8",
            )
            path = root / "https-www-youtube-com-existing.json"
            original = '{"channel":"Existing","videos":[]}'
            path.write_text(original, encoding="utf-8")
            with mock.patch.object(listings, "CHANNELS_FILE", channels), \
                 mock.patch.object(listings, "LISTINGS_DIR", root), \
                 mock.patch.object(listings, "list_videos", return_value=(
                     "New", [{"videoId": "abcdefghijk", "title": "Title", "duration": 12}]
                 )) as fetch, mock.patch.object(listings.time, "sleep"):
                self.assertEqual(listings.main(), 0)
            self.assertEqual(path.read_text(encoding="utf-8"), original)
            self.assertEqual([call.args[0] for call in fetch.call_args_list],
                             ["https://www.youtube.com/@new/videos", "https://www.youtube.com/@new/streams"])
            new = json.loads((root / "https-www-youtube-com-new.json").read_text(encoding="utf-8"))
            self.assertEqual([video["videoId"] for video in new["videos"]], ["abcdefghijk"])

    def test_channel_with_only_live_streams(self):
        stream = {"videoId": "abcdefghijk", "title": "Culto", "duration": 12}
        with mock.patch.object(listings, "list_videos", side_effect=[
                RuntimeError("This channel does not have a videos tab"), ("Igreja", [stream])]):
            self.assertEqual(listings.list_channel("https://www.youtube.com/@x"), ("Igreja", [stream]))

    def test_rate_limit_stops_without_writing_listing(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            channels = root / "channels.txt"
            channels.write_text("New - https://www.youtube.com/@new\n", encoding="utf-8")
            with mock.patch.object(listings, "CHANNELS_FILE", channels), \
                 mock.patch.object(listings, "LISTINGS_DIR", root), \
                 mock.patch.object(listings, "list_videos", side_effect=RuntimeError("HTTP 429")), \
                 mock.patch.object(listings.time, "sleep"):
                self.assertEqual(listings.main(), 1)
            self.assertFalse((root / "https-www-youtube-com-new.json").exists())


if __name__ == "__main__":
    unittest.main()
