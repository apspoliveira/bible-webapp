import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))

import download_media_transcripts as media  # noqa: E402


class SubtitleTests(unittest.TestCase):
    def test_srt_and_vtt_become_timed_cues(self):
        srt = "1\n00:00:01,000 --> 00:00:04,000\nIn the beginning\n\n2\n01:02:03,500 --> 01:02:05,000\n<i>God created</i>\n"
        self.assertEqual(media.parse_subtitles(srt), [(1, "In the beginning"), (3723, "God created")])
        vtt = "WEBVTT\n\n00:05.000 --> 00:07.000\nJohn 3:16\n\n00:08.000 --> 00:09.000\nJohn 3:16\n"
        self.assertEqual(media.parse_subtitles(vtt), [(5, "John 3:16")])

    def test_transcript_file_keeps_the_origin_in_its_path(self):
        with tempfile.TemporaryDirectory() as folder:
            path = media.save_transcript(Path(folder), "Igreja Adventista — Hortolândia", "Música!", "4035",
                                         [(0.2, "Olá"), (65, "  João   3:16 ")])
            self.assertEqual(path, "transcripts/igreja-adventista-hortolandia/musica_4035.txt")
            self.assertEqual((Path(folder) / path).read_text(encoding="utf-8"),
                             "[00:00:00] Olá\n[00:01:05] João 3:16\n")

    def test_audioverse_page_saves_catalogue_entry_with_stream_url(self):
        page = {"data": {"recordings": {"pageInfo": {"hasNextPage": False, "endCursor": "MQ=="}, "nodes": [
            {"id": "12", "title": "An Issue of the Heart", "duration": 2453.4, "recordingDate": "2003-03-01 09:30:00",
             "canonicalUrl": "https://www.audioverse.org/x/12", "contentType": "SERMON",
             "persons": [{"name": "Ralph Henderson"}], "sponsor": {"title": "Restoration Ministry"},
             "sequence": None, "distributionAgreement": {"license": {"title": "CC BY-NC-ND"}},
             "audioFiles": [{"url": "https://www.audioverse.org/en/download/dl/1/a-16k.mp3", "bitrate": 16},
                            {"url": "https://www.audioverse.org/en/download/dl/2/a-32k.mp3", "bitrate": 32}],
             "transcript": [{"start": 0.2, "text": "Proverbs 23, verse 7."}]},
            {"id": "13", "title": "No transcript", "transcript": None}]}}}
        args = mock.Mock(language="ENGLISH", recheck=False, page_size=50, limit=0, pause=0)
        with tempfile.TemporaryDirectory() as folder, \
                mock.patch.object(media, "MEDIA_DIR", Path(folder)), \
                mock.patch.object(media, "http", return_value=json.dumps(page).encode()):
            self.assertEqual(media.audioverse(args), 1)
            catalog = json.loads((Path(folder) / "audioverse" / "catalog.json").read_text(encoding="utf-8"))
            item = catalog["items"]["12"]
            self.assertEqual(item["media"], "https://www.audioverse.org/en/download/stream/2/a-32k.mp3")
            self.assertEqual((item["source"], item["speakers"], item["language"], item["date"]),
                             ("Restoration Ministry", ["Ralph Henderson"], "eng", "2003-03-01"))
            self.assertTrue((Path(folder) / "audioverse" / item["transcript"]).is_file())
            progress = json.loads((Path(folder) / "audioverse" / "progress.json").read_text(encoding="utf-8"))
            self.assertEqual(progress["ENGLISH"], {"after": "MQ==", "seen": 2, "done": True})


class PodcastTests(unittest.TestCase):
    FEED = b"""<?xml version="1.0"?>
<rss xmlns:podcast="https://podcastindex.org/namespace/1.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd">
<channel><title>Minuto Escola Sabatina</title><language>pt-br</language><itunes:author>MES</itunes:author>
<item><title>Li\xc3\xa7\xc3\xa3o 11</title><guid>ep-11</guid><pubDate>Thu, 10 Dec 2026 06:00:00 GMT</pubDate>
<itunes:duration>11:04</itunes:duration><link>https://pod/ep11</link><enclosure url="https://pod/ep11.mp3" type="audio/mpeg"/>
<podcast:transcript url="https://pod/ep11.json" type="application/json"/>
<podcast:transcript url="https://pod/ep11.srt" type="application/x-subrip"/></item>
<item><title>Sem transcri\xc3\xa7\xc3\xa3o</title><guid>ep-10</guid></item>
</channel></rss>"""

    def test_feed_episode_with_transcript_is_saved_with_its_origin(self):
        srt = b"1\n00:00:02,000 --> 00:00:05,000\nLeia Jo\xc3\xa3o 3, vers\xc3\xadculo 16\n"
        pages = {"https://feed": self.FEED, "https://pod/ep11.srt": srt}
        args = mock.Mock(discover=False, limit=0, pause=0)
        with tempfile.TemporaryDirectory() as folder, \
                mock.patch.object(media, "MEDIA_DIR", Path(folder)), \
                mock.patch.object(media, "http", side_effect=lambda url, **kw: pages[url]):
            (Path(folder) / "podcasts").mkdir()
            (Path(folder) / "podcasts" / "feeds.txt").write_text("# comentário\nhttps://feed  # MES\n# https://off\n")
            self.assertEqual(media.podcasts(args), 1)
            self.assertEqual(media.podcasts(args), 0)  # already in the catalogue
            catalog = json.loads((Path(folder) / "podcasts" / "catalog.json").read_text(encoding="utf-8"))
            (item,) = catalog["items"].values()
            self.assertEqual((item["title"], item["source"], item["language"], item["date"], item["duration"]),
                             ("Lição 11", "Minuto Escola Sabatina", "por", "2026-12-10", 664))
            self.assertEqual((item["media"], item["url"]), ("https://pod/ep11.mp3", "https://pod/ep11"))
            self.assertIn("Leia João 3, versículo 16",
                          (Path(folder) / "podcasts" / item["transcript"]).read_text(encoding="utf-8"))

    def test_json_transcripts_and_durations(self):
        self.assertEqual(media.parse_json_transcript(json.dumps({"segments": [
            {"startTime": 1.5, "body": "In the beginning"}, {"startTime": 3, "body": " "}]})), [(1.5, "In the beginning")])
        self.assertEqual([media.podcast_duration(v) for v in ("1:02:03", "11:04", "664", "")], [3723, 664, 664, 0])


class SpokenReferenceTests(unittest.TestCase):
    def test_spoken_references_are_detected_in_transcripts(self):
        script = """
const b = require('./scripts/build_study_book.js');
const cases = JSON.parse(process.argv[1]);
console.log(JSON.stringify(cases.map(([lang, text]) => b.findReferences(b.spokenReferences(text, lang), lang))));
"""
        cases = [["eng", "Proverbs 23, verse 7, tells us"], ["eng", "James chapter 1 verses 19 and 20"],
                 ["eng", "Romans 8 verses 28 through 30"], ["por", "Apocalipse capítulo 13, versículo 16"],
                 ["spa", "Juan 3, versículo 16 al 17"], ["eng", "Matthew 24 has 3 verses"]]
        result = subprocess.run(["node", "-e", script, json.dumps(cases)], capture_output=True, text=True, check=True,
                                cwd=Path(__file__).resolve().parent.parent, encoding="utf-8")
        self.assertEqual(json.loads(result.stdout), [
            ["19.23.7"], ["58.1.19", "58.1.20"], ["44.8.28", "44.8.29", "44.8.30"], ["65.13.16"],
            ["42.3.16", "42.3.17"], []])


if __name__ == "__main__":
    unittest.main()
