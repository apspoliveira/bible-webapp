import http.client
import json
import tempfile
import threading
import types
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import pymupdf

import build_commentary_data
import serve


class CommentaryServerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        cls.directory = Path(cls.temp.name)
        document = pymupdf.open()
        document.new_page().insert_text((72, 72), "INTRODUCTION")
        page = document.new_page()
        page.insert_text((72, 72), "CHAPTER 1")
        page.insert_text((72, 100), "1. First heading.", fontname="tibi")
        page.insert_text((72, 120), "Commentary citing John 1:1.")
        page.insert_text((72, 150), "3. Third heading.", fontname="tibi")
        page.insert_text((72, 170), "Another comment.")
        page.insert_text((72, 200), "ELLEN G. WHITE COMMENTS", fontname="tibo")
        page.insert_text((72, 220), "1. Not a verse comment.", fontname="tibi")
        document.new_page().insert_text((72, 72), "CHAPTER 2")
        document.save(cls.directory / "test.pdf")
        document.close()
        cls.directory_patch = patch.object(serve, "COMMENTARY_DIR", cls.directory)
        cls.files_patch = patch.object(serve, "COMMENTARY_FILES", {
            "test": "test.pdf", "joshua": "test.pdf", "intro2": "test.pdf",
            "intro3a": "test.pdf", "intro3b": "test.pdf", "job": "test.pdf",
            "intro4": "test.pdf", "daniel": "test.pdf", "intro5a": "test.pdf",
            "intro5b": "test.pdf", "matthew": "test.pdf", "john": "test.pdf",
            "intro6a": "test.pdf", "intro6b": "test.pdf", "intro6c": "test.pdf",
            "acts": "test.pdf", "ephesians": "test.pdf", "missing": "missing.pdf",
            "intro7a": "test.pdf", "intro7b": "test.pdf",
            "philippians": "test.pdf", "revelation": "test.pdf",
        })
        cls.directory_patch.start()
        cls.files_patch.start()
        cls.server = serve.ThreadingTCPServer(("127.0.0.1", 0), serve.Handler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()
        cls.files_patch.stop()
        cls.directory_patch.stop()
        cls.temp.cleanup()

    def request(self, path, headers=None):
        connection = http.client.HTTPConnection("127.0.0.1", self.server.server_address[1])
        connection.request("GET", path, headers=headers or {})
        response = connection.getresponse()
        result = response.status, dict(response.getheaders()), response.read()
        connection.close()
        return result

    def test_react_app_entry_and_client_routes(self):
        status, headers, _ = self.request("/")
        self.assertEqual(status, 302)
        self.assertEqual(headers["Location"], "/app/")
        app_index = (Path(serve.__file__).resolve().parent / "app" / "index.html").read_bytes()
        for route in ("/app", "/app/", "/app/maratona-tsk", "/app/comentario/mais-comentados?book=daniel"):
            with self.subTest(route=route):
                status, headers, body = self.request(route)
                self.assertEqual(status, 200)
                content_type = {k.lower(): v for k, v in headers.items()}["content-type"]
                self.assertTrue(content_type.startswith("text/html"))
                self.assertEqual(body, app_index)
        # Files with an extension are never answered with the app page.
        self.assertEqual(self.request("/app/assets/missing.js")[0], 404)
        self.assertEqual(self.request("/index.html")[0], 200)

    def test_index_and_unknown_or_missing_files(self):
        status, _, body = self.request("/app-health")
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(body), {"service": "biblia-webapp", "version": 10})
        with patch.object(serve, "RESOURCE_BOOK_CATALOG", self.directory / "missing-resource-books.json"):
            self.assertEqual(self.request("/resource-books")[0], 200)
            self.assertEqual(json.loads(self.request("/resource-books")[2]), [])
        status, _, body = self.request("/commentary-index?book=test")
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(body), {"pages": 3, "chapters": {"1": 2, "2": 3}})
        self.assertEqual(self.request("/commentary-index?book=../test")[0], 400)
        self.assertEqual(self.request("/commentary-index?book=missing")[0], 404)

    def test_lists_imported_resource_books_without_serving_their_text(self):
        catalog_path = self.directory / "resource-books.json"
        data_dir = self.directory / "study-books"
        data_dir.mkdir()
        (data_dir / "resource-book-2021.json").write_text("{}", encoding="utf-8")
        catalog_path.write_text(json.dumps({
            "version": 1,
            "books": [{
                "id": "resource-book-2021",
                "title": "Family Ministries Resource Book 2021",
                "language": "por",
                "source": "https://family.adventist.org/resources/resource-book/2021rb/",
            }],
        }), encoding="utf-8")
        with patch.object(serve, "RESOURCE_BOOK_CATALOG", catalog_path), \
                patch.object(serve, "STUDY_BOOK_DIR", data_dir):
            status, _, body = self.request("/resource-books")
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(body), [{
            "id": "resource-book-2021",
            "title": "Family Ministries Resource Book 2021",
            "language": "por",
        }])

    def test_local_translation_and_request_validation(self):
        def post(body, headers):
            connection = http.client.HTTPConnection("127.0.0.1", self.server.server_address[1])
            connection.request("POST", "/translate", body=body, headers=headers)
            response = connection.getresponse()
            result = response.status, json.loads(response.read())
            connection.close()
            return result

        headers = {"Content-Type": "application/json"}
        with patch.object(serve, "translate_excerpt", return_value="Deus é amor.") as translate:
            status, body = post(json.dumps({"text": "God is love."}), headers)
            self.assertEqual((status, body), (200, {"text": "Deus é amor."}))
            translate.assert_called_once_with("God is love.")
            self.assertEqual(post('{"text": ""}', headers)[0], 400)
            self.assertEqual(post('not json', headers)[0], 400)
            self.assertEqual(post(json.dumps({"text": "x" * 16001}), headers)[0], 400)
            self.assertEqual(post('{"text":"x"}', {"Content-Type": "text/plain"})[0], 415)
            self.assertEqual(post('{"text":"x"}', {**headers, "Origin": "http://example.invalid"})[0], 403)
            self.assertEqual(post('{"text":"x"}', {**headers, "Host": "example.invalid"})[0], 403)
        with patch.object(serve, "translate_excerpt", side_effect=RuntimeError("Modelo não instalado.")):
            self.assertEqual(post('{"text":"x"}', headers), (503, {"error": "Modelo não instalado."}))

    def test_full_book_translation_uses_one_local_translation_request(self):
        def post(body, headers):
            connection = http.client.HTTPConnection("127.0.0.1", self.server.server_address[1])
            connection.request("POST", "/translate-book", body=body, headers=headers)
            response = connection.getresponse()
            result = response.status, json.loads(response.read())
            connection.close()
            return result

        headers = {"Content-Type": "application/json"}
        text = "Chapter 1\nGod is love.\nChapter 2\nLove one another."
        with patch.object(serve, "translate_book", return_value="Capítulo 1\nDeus é amor.\nCapítulo 2\nAmai-vos.") as translate:
            status, body = post(json.dumps({"text": text}), headers)
            self.assertEqual((status, body), (200, {"text": "Capítulo 1\nDeus é amor.\nCapítulo 2\nAmai-vos."}))
            translate.assert_called_once_with(text)
            self.assertEqual(post(json.dumps({"text": "x" * 1_000_001}), headers)[0], 400)
            self.assertEqual(post(json.dumps({"text": "x"}), {**headers, "Origin": "http://example.invalid"})[0], 403)

    def test_translate_book_splits_into_chunks(self):
        first = "Paragraph one. " * 80
        second = "Paragraph two. " * 80
        text = first + "\n\n" + second
        serve.translate_book.cache_clear()
        with patch.object(serve, "translate_local", side_effect=lambda chunk: chunk.upper()) as translate:
            result = serve.translate_book(text)
        self.assertEqual(result, text.upper())
        self.assertEqual(translate.call_count, 2)
        serve.translate_book.cache_clear()

    def test_remote_argos_provider_is_never_used(self):
        package = types.ModuleType("argostranslate")
        package.__path__ = []
        translator = types.ModuleType("argostranslate.translate")
        translator.get_installed_languages = Mock()
        settings = types.ModuleType("argostranslate.settings")
        settings.ModelProvider = types.SimpleNamespace(OPENNMT="local")
        settings.model_provider = "remote"
        with patch.dict("sys.modules", {
            "argostranslate": package,
            "argostranslate.translate": translator,
            "argostranslate.settings": settings,
        }):
            with self.assertRaisesRegex(RuntimeError, "modelo local"):
                serve.translate_excerpt("A new test excerpt.")
        translator.get_installed_languages.assert_not_called()

    def test_extracts_only_the_requested_numbered_comment(self):
        status, _, body = self.request("/commentary-verse?book=test&chapter=1&verse=1")
        self.assertEqual(status, 200)
        entries = json.loads(body)["entries"]
        self.assertEqual(len(entries), 1)
        self.assertEqual(entries[0]["page"], 2)
        text = " ".join(entries[0]["paragraphs"])
        self.assertIn("First heading", text)
        self.assertIn("John 1:1", text)
        self.assertNotIn("Third heading", text)
        self.assertNotIn("Not a verse comment", text)
        self.assertEqual(json.loads(self.request("/commentary-verse?book=test&chapter=1&verse=2")[2])["entries"], [])
        self.assertEqual(self.request("/commentary-verse?book=test&chapter=1&verse=0")[0], 400)
        self.assertEqual(self.request("/commentary-verse?book=test&chapter=3&verse=1")[0], 404)

    def test_extracts_intro_page_and_checks_bounds(self):
        status, _, body = self.request("/commentary-page?book=test&page=1")
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(body)["text"], "INTRODUCTION")
        self.assertEqual(self.request("/commentary-page?book=test&page=0")[0], 400)
        self.assertEqual(self.request("/commentary-page?book=test&page=4")[0], 404)

    def test_volume_two_book_and_introduction_routes(self):
        self.assertEqual(self.request("/commentary-index?book=intro2")[0], 200)
        self.assertEqual(json.loads(self.request("/commentary-page?book=intro2&page=1")[2])["text"], "INTRODUCTION")
        self.assertEqual(self.request("/commentary-verse?book=intro2&chapter=1&verse=1")[0], 400)
        entries = json.loads(self.request("/commentary-verse?book=joshua&chapter=1&verse=1")[2])["entries"]
        self.assertIn("First heading", entries[0]["paragraphs"][0])

    def test_volume_three_book_and_introduction_routes(self):
        for intro in ("intro3a", "intro3b"):
            self.assertEqual(self.request(f"/commentary-index?book={intro}")[0], 200)
            self.assertEqual(json.loads(self.request(f"/commentary-page?book={intro}&page=1")[2])["text"], "INTRODUCTION")
            self.assertEqual(self.request(f"/commentary-verse?book={intro}&chapter=1&verse=1")[0], 400)
        entries = json.loads(self.request("/commentary-verse?book=job&chapter=1&verse=1")[2])["entries"]
        self.assertIn("First heading", entries[0]["paragraphs"][0])

    def test_volume_four_book_and_introduction_routes(self):
        self.assertEqual(self.request("/commentary-index?book=intro4")[0], 200)
        self.assertEqual(json.loads(self.request("/commentary-page?book=intro4&page=1")[2])["text"], "INTRODUCTION")
        self.assertEqual(self.request("/commentary-verse?book=intro4&chapter=1&verse=1")[0], 400)
        entries = json.loads(self.request("/commentary-verse?book=daniel&chapter=1&verse=1")[2])["entries"]
        self.assertIn("First heading", entries[0]["paragraphs"][0])

    def test_volume_five_books_and_introduction_routes(self):
        for intro in ("intro5a", "intro5b"):
            self.assertEqual(self.request(f"/commentary-index?book={intro}")[0], 200)
            self.assertEqual(json.loads(self.request(f"/commentary-page?book={intro}&page=1")[2])["text"], "INTRODUCTION")
            self.assertEqual(self.request(f"/commentary-verse?book={intro}&chapter=1&verse=1")[0], 400)
        for book in ("matthew", "john"):
            entries = json.loads(self.request(f"/commentary-verse?book={book}&chapter=1&verse=1")[2])["entries"]
            self.assertIn("First heading", entries[0]["paragraphs"][0])

    def test_volume_six_books_and_introduction_routes(self):
        for intro in ("intro6a", "intro6b", "intro6c"):
            self.assertEqual(self.request(f"/commentary-index?book={intro}")[0], 200)
            self.assertEqual(json.loads(self.request(f"/commentary-page?book={intro}&page=1")[2])["text"], "INTRODUCTION")
            self.assertEqual(self.request(f"/commentary-verse?book={intro}&chapter=1&verse=1")[0], 400)
        for book in ("acts", "ephesians"):
            entries = json.loads(self.request(f"/commentary-verse?book={book}&chapter=1&verse=1")[2])["entries"]
            self.assertIn("First heading", entries[0]["paragraphs"][0])

    def test_volume_seven_books_and_introduction_routes(self):
        for intro in ("intro7a", "intro7b"):
            self.assertEqual(self.request(f"/commentary-index?book={intro}")[0], 200)
            self.assertEqual(json.loads(self.request(f"/commentary-page?book={intro}&page=1")[2])["text"], "INTRODUCTION")
            self.assertEqual(self.request(f"/commentary-verse?book={intro}&chapter=1&verse=1")[0], 400)
        for book in ("philippians", "revelation"):
            entries = json.loads(self.request(f"/commentary-verse?book={book}&chapter=1&verse=1")[2])["entries"]
            self.assertIn("First heading", entries[0]["paragraphs"][0])

    def test_single_chapter_books_ignore_intro_and_separate_shared_pdf(self):
        document = pymupdf.open()
        page = document.new_page()
        page.insert_text((72, 72), "1. Title. Introduction.", fontname="tibi")
        page.insert_text((72, 100), "1. Elder. Second John.", fontname="tibi")
        page.insert_text((72, 130), "ELLEN G. WHITE COMMENTS", fontname="tibo")
        page.insert_text((72, 160), "1. Title. Third introduction.", fontname="tibi")
        page = document.new_page()
        page.insert_text((72, 72), "1. The elder. Third John.", fontname="tibi")
        page.insert_text((72, 100), "2. Beloved. Third verse two.", fontname="tibi")
        path = self.directory / "shared.pdf"
        document.save(path)
        document.close()
        with patch.dict(serve.COMMENTARY_FILES, {"2john": path.name, "3john": path.name}):
            for book, page_number, expected in (("2john", 1, "Second John"), ("3john", 2, "Third John")):
                index = json.loads(self.request(f"/commentary-index?book={book}")[2])
                verse = json.loads(self.request(f"/commentary-verse?book={book}&chapter=1&verse=1")[2])["entries"]
                self.assertEqual(index["chapters"], {"1": page_number})
                self.assertEqual(len(verse), 1)
                self.assertIn(expected, verse[0]["paragraphs"][0])
                self.assertNotIn("Introduction", verse[0]["paragraphs"][0])
            self.assertEqual(json.loads(self.request("/commentary-verse?book=2john&chapter=1&verse=2")[2])["entries"], [])

    def test_philemon_and_jude_single_chapter_and_source_typo(self):
        for book, heading in (("philemon", "1. Paul."), ("jude", "1. Jude.")):
            document = pymupdf.open()
            page = document.new_page()
            page.insert_text((72, 72), "1. Title. Introduction.", fontname="tibi")
            page.insert_text((72, 100), heading + " First comment.", fontname="tibi")
            if book == "philemon":
                page.insert_text((72, 130), "4. Always. Verse four.", fontname="tibi")
                for _ in range(6):
                    document.new_page()
                page = document.new_page()
                page.insert_text((72, 72), "4. Mind. Verse fourteen.", fontname="tibi")
            path = self.directory / (book + ".pdf")
            document.save(path)
            document.close()
            with patch.dict(serve.COMMENTARY_FILES, {book: path.name}):
                index = json.loads(self.request(f"/commentary-index?book={book}")[2])
                first = json.loads(self.request(f"/commentary-verse?book={book}&chapter=1&verse=1")[2])["entries"]
                self.assertEqual(index["chapters"], {"1": 1})
                self.assertIn(heading, first[0]["paragraphs"][0])
                if book == "philemon":
                    fourth = json.loads(self.request("/commentary-verse?book=philemon&chapter=1&verse=4")[2])["entries"]
                    fourteenth = json.loads(self.request("/commentary-verse?book=philemon&chapter=1&verse=14")[2])["entries"]
                    self.assertEqual(len(fourth), 1)
                    self.assertIn("Always", fourth[0]["paragraphs"][0])
                    self.assertIn("Mind", fourteenth[0]["paragraphs"][0])
                    self.assertIn("Filemom 1:14", fourteenth[0]["source_note"])

    def test_first_john_misspelled_chapter_heading(self):
        document = pymupdf.open()
        page = document.new_page()
        page.insert_text((72, 72), "CHAPTER 1")
        page.insert_text((72, 100), "1. First chapter.", fontname="tibi")
        page.insert_text((72, 130), "CHATER 2")
        page.insert_text((72, 160), "1. Little children.", fontname="tibi")
        path = self.directory / "firstjohn.pdf"
        document.save(path)
        document.close()
        with patch.dict(serve.COMMENTARY_FILES, {"1john": path.name}):
            index = json.loads(self.request("/commentary-index?book=1john")[2])
            first = json.loads(self.request("/commentary-verse?book=1john&chapter=1&verse=1")[2])["entries"]
            second = json.loads(self.request("/commentary-verse?book=1john&chapter=2&verse=1")[2])["entries"]
        self.assertEqual(index["chapters"], {"1": 1, "2": 1})
        self.assertEqual(len(first), 1)
        self.assertIn("Little children", second[0]["paragraphs"][0])

    def test_known_second_corinthians_heading_typo_is_assigned_to_verse_14(self):
        name = "SdaBc-6 (47) 2 Corinthians.pdf"
        document = pymupdf.open()
        for _ in range(98):
            document.new_page()
        page = document.new_page()
        page.insert_text((72, 72), "CHAPTER 11")
        page.insert_text((72, 100), "1. Would to God.", fontname="tibi")
        page = document.new_page()
        page.insert_text((72, 72), "1. Satan.", fontname="tibi")
        page.insert_text((72, 100), "15. If his ministers.", fontname="tibi")
        path = self.directory / name
        document.save(path)
        document.close()
        with patch.dict(serve.COMMENTARY_FILES, {"2corinthians": name}):
            verse1 = json.loads(self.request("/commentary-verse?book=2corinthians&chapter=11&verse=1")[2])["entries"]
            verse14 = json.loads(self.request("/commentary-verse?book=2corinthians&chapter=11&verse=14")[2])["entries"]
        self.assertEqual(len(verse1), 1)
        self.assertIn("Would to God", verse1[0]["paragraphs"][0])
        self.assertIn("2 Coríntios 11:14", verse14[0]["source_note"])
        self.assertIn("Satan", verse14[0]["paragraphs"][0])

    def test_genesis_inline_chapter_reference_is_not_a_heading(self):
        name = "genesis.pdf"
        document = pymupdf.open()
        for _ in range(274):
            document.new_page()
        page = document.new_page()
        page.insert_text((72, 72), "CHAPTER 50")
        page.insert_text((72, 100), "17. Previous comment.", fontname="tibi")
        page = document.new_page()
        page.insert_text((72, 72), "chapter 23.")
        page.insert_text((72, 100), "18. His brethren also went.", fontname="tibi")
        path = self.directory / name
        document.save(path)
        document.close()
        with patch.dict(serve.COMMENTARY_FILES, {"genesis": name}):
            index = json.loads(self.request("/commentary-index?book=genesis")[2])
            previous = json.loads(self.request("/commentary-verse?book=genesis&chapter=50&verse=17")[2])["entries"]
            verse = json.loads(self.request("/commentary-verse?book=genesis&chapter=50&verse=18")[2])["entries"]
        self.assertEqual(index["chapters"], {"50": 275})
        self.assertIn("chapter 23.", " ".join(previous[0]["paragraphs"]))
        self.assertIn("His brethren", verse[0]["paragraphs"][0])

    def test_known_luke_heading_typo_is_assigned_to_verse_14(self):
        name = "SdaBc-5 (42) Luke.pdf"
        document = pymupdf.open()
        for _ in range(183):
            document.new_page()
        page = document.new_page()
        page.insert_text((72, 72), "CHAPTER 17")
        page.insert_text((72, 100), "4. Seven times.", fontname="tibi")
        page = document.new_page()
        page.insert_text((72, 72), "4. Shew yourselves.", fontname="tibi")
        page.insert_text((72, 100), "15. One of them.", fontname="tibi")
        path = self.directory / name
        document.save(path)
        document.close()
        with patch.dict(serve.COMMENTARY_FILES, {"luke": name}):
            verse4 = json.loads(self.request("/commentary-verse?book=luke&chapter=17&verse=4")[2])["entries"]
            verse14 = json.loads(self.request("/commentary-verse?book=luke&chapter=17&verse=14")[2])["entries"]
        self.assertEqual(len(verse4), 1)
        self.assertIn("Seven times", verse4[0]["paragraphs"][0])
        self.assertIn("Lucas 17:14", verse14[0]["source_note"])
        self.assertIn("Shew yourselves", verse14[0]["paragraphs"][0])

    def test_split_chapter_heading_in_jeremiah(self):
        document = pymupdf.open()
        page = document.new_page()
        page.insert_text((72, 72), "CHAPTER 50")
        page.insert_text((72, 100), "1. Previous chapter.", fontname="tibi")
        page.insert_text((72, 130), "C HAPTER 51")
        page.insert_text((72, 160), "1. Midst of them.", fontname="tibi")
        path = self.directory / "jeremiah.pdf"
        document.save(path)
        document.close()
        with patch.dict(serve.COMMENTARY_FILES, {"jeremiah": path.name}):
            index = json.loads(self.request("/commentary-index?book=jeremiah")[2])
            previous = json.loads(self.request("/commentary-verse?book=jeremiah&chapter=50&verse=1")[2])["entries"]
            verse = json.loads(self.request("/commentary-verse?book=jeremiah&chapter=51&verse=1")[2])["entries"]
        self.assertEqual(index["chapters"], {"50": 1, "51": 1})
        self.assertEqual(len(previous), 1)
        self.assertIn("Midst of them", verse[0]["paragraphs"][0])

    def test_obadiah_commentary_begins_after_introduction(self):
        document = pymupdf.open()
        page = document.new_page()
        page.insert_text((72, 72), "INTRODUCTION")
        page.insert_text((72, 100), "1. Title. Introduction.", fontname="tibi")
        page = document.new_page()
        page.insert_text((72, 72), "1. The vision. Commentary.", fontname="tibi")
        page.insert_text((72, 100), "2. I have made.", fontname="tibi")
        path = self.directory / "obadiah.pdf"
        document.save(path)
        document.close()
        with patch.dict(serve.COMMENTARY_FILES, {"obadiah": path.name}):
            index = json.loads(self.request("/commentary-index?book=obadiah")[2])
            first = json.loads(self.request("/commentary-verse?book=obadiah&chapter=1&verse=1")[2])["entries"]
            second = json.loads(self.request("/commentary-verse?book=obadiah&chapter=1&verse=2")[2])["entries"]
        self.assertEqual(index["chapters"], {"1": 2})
        self.assertEqual(len(first), 1)
        self.assertIn("The vision", first[0]["paragraphs"][0])
        self.assertNotIn("Introduction", first[0]["paragraphs"][0])
        self.assertIn("I have made", second[0]["paragraphs"][0])

    def test_chapter_heading_with_final_period(self):
        document = pymupdf.open()
        page = document.new_page()
        page.insert_text((72, 72), "CHAPTER 10.")
        page.insert_text((72, 100), "1. A wise son.", fontname="tibi")
        path = self.directory / "proverbs.pdf"
        document.save(path)
        document.close()
        with patch.dict(serve.COMMENTARY_FILES, {"proverbs": path.name}):
            index = json.loads(self.request("/commentary-index?book=proverbs")[2])
            entries = json.loads(self.request("/commentary-verse?book=proverbs&chapter=10&verse=1")[2])["entries"]
        self.assertEqual(index["chapters"], {"10": 1})
        self.assertIn("A wise son", entries[0]["paragraphs"][0])

    def test_psalm_headings_and_duplicate_source_section(self):
        document = pymupdf.open()
        for _ in range(137):
            document.new_page()
        page = document.new_page()
        page.insert_text((72, 72), "PSALM 52")
        page.insert_text((72, 100), "1. Psalm fifty-two.", fontname="tibi")
        page = document.new_page()
        page.insert_text((72, 72), "PSALM 53")
        page = document.new_page()
        page.insert_text((72, 72), "1. Duplicated Psalm fifty-two.", fontname="tibi")
        page.insert_text((72, 100), "PSALM 53")
        page.insert_text((72, 130), "1. Psalm fifty-three.", fontname="tibi")
        page = document.new_page()
        page.insert_text((72, 72), "PSALM 129INTRODUCTION. Psalm one hundred twenty-nine.")
        page.insert_text((72, 100), "1. Many.", fontname="tibi")
        path = self.directory / "psalms.pdf"
        document.save(path)
        document.close()
        with patch.dict(serve.COMMENTARY_FILES, {"psalms": path.name}):
            index = json.loads(self.request("/commentary-index?book=psalms")[2])
            verse52 = json.loads(self.request("/commentary-verse?book=psalms&chapter=52&verse=1")[2])["entries"]
            verse53 = json.loads(self.request("/commentary-verse?book=psalms&chapter=53&verse=1")[2])["entries"]
            verse129 = json.loads(self.request("/commentary-verse?book=psalms&chapter=129&verse=1")[2])["entries"]
        self.assertEqual(index["chapters"], {"52": 138, "53": 140, "129": 141})
        self.assertEqual(len(verse52), 1)
        self.assertEqual(len(verse53), 1)
        self.assertIn("Psalm fifty-three", verse53[0]["paragraphs"][0])
        self.assertIn("Many", verse129[0]["paragraphs"][0])

    def test_pdf_and_byte_ranges(self):
        pdf = (self.directory / "test.pdf").read_bytes()
        status, headers, body = self.request("/commentary-pdf?book=test")
        self.assertEqual((status, body), (200, pdf))
        self.assertEqual(headers["Content-Type"], "application/pdf")
        status, headers, body = self.request("/commentary-pdf?book=test", {"Range": "bytes=3-9"})
        self.assertEqual((status, body), (206, pdf[3:10]))
        self.assertEqual(headers["Content-Range"], f"bytes 3-9/{len(pdf)}")
        self.assertEqual(self.request("/commentary-pdf?book=test", {"Range": "bytes=-5"})[2], pdf[-5:])
        self.assertEqual(self.request("/commentary-pdf?book=test", {"Range": f"bytes={len(pdf)}-"})[0], 416)

    def test_known_exodus_heading_typo_is_not_assigned_to_verse_13(self):
        name = "SdaBc-1 (02) Exodus.pdf"
        document = pymupdf.open()
        for _ in range(22):
            document.new_page()
        page = document.new_page()
        page.insert_text((72, 72), "CHAPTER 4")
        page.insert_text((72, 100), "13. It became a serpent.", fontname="tibi")
        page.insert_text((72, 130), "13. Send another.", fontname="tibi")
        path = self.directory / name
        document.save(path)
        document.close()
        with patch.dict(serve.COMMENTARY_FILES, {"exodus": name}):
            verse3 = json.loads(self.request("/commentary-verse?book=exodus&chapter=4&verse=3")[2])["entries"]
            verse13 = json.loads(self.request("/commentary-verse?book=exodus&chapter=4&verse=13")[2])["entries"]
        self.assertIn("Êxodo 4:3", verse3[0]["source_note"])
        self.assertIn("It became a serpent", verse3[0]["paragraphs"][0])
        self.assertEqual(len(verse13), 1)
        self.assertIn("Send another", verse13[0]["paragraphs"][0])

    def test_known_second_kings_heading_typo_is_assigned_to_verse_13(self):
        name = "SdaBc-2 (12) 2-Kings.pdf"
        document = pymupdf.open()
        for _ in range(129):
            document.new_page()
        page = document.new_page()
        page.insert_text((72, 72), "CHAPTER 24")
        page.insert_text((72, 100), "3. Original verse three.", fontname="tibi")
        page = document.new_page()
        page.insert_text((72, 72), "3. All the treasures.", fontname="tibi")
        page.insert_text((72, 100), "14. All Jerusalem.", fontname="tibi")
        path = self.directory / name
        document.save(path)
        document.close()
        with patch.dict(serve.COMMENTARY_FILES, {"2kings": name}):
            verse3 = json.loads(self.request("/commentary-verse?book=2kings&chapter=24&verse=3")[2])["entries"]
            verse13 = json.loads(self.request("/commentary-verse?book=2kings&chapter=24&verse=13")[2])["entries"]
        self.assertEqual(len(verse3), 1)
        self.assertIn("Original verse three", verse3[0]["paragraphs"][0])
        self.assertIn("2 Reis 24:13", verse13[0]["source_note"])
        self.assertIn("All the treasures", verse13[0]["paragraphs"][0])


