import json
import subprocess
import unittest

from study_book_paths import folder

CASES = [
    ("egw-en-da", None, "ellen-white"),
    ("dissertation-a-study-of-daniel", None, "dissertacoes"),
    ("literature-spurgeon-treasury-of-david-1", None, "literatura"),
    ("lib-en-wv", None, "biblioteca"),
    ("resource-book-2024", None, "familia"),
    ("fm-planbook-2023", None, "familia"),
    ("magazine-elders-digest-ed-2025-q1", None, "revistas/elders-digest"),
    ("magazine-adventist-review-ar-2019-01-january", None, "revistas/adventist-review"),
    ("magazine-jats-vol-33-no-1-2022", None, "revistas/jats"),
    ("magazine-davarlogos-vol-21-num-1-2022", None, "revistas/davarlogos"),
    ("magazine-signs-of-the-times-1", None, "revistas/signs-of-the-times"),
    ("youtube-3abn-portugues-frkodtq0h7g", {"channel": "3ABN Português"}, "youtube/3abn-portugues"),
    ("youtube-x-abc", None, "youtube/outros"),
    ("media-audioverse-restoration-ministry-12", {"platform": "audioverse", "source": "Restoration Ministry"},
     "media/audioverse/restoration-ministry"),
    ("media-internet-archive-ksda-x", {"platform": "internet-archive"}, "media/internet-archive/outros"),
    ("poetry-pioneiros-uriah-smith", None, "poesia"),
    ("music-hymns-second-advent-1852", None, "musica"),
    ("love-and-respect-pdf", None, "livros"),
]


class StudyBookPathTests(unittest.TestCase):
    def test_python_folders(self):
        for book_id, item, expected in CASES:
            self.assertEqual(folder(book_id, item), expected, book_id)

    def test_javascript_agrees_with_python(self):
        script = ("const p = require('./src/js/study-book-paths.js');"
                  "console.log(JSON.stringify(JSON.parse(process.argv[1]).map(c => p.folder(c[0], c[1]))));")
        result = subprocess.run(["node", "-e", script, json.dumps([[c[0], c[1]] for c in CASES])],
                                capture_output=True, text=True, check=True, encoding="utf-8")
        self.assertEqual(json.loads(result.stdout), [c[2] for c in CASES])


if __name__ == "__main__":
    unittest.main()
