import json
from pathlib import Path
import tempfile
import unittest
from unittest import mock

import download_youtube_transcripts as youtube


class YoutubeTranscriptTests(unittest.TestCase):
    def test_channel_names_can_contain_separator(self):
        with tempfile.TemporaryDirectory() as temporary:
            channels = Path(temporary) / "channels.txt"
            channels.write_text(
                "Channel - English - https://www.youtube.com/@channel\n",
                encoding="utf-8",
            )
            self.assertEqual(youtube.ChannelsFileParser.parse(channels), [
                ("Channel - English", "https://www.youtube.com/@channel"),
            ])

    def test_existing_transcript_is_found_in_channel_directory_by_video_id(self):
        with tempfile.TemporaryDirectory() as temporary:
            output_dir = Path(temporary)
            channel_dir = output_dir / "adventistas-belem"
            channel_dir.mkdir()
            (channel_dir / "old-title_abc_def-gh1.txt").write_text(
                "[00:00] Existing transcript\n",
                encoding="utf-8",
            )
            downloader = youtube.TranscriptDownloader(mock.Mock(), output_dir)

            self.assertTrue(downloader.transcript_exists("abc_def-gh1", "updated title"))
            self.assertFalse(downloader.transcript_exists("lmnopqrstuv", "missing"))

    def test_long_multibyte_title_fits_filesystem_filename_limit(self):
        with tempfile.TemporaryDirectory() as temporary:
            downloader = youtube.TranscriptDownloader(mock.Mock(), Path(temporary))
            path = downloader.get_transcript_path("abcdefghijk", "á" * 200)
            self.assertLessEqual(len(path.name.encode("utf-8")), 255)
            self.assertTrue(path.name.endswith("_abcdefghijk.txt"))

    def test_unexpected_api_failure_stops_download(self):
        with tempfile.TemporaryDirectory() as temporary, \
             mock.patch.object(youtube, "HAS_YOUTUBE_API", True), \
             mock.patch.object(youtube, "YouTubeTranscriptApi") as api, \
             mock.patch.object(youtube.time, "sleep"):
            api.return_value.list.side_effect = RuntimeError("API blocked")
            downloader = youtube.TranscriptDownloader(mock.Mock(), Path(temporary))
            with self.assertRaisesRegex(RuntimeError, "API blocked"):
                downloader.download_transcript("abcdefghijk", "title")

    def test_falls_back_to_available_language(self):
        with tempfile.TemporaryDirectory() as temporary, \
             mock.patch.object(youtube, "HERE", Path(temporary)), \
             mock.patch.object(youtube, "HAS_YOUTUBE_API", True), \
             mock.patch.object(youtube, "YouTubeTranscriptApi") as api, \
             mock.patch.object(youtube.time, "sleep"):
            track = mock.Mock(language_code="fr")
            track.fetch.return_value.to_raw_data.return_value = [{"start": 2, "text": "Bonjour, John 3:16"}]
            tracks = mock.MagicMock()
            tracks.find_transcript.side_effect = youtube.NoTranscriptFound("abcdefghijk", ["en"], tracks)
            tracks.__iter__.return_value = iter([track])
            api.return_value.list.return_value = tracks
            downloader = youtube.TranscriptDownloader(mock.Mock(), Path(temporary))
            result = downloader.download_transcript("abcdefghijk", "title")
            self.assertEqual(result["text"], "[00:02] Bonjour, John 3:16\n")

    def test_blocked_request_waits_and_retries_same_video(self):
        downloader = mock.Mock()
        downloader.download_transcript.side_effect = [
            youtube.IpBlocked("abcdefghijk"), {"video_id": "abcdefghijk"}
        ]
        video = {"id": "abcdefghijk", "title": "Title"}
        with mock.patch.object(youtube.time, "sleep") as sleep:
            result = youtube.download_with_retry(downloader, video, mock.Mock(), 60)
        self.assertEqual(result["video_id"], video["id"])
        self.assertEqual(downloader.download_transcript.call_count, 2)
        sleep.assert_called_once_with(3600)

    def test_blocked_request_raises_without_retry_option(self):
        downloader = mock.Mock()
        downloader.download_transcript.side_effect = youtube.IpBlocked("abcdefghijk")
        with self.assertRaises(youtube.IpBlocked):
            youtube.download_with_retry(
                downloader, {"id": "abcdefghijk", "title": "Title"}, mock.Mock(), None
            )

    def test_progress_records_limit_for_limited_run(self):
        with tempfile.TemporaryDirectory() as temporary:
            progress_file = Path(temporary) / "progress.json"
            progress = youtube.ProgressTracker(progress_file)

            progress.mark_channel_complete("https://youtube.com/@channel", 2, limit=2)

            saved = json.loads(progress_file.read_text(encoding="utf-8"))
            self.assertEqual(saved["https://youtube.com/@channel"]["limit"], 2)


if __name__ == "__main__":
    unittest.main()
