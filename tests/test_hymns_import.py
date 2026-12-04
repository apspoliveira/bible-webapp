import json
import unittest

from import_hymns import SOURCE, hymn_urls, parse_hymn


def hymn_page(rights="Public Domain"):
    composition = {
        "@type": "MusicComposition", "dateCreated": "1852", "position": 7,
        "name": "Example", "author": {"name": "An author"},
        "lyrics": {"text": "First line\nSecond line"},
    }
    return (f'<script type="application/ld+json">{json.dumps(composition)}</script>'
            f'<dt>Scripture</dt><dd>John 3:16</dd><p class="ah-copy">{rights}</p>')


class HymnImportTests(unittest.TestCase):
    def test_only_public_domain_and_source_metadata(self):
        hymn, scripture = parse_hymn(hymn_page(), SOURCE + "hymn-7-example/")
        self.assertEqual(hymn["text"], "First line\nSecond line")
        self.assertEqual(scripture, "John 3:16")
        self.assertIn("An author", hymn["subtitle"])
        self.assertIsNone(parse_hymn(hymn_page("Copyright reserved"), SOURCE))
        with self.assertRaises(ValueError):
            parse_hymn(hymn_page().replace('<p class="ah-copy">Public Domain</p>', ''), SOURCE)

    def test_duplicate_urls_not_duplicate_hymns(self):
        row = '<li class="ah-row" data-n="7"><a href="/hymns-for-second-advent-believers/hymn-7-example/">'
        self.assertEqual(hymn_urls(row * 2), [SOURCE + "hymn-7-example/"])
        with self.assertRaises(ValueError):
            hymn_urls('<li class="ah-row"><a href="https://elsewhere.test/hymn/">')


if __name__ == "__main__":
    unittest.main()
