import unittest

import article_capture as capture


class ArticleCaptureTests(unittest.TestCase):
    def test_known_sites_by_host(self):
        self.assertEqual(capture.site_of("https://www.adventistreview.org/news/x")[:2], ("adventist-review", "Adventist Review"))
        self.assertEqual(capture.site_of("https://documents.adventistarchives.org/a")[0], "adventist-archives")
        self.assertEqual(capture.site_of("https://www.adventistas.org/pt/x")[2], "por")

    def test_unknown_site_uses_its_host(self):
        self.assertEqual(capture.site_of("https://blog.exemplo.pt/a")[:2], ("blog-exemplo-pt", "blog.exemplo.pt"))

    def test_rejects_addresses_that_are_not_web_pages(self):
        for url in ("javascript:alert(1)", "file:///etc/passwd", "", "ftp://x.org/a"):
            with self.assertRaises(ValueError):
                capture.site_of(url)

    def test_language_and_date(self):
        self.assertEqual(capture.language_of("pt-PT", "eng"), "por")
        self.assertEqual(capture.language_of("", "spa"), "spa")
        self.assertEqual(capture.date_of("2026-11-03T10:00:00Z"), "2026-11-03")
        self.assertEqual(capture.date_of("2026-13-03"), "")

    def test_too_little_text_is_refused(self):
        with self.assertRaises(ValueError):
            capture.save({"url": "https://adventistreview.org/x", "title": "x", "paragraphs": ["curto"]})
        with self.assertRaises(ValueError):
            capture.save("not a dict")


if __name__ == "__main__":
    unittest.main()


class VerseFilterTests(unittest.TestCase):
    def test_counts_references_in_three_languages(self):
        import verse_filter
        self.assertEqual(verse_filter.counts(["Read John 3:16.", "Veja João 3:16 e Romanos 8:28.", "Lea Juan 3:16.",
                                              "Nada aqui."]), [1, 2, 1, 0])

    def test_text_without_verses_is_refused(self):
        import verse_filter
        with self.assertRaises(verse_filter.NoVerses):
            verse_filter.require("Um artigo sem nenhuma citação.")


class NoisePagesTests(unittest.TestCase):
    def test_pages_that_are_no_articles_are_recognised(self):
        import article_queue as queue
        for url in ("https://x.org/", "https://x.org/contact/", "https://x.org/category/news/", "https://x.org/blog/tag/faith/",
                    "https://x.org/blog/page/2/", "https://x.org/a/?s=bible"):
            self.assertTrue(queue.is_noise(url), url)
        for url in ("https://x.org/news/my-article/", "https://x.org/2024/05/story/"):
            self.assertFalse(queue.is_noise(url), url)
