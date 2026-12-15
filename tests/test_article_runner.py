import threading
import time
import unittest

import article_queue
import article_runner
import verse_filter


def make(listing, fetch):
    return article_runner.Runner(fetch=fetch, listing=lambda site, lang: listing[site])


def wait(r, t=5):
    end = time.time() + t
    while r.running and time.time() < end:
        time.sleep(0.02)


class ArticleRunnerTest(unittest.TestCase):
    def test_sites_in_parallel_one_request_per_site(self):
        listing = {s: [{"url": "%s/%d" % (s, n), "status": "new"} for n in range(3)] for s in "abc"}
        now, peak, per, lock = [0], [0], {}, threading.Lock()

        def fetch(url):
            site = url[0]
            with lock:
                now[0] += 1; peak[0] = max(peak[0], now[0])
                per[site] = per.get(site, 0) + 1
                assert per[site] == 1
            time.sleep(0.05)
            with lock:
                now[0] -= 1; per[site] -= 1
            if url.endswith("2"):
                raise verse_filter.NoVerses("x")
        r = make(listing, fetch)
        r.start(["a", "b", "c"], 3, pause=0)
        wait(r)
        s = r.status()
        self.assertFalse(s["running"])
        self.assertEqual((s["saved"], s["silent"]), (6, 3))
        self.assertGreaterEqual(peak[0], 2)

    def test_blocked_site_is_dropped(self):
        listing = {"a": [{"url": "a/%d" % n, "status": "new"} for n in range(10)]}
        calls = []

        def fetch(url):
            calls.append(url)
            raise article_queue.Blocked("no")
        r = make(listing, fetch)
        r.start(["a"], 1, pause=0)
        wait(r)
        self.assertEqual(len(calls), 3)
        self.assertTrue(r.status()["sites"]["a"]["stopped"])

    def test_stop_and_no_double_start(self):
        listing = {"a": [{"url": "a/%d" % n, "status": "new"} for n in range(50)]}
        r = make(listing, lambda url: time.sleep(0.05))
        r.start(["a"], 1, pause=0)
        with self.assertRaises(ValueError):
            r.start(["a"], 1)
        r.stop()
        wait(r)
        self.assertFalse(r.running)
        self.assertLess(r.status()["saved"], 50)


if __name__ == "__main__":
    unittest.main()
