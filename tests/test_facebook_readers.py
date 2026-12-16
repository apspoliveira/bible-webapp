import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import facebook_account as facebook


class RoomForReaderTest(unittest.TestCase):
    def test_the_first_page_always_starts(self):
        self.assertTrue(facebook.room_for_reader(0, 100, 0))

    def test_another_page_needs_memory_and_time_since_the_last(self):
        plenty = facebook.RESERVE_MB + facebook.READER_MB
        self.assertTrue(facebook.room_for_reader(1, plenty, facebook.SPACING))
        self.assertFalse(facebook.room_for_reader(1, plenty - 1, facebook.SPACING))
        self.assertFalse(facebook.room_for_reader(1, plenty, facebook.SPACING - 1))


if __name__ == "__main__":
    unittest.main()
