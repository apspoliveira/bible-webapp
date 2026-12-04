import unittest

import build_commentary_data


class CommentaryStatisticsTests(unittest.TestCase):
    def test_counts_comment_words_across_entries_and_excludes_source_notes(self):
        entries = {
            "1": {
                "1": [
                    {"paragraphs": ["First heading and comment."]},
                    {"paragraphs": ["Second\ncomment"], "source_note": "Not commentary."},
                ],
                "3": [{"paragraphs": ["Only entry."]}],
            },
        }

        result = build_commentary_data.verse_statistics("genesis", entries)

        self.assertEqual(result, [
            {"book": "genesis", "chapter": 1, "verse": 1, "words": 6, "comments": 2},
            {"book": "genesis", "chapter": 1, "verse": 3, "words": 2, "comments": 1},
        ])


if __name__ == "__main__":
    unittest.main()
