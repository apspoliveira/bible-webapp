import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import import_resource_books
from import_resource_books import identify_pdf, select_editions


class ResourceBookSelectionTests(unittest.TestCase):
    def test_identifies_year_and_portuguese_or_english_names(self):
        self.assertEqual(identify_pdf(Path("AFM_2025ResourceBook-POR.pdf")), (2025, "por"))
        self.assertEqual(identify_pdf(Path("2027-Resource-Book-English.pdf")), (2027, "eng"))
        self.assertIsNone(identify_pdf(Path("unrelated-book.pdf")))

    def test_prefers_portuguese_and_falls_back_to_english(self):
        selected = select_editions([
            Path("AFM_2025ResourceBook-ENG.pdf"),
            Path("AFM_2025ResourceBook-POR.pdf"),
            Path("AFM_2026ResourceBook-ENG.pdf"),
        ])
        self.assertEqual(selected[2025], (Path("AFM_2025ResourceBook-POR.pdf"), "por"))
        self.assertEqual(selected[2026], (Path("AFM_2026ResourceBook-ENG.pdf"), "eng"))

    def test_rejects_ambiguous_pdfs_for_same_year_and_language(self):
        with self.assertRaisesRegex(ValueError, "mais de um PDF"):
            select_editions([
                Path("2024-por.pdf"),
                Path("AFM_2024ResourceBook-Portuguese.pdf"),
            ])

    def test_import_generates_local_json_and_catalog_without_overwriting(self):
        with tempfile.TemporaryDirectory() as temporary:
            output_dir = Path(temporary)
            manifest_path = output_dir / "resource-books.json"
            pdf_path = Path("2021-por.pdf")

            def build_json(command, cwd, check):
                (output_dir / (command[3] + ".json")).write_text("{}", encoding="utf-8")

            with patch.object(import_resource_books, "OUTPUT_DIR", output_dir), \
                    patch.object(import_resource_books, "MANIFEST_PATH", manifest_path), \
                    patch("extract_study_pdf.extract_pdf", return_value={
                        "language": "por", "pages": [["Texto."]], "bookmarks": []
                    }), \
                    patch.object(import_resource_books.subprocess, "run", side_effect=build_json) as run:
                imported = import_resource_books.import_editions({2021: (pdf_path, "por")})
                repeated = import_resource_books.import_editions({2021: (pdf_path, "por")})

            self.assertEqual(len(imported), 1)
            self.assertEqual(repeated, [])
            run.assert_called_once()
            catalog = json.loads(manifest_path.read_text(encoding="utf-8"))
            self.assertEqual(catalog["books"][0]["id"], "resource-book-2021")
            self.assertEqual(catalog["books"][0]["language"], "por")


if __name__ == "__main__":
    unittest.main()
