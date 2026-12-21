import unittest
from unittest.mock import patch

import serve


class PracticeSourceContextTests(unittest.TestCase):
    def test_returns_every_paragraph_and_its_references_from_the_selected_book(self):
        item = {"id": "book-1", "title": "Livro de estudo"}
        data = {
            "lines": ["não citado", "primeiro parágrafo", "segundo parágrafo", "também não"],
            "references": {"0.0.1": [1], "0.0.2": [1, 2]},
            "sections": [{"start": 1, "title": "Capítulo I"}],
        }
        with patch.object(serve, "library_catalog", return_value=[item]), patch.object(
            serve, "read_library_book", return_value=data
        ):
            result = serve.practice_source_context("study", "book-1", "0.0.1")

        self.assertEqual(result["source"], {"collection": "study", "id": "book-1", "title": "Livro de estudo"})
        self.assertEqual([paragraph["text"] for paragraph in result["paragraphs"]], ["primeiro parágrafo"])
        self.assertEqual(result["paragraphs"][0]["section"], "Capítulo I")
        self.assertEqual(result["paragraphs"][0]["references"], ["0.0.1", "0.0.2"])

    def test_returns_not_found_for_a_document_outside_the_collection(self):
        with patch.object(serve, "library_catalog", return_value=[]), patch.object(serve, "read_library_book") as read:
            self.assertIsNone(serve.practice_source_context("literature", "missing", "0.0.1"))
        read.assert_not_called()

    def test_can_read_a_source_video_transcript(self):
        item = {"id": "video-1", "title": "Uma mensagem"}
        data = {
            "lines": ["primeiro momento", "segundo momento"],
            "references": {"40.3.16": [0, 1]},
            "sections": [],
        }
        with patch.object(serve, "youtube_index", return_value={"videos": [item]}), patch.object(
            serve, "read_youtube_item", return_value=data
        ):
            result = serve.practice_source_context("youtube", "video-1", "40.3.16")
        self.assertEqual([paragraph["text"] for paragraph in result["paragraphs"]], ["primeiro momento", "segundo momento"])


if __name__ == "__main__":
    unittest.main()
