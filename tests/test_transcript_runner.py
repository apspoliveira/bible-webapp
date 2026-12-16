import sys
import threading
import time
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import transcript_runner as tr  # noqa: E402
import verse_filter  # noqa: E402
import manual_transcripts as manual  # noqa: E402


def fake_queue(videos):
    def queue(cid, limit=60, lang="three"):
        return {"next": [v for v in videos[cid] if not v.get("done")][:limit]}
    return queue


class RunnerTest(unittest.TestCase):
    def wait(self, runner, seconds=5):
        end = time.time() + seconds
        while runner.running and time.time() < end:
            time.sleep(0.02)
        self.assertFalse(runner.running, runner.status())

    def test_all_channels_advance_together_and_counts_add_up(self):
        videos = {c: [{"videoId": f"{c}{i}", "title": "t"} for i in range(6)] for c in ("a", "b", "c")}
        seen, lock = [], threading.Lock()
        peak = {"now": 0, "max": 0}

        def fetch(vid, title="", channel=""):
            with lock:
                peak["now"] += 1
                peak["max"] = max(peak["max"], peak["now"])
                seen.append(vid)
            time.sleep(0.05)
            with lock:
                peak["now"] -= 1
            if vid.endswith("1"):
                raise verse_filter.NoVerses("no")
            if vid.endswith("2"):
                raise ValueError("no captions")
        runner = tr.Runner(fetch=fetch, queue=fake_queue(videos))
        runner.start(["a", "b", "c"], slots=9, pause=0)
        self.wait(runner)
        s = runner.status()
        self.assertEqual(len(seen), 18)
        self.assertEqual(len(set(seen)), 18)                      # nothing twice
        self.assertEqual(s["saved"], 12)
        self.assertEqual(s["silent"], 6)
        self.assertGreater(peak["max"], 3)                          # really parallel, beyond a browser's six
        self.assertTrue(all(c["over"] for c in s["channels"].values()))
        self.assertEqual(s["channelsLeft"], 0)

    def test_stop_ends_the_run(self):
        videos = {"a": [{"videoId": f"a{i}", "title": "t"} for i in range(200)]}
        runner = tr.Runner(fetch=lambda *a, **k: time.sleep(0.02), queue=fake_queue(videos))
        runner.start(["a"], slots=2, pause=0)
        time.sleep(0.1)
        runner.stop()
        self.wait(runner)
        self.assertLess(runner.status()["saved"], 200)

    def test_refusal_waits_and_retries_the_same_video(self):
        videos = {"a": [{"videoId": "a0", "title": "t"}]}
        calls = []

        def fetch(vid, title="", channel=""):
            calls.append(vid)
            if len(calls) == 1:
                raise manual.RateLimited("429")
        runner = tr.Runner(fetch=fetch, queue=fake_queue(videos))
        old = tr.MAX_REFUSAL_WAIT
        runner.start(["a"], slots=1, pause=0)
        time.sleep(0.4)
        s = runner.status()
        self.assertEqual(s["refused"], 1)
        self.assertGreater(s["waitSeconds"], 30)                    # backing off, not hammering
        runner.stop()
        self.wait(runner)
        self.assertEqual(calls, ["a0"])

    def test_starting_again_replaces_the_current_run(self):
        videos = {"a": [{"videoId": f"a{i}", "title": "t"} for i in range(50)]}
        runner = tr.Runner(fetch=lambda *a, **k: time.sleep(0.05), queue=fake_queue(videos))
        runner.start(["a"], slots=1, pause=0)
        first = list(runner.threads)
        self.assertTrue(runner.start(["a"], slots=1, pause=0)["running"])
        self.assertFalse(any(thread.is_alive() for thread in first))
        runner.stop()
        self.wait(runner)


if __name__ == "__main__":
    unittest.main()
