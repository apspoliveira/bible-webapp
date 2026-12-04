import unittest

from import_poetry import build_study_book, collapse_ranges, html_to_text, parse_pioneer_book, roman_to_arabic

BOOK = """header
*** START OF THIS PROJECT GUTENBERG EBOOK POEMS ***


                                 POEMS.




                            Life's Conflict.


  In the deep recess of the inmost heart,
    Where Satan tempts and angels come to shield,
  Are foes by which we would be overcome,
    Were Christ not with us on the battle-field and
              beyond.




                         POEMS, BY URIAH SMITH.




                                 Lines

         Suggested by the Wreck of the Minot Ledge Lighthouse.


  On the rock, a beacon lighted,
    Shone upon the stormy wave;




                                 INDEX.


  Life's Conflict ........ 5
*** END OF THIS PROJECT GUTENBERG EBOOK POEMS ***
"""


class PoetryImportTests(unittest.TestCase):
    def test_ranges(self):
        self.assertEqual(collapse_ranges(["22.41.10", "22.41.11", "22.41.12", "5.1.1", "5.1.3"]),
                         ["22.41.10-12", "5.1.1", "5.1.3"])

    def test_roman_chapter(self):
        self.assertEqual(roman_to_arabic("Rev. xii, 12."), "Rev. 12:12.")

    def test_one_paragraph_per_line(self):
        markup = "".join(f"<p>{line}</p>" for line in
                         ["1. O Shepherd divine,", "Thy search", "This bleak world", "My Shepherd", "2. O Shepherd", "Thy heart"])
        self.assertEqual(html_to_text(markup),
                         "1. O Shepherd divine,\nThy search\nThis bleak world\nMy Shepherd\n\n2. O Shepherd\nThy heart")

    def test_pioneer_book(self):
        poems = parse_pioneer_book(BOOK)
        self.assertEqual([(p["title"], p["author"]) for p in poems],
                         [("Life's Conflict", "Rebekah Smith"),
                          ("Lines: Suggested by the Wreck of the Minot Ledge Lighthouse", "Uriah Smith")])
        self.assertTrue(poems[0]["text"].endswith("battle-field and beyond."))
        self.assertIn("\n  Where Satan", poems[0]["text"])

    def test_reference_sources_are_distinguished_and_searchable(self):
        book = build_study_book("poetry-test", "Test", [{
            "title": "Test", "text": "Test text", "verses": [
                {"ref": "18.117.1", "source": "poema"},
                {"ref": "18.117.2", "source": "comentario"},
                {"ref": "42.3.16", "source": "semelhante"},
            ],
        }])
        self.assertIn("Referências indicadas no texto ou na fonte: Psalms 117:1", book["lines"])
        self.assertIn("Referências indicadas nos comentários: Psalms 117:2", book["lines"])
        self.assertIn("Sugestões automáticas por semelhança de palavras (não confirmadas): John 3:16", book["lines"])
        self.assertIn("42.3.16", book["references"])


if __name__ == "__main__":
    unittest.main()
