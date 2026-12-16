import sys
import tempfile
import time
import unittest
from collections import namedtuple
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))

import instagram_account as ig  # noqa: E402

Post = namedtuple("Post", "shortcode")
Cursor = namedtuple("Cursor", "at")


class Listing:
    def __init__(self, codes):
        self.codes, self.at = codes, 0

    def __next__(self):
        if self.at >= len(self.codes):
            raise StopIteration
        self.at += 1
        return Post(self.codes[self.at - 1])

    def __iter__(self):
        return self

    def freeze(self):
        return Cursor(self.at)


def thaw(listing, cursor):
    listing.at = cursor["at"]
    return True


class WalkTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        patch = mock.patch.object(ig, "PROGRESS", Path(folder.name) / "progress.json")
        patch.start()
        self.addCleanup(patch.stop)

    def read(self, codes, known, limit=1000, stop_after=None):
        out = []
        for post in ig.walk("a", limit, lambda: Listing(codes), thaw, known):
            out.append(post.shortcode)
            if stop_after and len(out) == stop_after:
                break
        return out

    def test_an_interrupted_account_goes_on_from_the_place_reached(self):
        codes = [str(n) for n in range(100)]
        first = self.read(codes, set(), stop_after=50)
        second = self.read(["new"] + codes, set(first))
        self.assertEqual(second[0], "new")
        self.assertIn("99", second)
        self.assertLess(len(second), 100)  # the middle was jumped over
        self.assertEqual(ig.load_progress()["a"], {"finished": True})

    def test_a_finished_account_is_only_read_down_to_the_analysed_posts(self):
        codes = [str(n) for n in range(100)]
        self.read(codes, set())
        again = self.read(["new"] + codes, set(codes))
        self.assertEqual(len(again), 1 + ig.KNOWN_STREAK)


class RunnerTest(unittest.TestCase):
    def runner(self, lister):
        return ig.Runner(lister=lister, saver=lambda post: None, known=lambda: set(), code_of=lambda url: url)

    def wait(self, runner):
        runner.thread.join(5)
        self.assertFalse(runner.running)

    def test_waits_and_goes_on_when_asked_to_slow_down(self):
        calls = []

        def lister(name, limit):
            calls.append(name)
            if len(calls) == 1:
                raise ig.LimitReached("429", retry=True)
            yield {"url": "x", "caption": "Jo 3:16"}

        runner = self.runner(lister)
        with mock.patch.object(ig.Runner, "_sleep", lambda self, s: None):
            runner.start(["a"], pause=0)
            self.wait(runner)
        self.assertEqual((len(calls), runner.accounts["a"]["saved"]), (2, 1))

    def test_starting_again_replaces_the_current_run(self):
        def lister(name, limit):
            for n in range(500):
                time.sleep(0.01)
                yield {"url": name + str(n)}

        runner = self.runner(lister)
        runner.start(["a"], pause=0)
        first = runner.thread
        runner.start(["b"], pause=0)
        self.assertFalse(first.is_alive())
        self.assertEqual(list(runner.accounts), ["b"])
        runner.stop()
        self.wait(runner)


if __name__ == "__main__":
    unittest.main()
