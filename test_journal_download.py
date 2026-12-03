import tempfile
import unittest
from pathlib import Path

import pymupdf

import download_journal_pdfs as journals


def make_pdf(path, text):
    document = pymupdf.open()
    page = document.new_page()
    page.insert_text((50, 80), text, fontsize=11)
    document.save(path)
    document.close()


class JournalDownloadTests(unittest.TestCase):
    def test_matches_titles_despite_punctuation_and_prefers_same_volume(self):
        entries = [
            {"url": "a.pdf", "title": "Divine Speeches in the Book of Psalms: Their Role", "label": "20/1 (Spring 2009)"},
            {"url": "b.pdf", "title": "Divine Speeches in the Book of Psalms—Their Role", "label": "33/1-2 (Spring 2022)"},
            {"url": "c.pdf", "title": "Editor's Page", "label": "33/1-2 (Spring 2022)"},
        ]
        match = journals.match_ats("Divine Speeches in the Book of Psalms:  Their Role", 33, entries, set())
        self.assertEqual(match["url"], "b.pdf")
        self.assertIsNone(journals.match_ats("Editor's Page", 33, entries, {"c.pdf"}))
        self.assertIsNone(journals.match_ats("An Unrelated Article", 33, entries, set()))

    def test_detects_article_language(self):
        with tempfile.TemporaryDirectory() as temporary:
            spanish = Path(temporary) / "es.pdf"
            english = Path(temporary) / "en.pdf"
            make_pdf(spanish, "El estudio de los textos del libro, con una lectura para que sus lectores")
            make_pdf(english, "The study of the texts is one of the tasks that we do with the Bible")
            self.assertEqual(journals.detect_language(spanish), "spa")
            self.assertEqual(journals.detect_language(english), "eng")

    def test_binds_articles_with_one_bookmark_each(self):
        with tempfile.TemporaryDirectory() as temporary:
            folder = Path(temporary)
            make_pdf(folder / "a.pdf", "First article")
            make_pdf(folder / "b.pdf", "Second article")
            output = folder / "issue" / "Vol_1_No_1_1990.pdf"
            count = journals.bind_issue(output, [("First", folder / "a.pdf"), ("Second", folder / "b.pdf")])
            self.assertEqual(count, 2)
            with pymupdf.open(output) as document:
                self.assertEqual(document.get_toc(), [[1, "First", 1], [1, "Second", 2]])
            self.assertIsNone(journals.bind_issue(output, [("First", folder / "a.pdf")]))

    def test_file_names_are_ascii(self):
        self.assertEqual(journals.safe_name("Vol. 21 Num 1 (2022): Suplemento especial"),
                         "Vol_21_Num_1_2022_Suplemento_especial")
        self.assertEqual(journals.safe_name("Exégesis"), "Exegesis")


if __name__ == "__main__":
    unittest.main()
