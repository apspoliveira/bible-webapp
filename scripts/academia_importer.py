"""Sequential Academia import with persistent, per-document progress."""
import html.parser
import logging
import os
import subprocess
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

import import_academia_downloads as importer
import verse_filter

PROGRESS = importer.ROOT / "data" / "academia" / "import-progress-v2.json"
DOWNLOADS = importer.ROOT / "data" / "academia" / "downloads"
MAX_BYTES = 60 * 1024 * 1024
PAUSE = 15
LOG = logging.getLogger(__name__)


class Blocked(RuntimeError):
    pass


def valid_url(url):
    parsed = urllib.parse.urlsplit(url)
    return parsed.scheme == "https" and parsed.hostname in ("www.academia.edu", "academia.edu") \
        and parsed.port in (None, 443) and not parsed.username and not parsed.password


class SafeRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not valid_url(newurl) or "/login" in urllib.parse.urlsplit(newurl).path.lower():
            raise Blocked("A descarga requer autenticação ou saiu da Academia.edu.")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


class Links(html.parser.HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self.href = None
        self.text = []

    def handle_starttag(self, tag, attrs):
        if tag == "a":
            self.href = dict(attrs).get("href")
            self.text = []

    def handle_data(self, data):
        if self.href:
            self.text.append(data)

    def handle_endtag(self, tag):
        if tag == "a" and self.href:
            self.links.append((self.href, " ".join(self.text)))
            self.href = None


def fetch(url):
    if not valid_url(url):
        raise ValueError("Endereço da Academia inválido.")
    opener = urllib.request.build_opener(SafeRedirect())
    request = urllib.request.Request(url, headers={"User-Agent": "BibleStudyImporter/1.0"})
    try:
        with opener.open(request, timeout=30) as response:
            if "/login" in urllib.parse.urlsplit(response.url).path.lower():
                raise Blocked("A Academia pede início de sessão.")
            data = response.read(MAX_BYTES + 1)
            content_type = response.headers.get_content_type()
    except urllib.error.HTTPError as error:
        if error.code in (401, 403, 429):
            raise Blocked(f"A Academia recusou o acesso (HTTP {error.code}); importação parada.") from error
        raise
    if len(data) > MAX_BYTES:
        raise ValueError("O ficheiro excede o limite de 60 MB.")
    if data.startswith(b"%PDF-"):
        return data
    if content_type not in ("text/html", "application/xhtml+xml"):
        raise ValueError("A resposta não é um PDF.")
    page = data.decode("utf-8", "replace")
    if any(term in page.lower() for term in ("captcha", "verify you are human", "too many requests")):
        raise Blocked("A Academia pediu uma verificação ou limitou os pedidos.")
    links = Links()
    links.feed(page)
    candidates = [urllib.parse.urljoin(url, href) for href, label in links.links
                  if "download" in label.lower() and urllib.parse.urlsplit(href).path.lower().endswith(".pdf")]
    candidates = [candidate for candidate in candidates if valid_url(candidate)]
    if not candidates:
        raise Blocked("Não foi encontrada uma descarga pública direta; a página pode exigir sessão.")
    return fetch_pdf(candidates[0], opener)


def fetch_pdf(url, opener):
    try:
        with opener.open(urllib.request.Request(url, headers={"User-Agent": "BibleStudyImporter/1.0"}),
                         timeout=30) as response:
            data = response.read(MAX_BYTES + 1)
    except urllib.error.HTTPError as error:
        if error.code in (401, 403, 429):
            raise Blocked(f"A Academia recusou o acesso (HTTP {error.code}); importação parada.") from error
        raise
    if len(data) > MAX_BYTES:
        raise ValueError("O ficheiro excede o limite de 60 MB.")
    if not data.startswith(b"%PDF-"):
        raise Blocked("A ligação de descarga não devolveu um PDF; pode exigir sessão.")
    return data


class Runner:
    def __init__(self):
        self.lock = threading.RLock()
        self.stop_event = threading.Event()
        self.running = False
        self.message = ""
        self.current = ""

    def status(self):
        with self.lock:
            return {"running": self.running, "message": self.message, "current": self.current}

    def listing(self):
        documents = importer.read_json(importer.ACADEMIA_CATALOG, {"documents": []})["documents"]
        progress = importer.read_json(PROGRESS, {"documents": {}})["documents"]
        books = importer.read_json(importer.CATALOG, {"books": []})["books"]
        sources = {}
        for book in books:
            if book.get("source"):
                sources.setdefault(book["source"], []).append(book)
        rows = []
        for doc in documents:
            state = progress.get(str(doc["id"]))
            matches = sources.get(doc["url"], [])
            if not state and len(matches) == 1 and importer.norm(matches[0].get("title", "")) == importer.norm(doc["title"]):
                path = importer.book_path(matches[0]["id"], matches[0])
                if path.is_file() and importer.read_json(path, {}).get("references"):
                    state = {"status": "existing", "book": matches[0]["id"]}
            rows.append(dict(doc, progress=state))
        return {"documents": rows,
                "run": self.status()}

    def start(self, ids, mode, folder=""):
        if mode not in ("online", "local"):
            raise ValueError("Modo de importação inválido.")
        if not isinstance(ids, list) or not ids or not all(isinstance(i, str) and i.isdigit() for i in ids):
            raise ValueError("Selecione pelo menos um artigo válido.")
        if mode == "local" and (not folder.strip() or not Path(folder).expanduser().is_dir()):
            raise ValueError("A pasta indicada não existe.")
        documents = importer.read_json(importer.ACADEMIA_CATALOG, {"documents": []})["documents"]
        by_id = {str(doc["id"]): doc for doc in documents}
        if any(ident not in by_id for ident in ids):
            raise ValueError("Um artigo selecionado não pertence à lista.")
        with self.lock:
            if self.running:
                raise ValueError("Já há uma importação da Academia em curso.")
            self.running = True
            self.message = "A iniciar."
            self.current = ""
            self.stop_event.clear()
            threading.Thread(target=self._run, args=([by_id[i] for i in dict.fromkeys(ids)],
                                                     mode, folder, documents), daemon=True).start()
        return self.status()

    def stop(self):
        self.stop_event.set()
        return self.status()

    def _record(self, ident, result):
        progress = importer.read_json(PROGRESS, {"documents": {}})
        progress["documents"][str(ident)] = dict(result, updatedAt=time.time())
        importer.write_json(PROGRESS, progress)

    def _run(self, selected, mode, folder, documents):
        imported = 0
        try:
            local = {}
            if mode == "local":
                for path in Path(folder).expanduser().iterdir():
                    if path.is_file() and path.suffix.lower() in (".pdf", ".docx"):
                        _, match = importer.match_catalog(path, documents)
                        if match:
                            local.setdefault(str(match["id"]), []).append(path)
            for item in selected:
                if self.stop_event.is_set():
                    self.message = "Importação parada."
                    break
                ident = str(item["id"])
                with self.lock:
                    self.current = item["title"]
                    self.message = "A processar."
                try:
                    if mode == "local":
                        paths = local.get(ident, [])
                        if len(paths) != 1:
                            raise ValueError("Não há exatamente um ficheiro correspondente na pasta.")
                        path = paths[0]
                        result = importer.import_file(path, item)
                    else:
                        data = fetch(item["url"])
                        with tempfile.TemporaryDirectory(prefix="academia-") as tmp:
                            path = Path(tmp) / (ident + ".pdf")
                            path.write_bytes(data)
                            result = importer.import_file(path, item)
                            if result["status"] == "imported":
                                DOWNLOADS.mkdir(parents=True, exist_ok=True)
                                os.replace(path, DOWNLOADS / (ident + ".pdf"))
                    if result["status"] == "imported":
                        imported += 1
                    self._record(ident, result)
                except verse_filter.NoVerses:
                    importer.remember_no_verses(item, path)
                    self._record(ident, {"status": "no-verses"})
                except Blocked as error:
                    self._record(ident, {"status": "blocked", "error": str(error)})
                    self.message = str(error)
                    break
                except (OSError, ValueError, RuntimeError, subprocess.SubprocessError) as error:
                    LOG.exception("Falha ao importar artigo %s", ident)
                    self._record(ident, {"status": "error", "error": str(error)})
                if mode == "online" and self.stop_event.wait(PAUSE):
                    self.message = "Importação parada."
                    break
            else:
                self.message = "Importação terminada."
            if imported:
                self.current = ""
                self.message += " A atualizar o índice da biblioteca."
                subprocess.run(["python3", str(importer.ROOT / "scripts" / "build_theology_index.py")],
                               check=True, capture_output=True, text=True)
                self.message = self.message.replace(" A atualizar o índice da biblioteca.", " Índice atualizado.")
        except Exception as error:
            LOG.exception("Importação Academia interrompida")
            self.message = f"Importação interrompida: {error}"
        finally:
            with self.lock:
                self.current = ""
                self.running = False


RUNNER = Runner()
