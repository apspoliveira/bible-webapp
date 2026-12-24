import os
import tempfile
import unittest

import numpy as np

import near_verses


class Near(unittest.TestCase):
    def test_counts_works_that_cite_close_by(self):
        index = near_verses.Index()
        filler = "palavra " * 200
        a = index.new_work(True)
        index.segment(a, [("x y", [1]), ("x", [2, 1]), (filler, []), ("x", [3])])
        b = index.new_work(False)
        index.segment(b, [("x", [1]), ("x", [2])])
        index.segment(index.new_work(False), [("x", [3])])
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, "n.npz")
            index.save(path)
            data = dict(np.load(path))
        # 3 is far from 1 in the first work and in another work altogether
        self.assertEqual(near_verses.near(data, 1), {2: [1, 2]})
        self.assertEqual(near_verses.near(data, 99), {})


if __name__ == "__main__":
    unittest.main()
