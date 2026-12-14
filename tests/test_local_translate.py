import unittest

import local_translate


class LocalTranslateTests(unittest.TestCase):
    def test_splits_sentences_but_not_abbreviations_in_numbers(self):
        self.assertEqual(local_translate.sentences("Well, first? Has that crossed your mind? We will see."),
                         ["Well, first?", "Has that crossed your mind?", "We will see."])
        self.assertEqual(local_translate.sentences("See John 3:16. Then verse 4."), ["See John 3:16.", "Then verse 4."])
        self.assertEqual(local_translate.sentences("no end"), ["no end"])

    @unittest.skipUnless(local_translate.available(), "modelo local não instalado")
    def test_translates_to_portuguese_without_word_markers(self):
        out = local_translate.translate("The Lord is my shepherd.\nI shall not want.")
        self.assertNotIn("▁", out)
        self.assertEqual(len(out.split("\n")), 2)
        self.assertIn("Senhor", out)


if __name__ == "__main__":
    unittest.main()
