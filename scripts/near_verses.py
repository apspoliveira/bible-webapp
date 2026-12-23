#!/usr/bin/env python3
"""Que versículos são citados perto um do outro, e em quantas obras: a base dos «Parecidos».

«Perto» = até NEAR palavras de distância no texto ou na transcrição (cerca de um parágrafo, ou um minuto de fala).
Contam-se obras diferentes, separadas em dois grupos:
  - fontes adventistas: livros de Ellen G. White, lições da Escola Sabatina e o Comentário Bíblico Adventista
    (o Comentário inteiro é uma só fonte);
  - obras da biblioteca: tudo o que está em data/study-books (livros, revistas, vídeos, áudios, publicações…).
Um parágrafo repetido em várias obras conta uma vez; uma linha que cita mais de MOST_CITED versículos é um índice.

  PYTHONPATH=scripts .venv/bin/python scripts/near_verses.py     -> data/models/near-verses.npz
Correr depois de importar conteúdos.
"""
import hashlib
import json
import re
from collections import defaultdict
from pathlib import Path

import numpy as np

from verse_ranking import BOOK_NAMES, CITATION

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
OUT = DATA / "models" / "near-verses.npz"
NEAR = 150
MOST_CITED = 12
ADVENTIST = ("ellen-white", "escola-sabatina")
REF = re.compile(r"(\d{1,2})\.(\d{1,3})\.(\d{1,3})")


def code(book, chapter, verse):
    return book * 1_000_000 + chapter * 1000 + verse


class Index:
    """Citações em linha: posição (em palavras), obra e versículo. Entre obras fica um intervalo maior que NEAR."""

    def __init__(self):
        self.pos, self.work, self.ref = [], [], []
        self.end = 0
        self.adventist = []

    def new_work(self, adventist):
        self.adventist.append(adventist)
        return len(self.adventist) - 1

    def segment(self, work, lines):
        """`lines` = [(texto, códigos citados)]: um texto seguido da obra."""
        at = self.end + NEAR + 1
        for text, refs in lines:
            for ref in refs:
                self.pos.append(at)
                self.work.append(work)
                self.ref.append(ref)
            at += len(text.split())
        self.end = at

    def save(self, path):
        np.savez_compressed(path, pos=np.array(self.pos, np.int64), work=np.array(self.work, np.int32),
                            ref=np.array(self.ref, np.int32), adventist=np.array(self.adventist, bool))


def near(data, ref):
    """{código do versículo: [fontes adventistas, obras]} que o citam perto de `ref`. `data` = o índice carregado."""
    pos, work, refs, adventist = data["pos"], data["work"], data["ref"], data["adventist"]
    here = np.flatnonzero(refs == ref)
    if not len(here):
        return {}
    first = np.searchsorted(pos, pos[here] - NEAR, "left")
    last = np.searchsorted(pos, pos[here] + NEAR, "right")
    around = np.unique(np.concatenate([np.arange(a, b) for a, b in zip(first, last)]))
    around = around[refs[around] != ref]
    # uma vez por obra e versículo
    pairs = np.unique(work[around].astype(np.int64) * 100_000_000 + refs[around])
    works, verses = np.divmod(pairs, 100_000_000)
    out = {}
    official = adventist[works]
    for column, chosen in ((0, verses[official]), (1, verses)):
        found, counts = np.unique(chosen, return_counts=True)
        for verse, count in zip(found.tolist(), counts.tolist()):
            out.setdefault(verse, [0, 0])[column] = count
    return out


def library(index):
    seen = set()
    base = DATA / "study-books"
    for path in sorted(base.rglob("*.json")):
        if path.parent == base or path.name.endswith(".cache.json"):
            continue
        try:
            book = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        if not isinstance(book, dict) or not isinstance(book.get("references"), dict) or not isinstance(book.get("lines"), list):
            continue
        by_line = defaultdict(set)
        for key, numbers in book["references"].items():
            m = REF.fullmatch(key)
            if m and isinstance(numbers, list):
                for n in numbers:
                    if isinstance(n, int):
                        by_line[n].add(code(*map(int, m.groups())))
        if not by_line:
            continue
        lines = []
        for n, text in enumerate(book["lines"]):
            text, refs = str(text), by_line.get(n, ())
            if len(refs) > MOST_CITED:
                refs = ()
            if refs:
                digest = hashlib.blake2b(text.encode("utf-8"), digest_size=8).digest()
                if digest in seen:
                    refs = ()
                seen.add(digest)
            lines.append((text, refs))
        index.segment(index.new_work(path.relative_to(base).parts[0] in ADVENTIST), lines)


def commentary(index):
    """Cada nota é um texto seguido: o seu versículo e os que cita perto."""
    bible = json.loads((DATA / "bible_pt.json").read_text(encoding="utf-8-sig"))
    script = (ROOT / "src" / "js" / "commentary-books.js").read_text(encoding="utf-8")
    ids = re.findall(r"'([0-9a-z]+)'", script[script.index("["):script.index("]")])
    work = index.new_work(True)
    for b, name in enumerate(ids[:len(bible)]):
        path = DATA / "commentary" / f"{name}.json"
        if not path.is_file():
            continue
        for chapter, verses in json.loads(path.read_text(encoding="utf-8")).get("entries", {}).items():
            for verse, parts in verses.items():
                if not (chapter.isdigit() and verse.isdigit()):
                    continue
                lines = [("", [code(b, int(chapter), int(verse))])]
                for text in (p for part in parts for p in part.get("paragraphs", [])):
                    cited = set()
                    for m in CITATION.finditer(text):
                        book = BOOK_NAMES.get(m.group(1).lower().replace(" ", ""))
                        c, first = int(m.group(2)), int(m.group(3))
                        end = int(m.group(4) or first)
                        if book is not None and 1 <= c <= len(bible[book]["chapters"]) and 0 <= end - first <= 5:
                            last = min(end, len(bible[book]["chapters"][c - 1]))
                            cited.update(code(book, c, v) for v in range(max(1, first), last + 1))
                    lines.append((text, cited if len(cited) <= MOST_CITED * 3 else ()))
                # a nota é sobre o seu versículo do princípio ao fim: conta como citado em cada parágrafo
                own = code(b, int(chapter), int(verse))
                index.segment(work, [(t, set(r) | {own}) for t, r in lines if r])


def main():
    index = Index()
    commentary(index)
    library(index)
    index.save(OUT)
    print(f"{len(index.adventist)} obras ({sum(index.adventist)} adventistas), {len(index.ref)} citações -> {OUT} ({OUT.stat().st_size / 1e6:.1f} MB)")


if __name__ == "__main__":
    main()
