import subprocess
import unittest
from unittest.mock import Mock, patch

from ocr_study_book import extract_region


class OcrTest(unittest.TestCase):
    def test_tesseract_tsv_treats_quotes_as_text(self):
        data = (
            "level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext\n"
            "5\t1\t1\t1\t1\t1\t0\t0\t10\t10\t90\t\"Quoted\n"
            "5\t1\t1\t1\t1\t2\t0\t0\t10\t10\t90\twords\"\n"
            "5\t1\t1\t2\t2\t1\t0\t0\t10\t10\t90\tNext\n"
        )
        page = Mock()
        page.get_pixmap.return_value.tobytes.return_value = b"png"
        result = subprocess.CompletedProcess([], 0, stdout=data.encode(), stderr=b"")
        with patch("ocr_study_book.subprocess.run", return_value=result) as run:
            paragraphs = extract_region(page, None, "eng", None, "tesseract")
        self.assertEqual(paragraphs, ['"Quoted words"', "Next"])
        self.assertEqual(run.call_args.args[0][-2:], ["-c", "tessedit_create_tsv=1"])

    def test_rejects_non_tsv_output(self):
        page = Mock()
        page.get_pixmap.return_value.tobytes.return_value = b"png"
        result = subprocess.CompletedProcess([], 0, stdout=b"plain text\n", stderr=b"")
        with patch("ocr_study_book.subprocess.run", return_value=result):
            with self.assertRaisesRegex(ValueError, "invalid TSV"):
                extract_region(page, None, "por", None, "tesseract")


if __name__ == "__main__":
    unittest.main()
