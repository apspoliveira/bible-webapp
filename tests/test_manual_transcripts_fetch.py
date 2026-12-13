import io
import json
import sys
import tempfile
import threading
import time
import types
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import manual_transcripts as manual  # noqa: E402

VIDEO = "abcdefghijk"


def fake_yt_dlp(info, captions=None, error=None):
    class YoutubeDL:
        def __init__(self, options):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def extract_info(self, url, **kwargs):
            if error:
                raise RuntimeError(error)
            return info

        def urlopen(self, url):
            return io.BytesIO(json.dumps(captions).encode("utf-8"))
    return types.SimpleNamespace(YoutubeDL=YoutubeDL)


class FetchTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        patch = mock.patch.object(manual, "NO_CAPTIONS", Path(folder.name) / "none.json")
        patch.start()
        self.addCleanup(patch.stop)

    def fetch(self, **kwargs):
        with mock.patch.dict(sys.modules, {"yt_dlp": fake_yt_dlp(**kwargs)}), \
                mock.patch.object(manual, "store", side_effect=lambda *args: args) as store:
            return manual.fetch(VIDEO), store

    def test_captions_become_timed_lines(self):
        info = {"title": "T", "channel": "C", "automatic_captions": {"en-orig": [{"ext": "json3", "url": "u"}]}}
        events = [{"tStartMs": t * 1000, "segs": [{"utf8": f"line {t}."}]} for t in (1, 3, 10, 20, 30)]
        result, _ = self.fetch(info=info, captions={"events": events})
        self.assertEqual(result, (VIDEO, [(1, "line 1. line 3."), (10, "line 10."), (20, "line 20."), (30, "line 30.")],
                                  "T", "C"))

    def test_video_without_captions(self):
        with self.assertRaisesRegex(ValueError, "não tem legendas"):
            self.fetch(info={"title": "T"})
        self.assertEqual(manual.read_json(manual.NO_CAPTIONS, None), [VIDEO])
        videos = [{"videoId": VIDEO, "duration": 9}, {"videoId": "kjihgfedcba", "duration": 1}]
        with mock.patch.object(manual, "source_videos", return_value=videos), \
                mock.patch.object(manual, "done_ids", return_value=(set(), set())):
            waiting = manual.queue("x")["next"]
        self.assertEqual([(v["videoId"], v.get("noCaptions")) for v in waiting], [("kjihgfedcba", None), (VIDEO, True)])

    def test_youtube_refuses(self):
        with self.assertRaisesRegex(manual.RateLimited, "recusar pedidos"):
            self.fetch(info={}, error="HTTP Error 429: Too Many Requests")

    def test_transcripts_saved_together_share_one_import(self):
        runs, first = [], threading.Event()

        def run(command, **kwargs):
            runs.append(command[-1])
            first.set()
            time.sleep(0.3)
            return types.SimpleNamespace(returncode=0, stdout="", stderr="")
        with mock.patch.object(manual.subprocess, "run", side_effect=run):
            threads = []
            for video in ("-aaaaaaaaaa", "bbbbbbbbbbb", "ccccccccccc"):
                manual.PENDING.append(video)
                threads.append(threading.Thread(target=manual.import_pending, args=(video,)))
                threads[-1].start()
                first.wait(2)
            for thread in threads:
                thread.join(5)
        self.assertEqual(runs, ["--video=-aaaaaaaaaa", "--video=bbbbbbbbbbb,ccccccccccc"])
        self.assertEqual(manual.PENDING, [])

    def test_invalid_video(self):
        with self.assertRaises(ValueError):
            manual.fetch("not a video")


if __name__ == "__main__":
    unittest.main()
