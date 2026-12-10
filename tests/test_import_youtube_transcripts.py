import tempfile
import unittest
from pathlib import Path

import import_youtube_transcripts as conv


class ImportYoutubeTranscriptsTest(unittest.TestCase):
    def test_reads_cues_into_timed_paragraphs(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "t_abcdefghijk.txt"
            path.write_text("[00:00] In the beginning\n[00:05] God created.\n[00:40] [Music]\n"
                            "[01:02:03] Later words here.\n", encoding="utf-8")
            paragraphs = conv.read_cues(path)
        self.assertEqual(paragraphs[0], {"start": 0, "text": "In the beginning God created."})
        self.assertEqual(paragraphs[-1]["start"], 3723)
        self.assertNotIn("[Music]", " ".join(p["text"] for p in paragraphs))

    def test_guesses_the_language(self):
        self.assertEqual(conv.guess_language("I want to greet everyone and the word of God is with you"), "eng")
        self.assertEqual(conv.guess_language("Hoje nós vamos falar sobre a verdade que não se negocia e você"), "por")
        self.assertEqual(conv.guess_language("Hoy y siempre el Señor es bueno pero usted no lo sabe"), "spa")

    def test_file_name_gives_the_video_id(self):
        match = conv.FILE_NAME.match("the-final-judgment-the-2300-day-prophecy_8u4dJNnv0q0")
        self.assertEqual(match.group("video"), "8u4dJNnv0q0")
        self.assertEqual(conv.FILE_NAME.match("title_ab_cdefghij").group("video"), "ab_cdefghij")

    def test_import_script_writes_to_the_app_data_folder(self):
        root = Path(__file__).resolve().parent.parent
        self.assertEqual(conv.yt.OUTPUT_DIR, root / "data" / "study-books")
        self.assertEqual(conv.yt.CACHE_DIR, root / "data" / "youtube")


if __name__ == "__main__":
    unittest.main()
