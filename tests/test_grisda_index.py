import unittest
from unittest.mock import patch

from scripts.index_grisda_articles import ArticleIndexParser, collect


class FakeResponse:
    def __init__(self, url, body):
        self.url = url
        self.body = body.encode("utf-8")

    def __enter__(self):
        return self

    def __exit__(self, *args):
        pass

    def read(self):
        return self.body

    def geturl(self):
        return self.url


class GrisdaIndexTests(unittest.TestCase):
    def test_extracts_only_titles_and_article_links_and_follows_next(self):
        parser = ArticleIndexParser()
        parser.feed('''<link rel="next" href="/articles?page=2">
          <div class="grid-line"><div class="content">
          <a href="/first"><h3>Title <span>–by Author</span></h3></a>
          <p>Body not copied</p></div><a href="/first">Read more</a></div>
          <div class="grid-line"><a href="/second.pdf"><h3>Another &amp; More</h3></a></div>''')
        self.assertEqual(parser.next_url, "https://www.grisda.org/articles?page=2")
        self.assertEqual(parser.articles, [
            {"title": "Title –by Author", "url": "https://www.grisda.org/first"},
            {"title": "Another & More", "url": "https://www.grisda.org/second.pdf"},
        ])

    def test_rejects_external_article_and_next_links(self):
        for html in (
            '<div class="grid-line"><a href="https://elsewhere.test/"><h3>Title</h3></a></div>',
            '<link rel="next" href="https://elsewhere.test/articles">',
        ):
            with self.subTest(html=html), self.assertRaises(ValueError):
                ArticleIndexParser().feed(html)

    def test_collection_follows_every_page_and_deduplicates_links(self):
        pages = {
            "https://www.grisda.org/articles": '''
              <link rel="next" href="/articles?page=2">
              <div class="grid-line"><a href="/first"><h3>First</h3></a></div>''',
            "https://www.grisda.org/articles?page=2": '''
              <div class="grid-line"><a href="/first"><h3>First</h3></a></div>
              <div class="grid-line"><a href="/second"><h3>Second</h3></a></div>''',
        }
        with patch("scripts.index_grisda_articles.urlopen",
                   side_effect=lambda request, timeout: FakeResponse(request.full_url, pages[request.full_url])), \
             patch("scripts.index_grisda_articles.time.sleep"):
            result = collect()
        self.assertEqual(result["pages"], 2)
        self.assertEqual([item["title"] for item in result["articles"]], ["First", "Second"])


if __name__ == "__main__":
    unittest.main()
