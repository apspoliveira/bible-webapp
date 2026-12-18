import unittest

import design_tokens as t


class DesignTokens(unittest.TestCase):
    def test_react_and_legacy_looks_agree(self):
        self.assertEqual(t.differences(), [])

    def test_every_look_meets_contrast(self):
        bad = [r for r in t.contrast_report() if not r[5]]
        self.assertEqual(bad, [])

    def test_all_looks_are_present(self):
        react = t.load(t.REACT, r'\.dark')
        for look in t.LOOKS:
            if look in ('classico', 'legivel'):
                continue
            self.assertIn((look, 'light'), react, look)


if __name__ == '__main__':
    unittest.main()
