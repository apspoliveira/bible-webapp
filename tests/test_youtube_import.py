import json
import contextlib
import io
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

import import_youtube_channel as youtube


def event(start, text):
    return {"tStartMs": int(start * 1000), "segs": [{"utf8": text}]}


class YoutubeImportTests(unittest.TestCase):
    def test_groups_caption_events_into_paragraphs(self):
        captions = {"events": [event(0, "Hello and welcome."), event(5, "[Music]"), event(12, "Read John 3:16"),
                               event(31, "with me."), event(40, "Next part"), event(105, "Last words.")]}
        self.assertEqual(youtube.paragraphs_from_json3(captions), [
            {"start": 0, "text": "Hello and welcome. Read John 3:16 with me."},
            {"start": 40, "text": "Next part"},
            {"start": 105, "text": "Last words."},
        ])

    def test_uses_the_original_audio_language_of_dubbed_videos(self):
        info = {
            "formats": [{"language": "en", "language_preference": -1, "acodec": "opus"},
                        {"language": "pt-BR", "language_preference": 10, "acodec": "opus"}],
            "subtitles": {},
            "automatic_captions": {
                "en-orig": [{"ext": "json3", "url": "en"}], "pt-orig": [{"ext": "json3", "url": "pt-orig"}],
                "pt": [{"ext": "json3", "url": "pt"}], "en": [{"ext": "json3", "url": "en"}],
            },
        }
        self.assertEqual(youtube.caption_track(info, "auto"), ("por", "pt"))
        info["subtitles"] = {"pt-BR": [{"ext": "vtt", "url": "x"}, {"ext": "json3", "url": "manual"}]}
        self.assertEqual(youtube.caption_track(info, "auto"), ("por", "manual"))
        self.assertIsNone(youtube.caption_track({"language": "fr", "automatic_captions": {}}, "auto"))

    def test_reads_channel_list_lines(self):
        with tempfile.TemporaryDirectory() as temporary:
            path = Path(temporary) / "channels.txt"
            path.write_text("# comment https://www.youtube.com/@ignored\n"
                            "11:11 Ministries - https://www.youtube.com/@e11evenMinistries\n"
                            "https://www.youtube.com/channel/UCbre7rFiD2GvQ6jGSG_RBTQ\n"
                            "Twice - https://www.youtube.com/@e11evenMinistries\n", encoding="utf-8")
            self.assertEqual(youtube.read_channel_list(path), [
                "https://www.youtube.com/@e11evenMinistries",
                "https://www.youtube.com/channel/UCbre7rFiD2GvQ6jGSG_RBTQ",
            ])

    def test_rate_limit_waits_then_rotates_and_retries_the_limited_channel(self):
        first = "https://www.youtube.com/@first"
        second = "https://www.youtube.com/@second"
        visited = []

        def import_channel(url, language, limit, retry_skipped):
            visited.append(url)
            if len(visited) == 1:
                raise youtube.RateLimited("429")
            worker.remaining = 0
            return 0

        with mock.patch.object(sys, "argv", ["import_youtube_channel.py", first, second, "--wait-on-limit", "5"]), \
             mock.patch.object(youtube, "single_instance"), \
             mock.patch.object(youtube.time, "sleep") as sleep, \
             mock.patch.object(youtube, "import_channel", side_effect=import_channel) as worker, \
             contextlib.redirect_stdout(io.StringIO()):
            youtube.main()
        self.assertEqual(visited, [first, second, first, second])
        sleep.assert_called_once_with(300)

    def test_single_channel_retries_after_rate_limit(self):
        channel = "https://www.youtube.com/@first"
        with mock.patch.object(sys, "argv", ["import_youtube_channel.py", channel, "--wait-on-limit", "5"]), \
             mock.patch.object(youtube, "single_instance"), \
             mock.patch.object(youtube.time, "sleep") as sleep, \
             mock.patch.object(youtube, "import_channel", side_effect=[youtube.RateLimited("429"), 0]) as worker, \
             contextlib.redirect_stdout(io.StringIO()):
            youtube.main()
        self.assertEqual(worker.call_count, 2)
        sleep.assert_called_once_with(300)

    def test_item_ids_are_unique_and_lower_case(self):
        self.assertEqual(youtube.video_item_id("canal", "hG0Z_TXQ-7c", set()), "youtube-canal-hg0z-txq-7c")
        self.assertEqual(youtube.video_item_id("canal", "hG0Z_TXQ-7c", {"youtube-canal-hg0z-txq-7c"}),
                         "youtube-canal-hg0z-txq-7c-2")

    def test_transcript_book_links_lines_to_seconds(self):
        script = ("const { buildTranscriptBook } = require('./build_study_book.js');"
                  "console.log(JSON.stringify(buildTranscriptBook('youtube-x-a', 'T', JSON.parse(process.argv[1]))));")
        source = {"language": "por", "videoId": "abcdefghijk", "sectionSeconds": 300,
                  "paragraphs": [{"start": 0, "text": "Leia João 3:16."}, {"start": 320, "text": "Fim."}]}
        result = subprocess.run(["node", "-e", script, json.dumps(source)], cwd=youtube.HERE,
                                capture_output=True, text=True, check=True, encoding="utf-8")
        book = json.loads(result.stdout)
        self.assertEqual(book["youtube"], {"videoId": "abcdefghijk", "starts": [0, 320]})
        self.assertEqual(book["sections"], [{"title": "0:00", "start": 0}, {"title": "5:00", "start": 1}])
        self.assertEqual(book["references"], {"42.3.16": [0]})


if __name__ == "__main__":
    unittest.main()