class CommentaryExportTests(unittest.TestCase):
    def test_export_preserves_comments_and_full_pages(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "test.pdf"
            document = pymupdf.open()
            page = document.new_page()
            page.insert_text((72, 72), "CHAPTER 1")
            page.insert_text((72, 100), "1. First heading.", fontname="tibi")
            page.insert_text((72, 130), "Commentary citing John 1:1.")
            page.insert_text((72, 160), "ELLEN G. WHITE COMMENTS", fontname="tibo")
            page.insert_text((72, 190), "Reference list.")
            document.new_page()
            document.save(path)
            document.close()
            data = build_commentary_data.export_document("test", path)
            output = Path(directory) / "test.json"
            build_commentary_data.write_document(output, data)
            restored = json.loads(output.read_text(encoding="utf-8"))
            self.assertEqual(restored["index"]["chapters"], {"1": 1})
            self.assertIn("John 1:1", " ".join(restored["entries"]["1"]["1"][0]["paragraphs"]))
            self.assertIn("Reference list", restored["pages"][0])
            self.assertEqual(restored["pages"][1], "")

    def test_export_rejects_missing_chapter_comments(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "test.pdf"
            document = pymupdf.open()
            document.new_page().insert_text((72, 72), "CHAPTER 1")
            document.save(path)
            document.close()
            with self.assertRaisesRegex(ValueError, "Missing chapter"):
                build_commentary_data.export_document("test", path)


if __name__ == "__main__":
    unittest.main()
