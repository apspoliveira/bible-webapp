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

    def test_transcripts_without_times_get_estimated_times(self):
        cues = media.untimed_cues("<p><b>Aren</b> Hi, Ben.&nbsp;</p><p>Read John 3:16. Amen!</p>", 60, html_text=True)
        self.assertEqual(cues, [(0, "Aren  Hi, Ben."), (24, "Read John 3:16."), (50, "Amen!")])
        # Riverside stamps go; with no duration, 150 words a minute
        self.assertEqual(media.untimed_cues("CH01 MAIN 20261128 235302 961: mean it. But what if?", 0),
                         [(0, "mean it."), (1, "But what if?")])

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


class NewPlatformTests(unittest.TestCase):
    def test_3abn_transcript_lines_become_timed_cues(self):
        page = ("<TABLE ALIGN=CENTER>\n<TR><TD>\n00:01 Hello, friends.\n<br />\n59:58 Read John 3:16.\n<br />\n"
                "1:02:03 Amen &amp; amen.\n<br />\n</TABLE>")
        self.assertEqual(media.tabn_cues(page), [(1, "Hello, friends."), (3598, "Read John 3:16."), (3723, "Amen & amen.")])

    def test_amara_prefers_portuguese_then_spanish_then_the_original(self):
        def video(*codes, primary="en"):
            return {"primary_audio_language_code": primary,
                    "languages": [{"code": code, "published": True} for code in codes] + [{"code": "fr", "published": False}]}
        self.assertEqual(media.amara_language(video("en", "pt-br", "es")), "pt-br")
        self.assertEqual(media.amara_language(video("en", "es")), "es")
        self.assertEqual(media.amara_language(video("en", "id")), "en")
        self.assertIsNone(media.amara_language(video("id", "fr", primary="id")))


class ArticleSiteTests(unittest.TestCase):
    def test_paragraphs_keep_headings_and_lists_once(self):
        import import_article_sites as articles
        html = ("<div><h2>Título</h2><p>Leia <em>João 3:16</em>.</p><script>x()</script>"
                "<ul><li>Um</li><li><p>Dois</p></li></ul><p>&nbsp;</p></div>")
        self.assertEqual(articles.paragraphs_of(html), ["Título", "Leia João 3:16.", "Um", "Dois"])

    def test_articles_book_has_one_section_per_article_and_its_address(self):
        script = ("const b=require('./scripts/build_study_book.js');process.stdout.write(JSON.stringify("
                  "b.buildArticlesBook('magazine-ssnet-2025c','T',{language:'eng',articles:["
                  "{title:'One',url:'https://ssnet.org/a',author:'Ann',date:'2025-07-05',paragraphs:['See John 3:16.']},"
                  "{title:'Two',url:'https://ssnet.org/b',paragraphs:['Romans 8:28']}]})))")
        root = Path(__file__).resolve().parent.parent
        book = json.loads(subprocess.run(["node", "-e", script], cwd=root, capture_output=True, text=True, check=True).stdout)
        self.assertEqual([s["title"] for s in book["sections"]], ["One", "Two"])
        self.assertEqual([a["url"] for a in book["articles"]], ["https://ssnet.org/a", "https://ssnet.org/b"])
        self.assertEqual(book["lines"][0], "Ann · 2025-07-05")
        self.assertEqual(book["references"], {"42.3.16": [1], "44.8.28": [book["sections"][1]["start"] + 1]})


class TitleAndOcrTests(unittest.TestCase):
    def test_readable_titles(self):
        self.assertEqual(media.amara_title("cdn.hopetv.org.s3.amazonaws.com/.../HSS-2016-Q3-E08.mp4", "x"),
                         "Hope Sabbath School — 2016, trimestre 3, episódio 8")
        self.assertEqual(media.amara_title("HSS2502007", "x"), "Hope Sabbath School — 2025, trimestre 2, episódio 7")
        self.assertEqual(media.amara_title("Lesson 1 - Crisis in Heaven", "x"), "Lesson 1 - Crisis in Heaven")
        self.assertEqual(media.tabn_title("No Information Available", "Anchors of Truth", "AOT000001"),
                         "Anchors of Truth (AOT000001)")

    def test_ocr_paragraphs_join_lines_and_hyphenated_words(self):
        import import_article_sites as articles
        text = "THE SABBATH\n\nThe seventh day is the Sab-\nbath of the Lord\nthy God.\n\n12\n\n"
        self.assertEqual(articles.archive_paragraphs(text), ["THE SABBATH", "The seventh day is the Sabbath of the Lord thy God."])

    def test_all_capital_transcripts_have_their_references_found(self):
        script = ("const b=require('./scripts/build_study_book.js');process.stdout.write(JSON.stringify("
                  "['REVELATION CHAPTER 22, VERSE 20','JAMES CHAPTER 1 VERSES 19 AND 20','Read John 3:16'].map("
                  "t=>b.findReferences(b.spokenReferences(b.detectionCase(t),'eng'),'eng'))))")
        root = Path(__file__).resolve().parent.parent
        found = json.loads(subprocess.run(["node", "-e", script], cwd=root, capture_output=True, text=True, check=True).stdout)
        self.assertEqual(found, [["65.22.20"], ["58.1.19", "58.1.20"], ["42.3.16"]])


if __name__ == "__main__":
    unittest.main()
