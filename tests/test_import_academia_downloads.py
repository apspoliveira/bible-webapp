import sys
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

import import_academia_downloads as academia
import academia_importer as runner


class ImportAcademiaDownloadsTests(unittest.TestCase):
    def test_filename_matches_catalog_document(self):
        catalog = [{
            "id": "173694857",
            "url": "https://www.academia.edu/173694857/Ellen_G_White_s_Trinitarian_Thoughts",
            "title": "Ellen G. White’s Trinitarian Thoughts",
            "status": "to-download",
        }]
        score, matched = academia.match_catalog(
            Path("/home/antonio/Transferências/Ellen_G_White_s_Trinitarian_Thoughts.pdf"),
            catalog,
            "Ellen_G_White_s_Trinitarian_Thoughts",
        )
        self.assertGreaterEqual(score, 0.78)
        self.assertEqual(matched["id"], "173694857")

    def test_language_detection_prefers_portuguese(self):
        text = "Este texto contém uma análise bíblica. Não se esqueça da fé, da graça e da oração."
        self.assertEqual(academia.detect_language(text, "eng"), "por")

    def test_language_detection_prefers_spanish(self):
        text = "Este texto contiene una explicación bíblica. El apocalipsis revela la luz de Cristo. " * 20
        self.assertEqual(academia.detect_language(text, "eng"), "spa")

    def test_ambiguous_truncated_name_is_not_matched(self):
        prefix = "A_very_long_filename_for_a_scholarly_article"
        catalog = [{"id": str(i), "url": f"https://www.academia.edu/{i}/{prefix}_{i}",
                    "title": f"Different document {i}"} for i in (1, 2)]
        self.assertIsNone(academia.match_catalog(Path(prefix + ".pdf"), catalog)[1])

    def test_import_is_indexed_and_idempotent(self):
        item = {"id": "123", "title": "A unique test article", "url": "https://www.academia.edu/123/test"}
        text = ("The article discusses the Bible and the Gospel. " * 5) + " John 3:16."
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = root / "123.pdf"
            source.write_bytes(b"%PDF-1.4")
            catalog = root / "literature.json"
            with patch.object(academia, "CATALOG", catalog), \
                 patch.object(academia, "book_path", side_effect=lambda ident, *args: root / (ident + ".json")), \
                 patch.object(academia, "read_download", return_value=("A unique test article", "", "eng", [("", [text])])):
                first = academia.import_file(source, item)
                second = academia.import_file(source, item)
                self.assertEqual(first["status"], "imported")
                self.assertEqual(second["status"], "existing")
                self.assertTrue(academia.read_json(root / (first["book"] + ".json"), {})["references"])
                self.assertEqual(len(academia.read_json(catalog, {})["books"]), 1)

    def test_unindexed_text_does_not_change_catalog(self):
        item = {"id": "123", "title": "A unique test article", "url": "https://www.academia.edu/123/test"}
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = root / "123.pdf"
            source.write_bytes(b"%PDF-1.4")
            with patch.object(academia, "CATALOG", root / "literature.json"), \
                 patch.object(academia, "book_path", return_value=root / "book.json"), \
                 patch.object(academia, "read_download", return_value=("title", "", "eng", [("", ["John 3:16. " * 30])])), \
                 patch.object(academia, "build_data", return_value={"references": {}}):
                with self.assertRaisesRegex(ValueError, "indexá"):
                    academia.import_file(source, item)
                self.assertFalse((root / "literature.json").exists())
                self.assertFalse((root / "book.json").exists())

    def test_imports_docx_with_an_unnamed_section(self):
        item = {"id": "456", "title": "Article from Word", "url": "https://www.academia.edu/456/test"}
        text = ("The article discusses the Gospel. " * 5) + "John 3:16."
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = root / "456.docx"
            with zipfile.ZipFile(source, "w") as archive:
                archive.writestr("word/document.xml", f"<w:document><w:p><w:r><w:t>{text}</w:t></w:r></w:p></w:document>")
            with patch.object(academia, "CATALOG", root / "literature.json"), \
                 patch.object(academia, "book_path", return_value=root / "book.json"):
                result = academia.import_file(source, item)
            self.assertEqual(result["status"], "imported")
            self.assertTrue(academia.read_json(root / "book.json", {})["references"])

    def test_login_page_saved_as_pdf_is_invalid(self):
        with tempfile.TemporaryDirectory() as tmp:
            source = Path(tmp) / "login.pdf"
            source.write_text("<html>Sign in to download</html>", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "PDF válido"):
                academia.read_download(source)

    def test_online_stops_at_first_block(self):
        worker = runner.Runner()
        documents = [{"id": str(i), "title": f"Artigo {i}",
                      "url": f"https://www.academia.edu/{i}/article"} for i in (1, 2)]
        with patch.object(runner, "fetch", side_effect=runner.Blocked("Acesso recusado")) as fetch, \
             patch.object(worker, "_record") as record:
            worker._run(documents, "online", "", documents)
        self.assertEqual(fetch.call_count, 1)
        self.assertEqual(record.call_args.args[1]["status"], "blocked")
        self.assertEqual(worker.status()["message"], "Acesso recusado")

    def test_existing_unrelated_book_is_never_modified(self):
        item = {"id": "123", "title": "Orthodoxy and a new subject", "url": "https://www.academia.edu/123/test"}
        text = ("The text discusses theology and the Gospel. " * 6) + " John 3:16."
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = root / "123.pdf"
            source.write_bytes(b"%PDF-1.4")
            catalog = root / "literature.json"
            original = {"id": "literature-orthodoxy", "title": "Orthodoxy", "language": "eng", "origin": "Gutenberg"}
            academia.write_json(catalog, {"books": [original]})
            with patch.object(academia, "CATALOG", catalog), \
                 patch.object(academia, "book_path", side_effect=lambda ident, *args: root / (ident + ".json")), \
                 patch.object(academia, "read_download", return_value=("unrelated", "", "eng", [("", [text])])):
                academia.import_file(source, item)
            entries = academia.read_json(catalog, {})["books"]
            self.assertIn(original, entries)

    def test_equal_title_with_different_source_needs_review(self):
        item = {"id": "123", "title": "Identical title", "url": "https://www.academia.edu/123/test"}
        text = ("The article discusses the Gospel. " * 5) + "John 3:16."
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = root / "123.pdf"
            source.write_bytes(b"%PDF-1.4")
            catalog = root / "literature.json"
            old = {"id": "old", "title": item["title"], "source": "https://www.academia.edu/999/test"}
            academia.write_json(catalog, {"books": [old]})
            with patch.object(academia, "CATALOG", catalog), \
                 patch.object(academia, "read_download", return_value=("title", "", "eng", [("", [text])])):
                with self.assertRaisesRegex(ValueError, "revisão"):
                    academia.import_file(source, item)
            self.assertEqual(academia.read_json(catalog, {})["books"], [old])


if __name__ == "__main__":
    unittest.main()
