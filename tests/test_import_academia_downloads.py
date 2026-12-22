import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

import import_academia_downloads as academia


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


if __name__ == "__main__":
    unittest.main()
