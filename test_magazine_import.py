import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import pymupdf

import import_magazine_pdfs
from import_magazine_pdfs import detect_article_bookmarks, issue_id, issue_label


def make_magazine():
    document = pymupdf.open()
    body = "Elders should read Romans 12:1 and pray with the church. " * 3
    for title in ("Shepherding the Flock", None, "Praying Elders"):
        page = document.new_page()
        page.insert_text((50, 30), "ELDER'S DIGEST", fontsize=9)
        y = 80
        if title:
            page.insert_text((50, y), title, fontsize=26)
            y += 40
        for _ in range(12):
            page.insert_text((50, y), body[:90], fontsize=10)
            y += 14
    return document


class MagazineImportTests(unittest.TestCase):
    def test_ids_and_labels_come_from_file_names(self):
        self.assertEqual(issue_id("Elders' Digest", Path("ED_2025_Q1.pdf")), "magazine-elders-digest-ed-2025-q1")
        self.assertEqual(issue_label(Path("ED_2025_Q1-web.pdf")), "ED 2025 Q1 web")

    def test_detects_article_titles_by_type_size(self):
        with make_magazine() as document:
            bookmarks = detect_article_bookmarks(document)
        self.assertEqual(bookmarks, [
            {"page": 1, "title": "Shepherding the Flock"},
            {"page": 3, "title": "Praying Elders"},
        ])

    def test_pull_quotes_are_not_article_titles(self):
        self.assertTrue(import_magazine_pdfs.is_pull_quote(
            "People may not always remember what is taught, but they will remember the care."))
        self.assertFalse(import_magazine_pdfs.is_pull_quote("WHAT DOES IT MEAN TO WALK WITH GOD?"))
        self.assertFalse(import_magazine_pdfs.is_pull_quote("HOSPITALITY: THE MODEL OF JESUS"))

    def test_import_writes_catalog_once(self):
        with tempfile.TemporaryDirectory() as temporary:
            output_dir = Path(temporary)
            pdf_path = output_dir / "ED_2025_Q1.pdf"
            with make_magazine() as document:
                document.save(pdf_path)

            def build_json(command, cwd, check):
                source = json.loads(Path(command[4]).read_text(encoding="utf-8"))
                self.assertEqual(len(source["bookmarks"]), 2)
                (output_dir / (command[3] + ".json")).write_text("{}", encoding="utf-8")

            with patch.object(import_magazine_pdfs, "OUTPUT_DIR", output_dir), \
                    patch.object(import_magazine_pdfs, "MANIFEST_PATH", output_dir / "magazines.json"), \
                    patch.object(import_magazine_pdfs.subprocess, "run", side_effect=build_json) as run:
                first = import_magazine_pdfs.import_issues([pdf_path], "Elders' Digest", "eng")
                again = import_magazine_pdfs.import_issues([pdf_path], "Elders' Digest", "eng")

            run.assert_called_once()
            self.assertEqual(again, [])
            self.assertEqual(first[0]["title"], "Elders' Digest — ED 2025 Q1")
            catalog = json.loads((output_dir / "magazines.json").read_text(encoding="utf-8"))
            self.assertEqual(catalog["issues"][0]["id"], "magazine-elders-digest-ed-2025-q1")


if __name__ == "__main__":
    unittest.main()
