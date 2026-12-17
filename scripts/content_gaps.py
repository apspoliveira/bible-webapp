#!/usr/bin/env python3
"""How well the library covers each Bible verse: how many items cite it, by kind of source.

Reads data/study-books/**/*.json (each book, video or post keeps the references it cites) against
data/bible_pt.json. Prints the totals, the thinnest books and the books with least video/audio.

    .venv/bin/python scripts/content_gaps.py            # text
    .venv/bin/python scripts/content_gaps.py --json     # the same numbers as JSON
"""
import argparse
import collections
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BOOKS = ROOT / "data" / "study-books"
# folder under data/study-books -> kind of source shown in the app
KINDS = {
    "Vídeos e áudios": ["media/audioverse", "youtube", "media/podcasts", "media/3abn", "media/amara"],
    "Redes sociais": ["media/facebook", "media/instagram"],
    "Revistas": ["revistas"],
    "Espírito de Profecia": ["ellen-white"],
    "Escola Sabatina": ["escola-sabatina"],
    "Livros e outros": ["biblioteca", "livros", "literatura", "dissertacoes", "familia", "poesia", "musica"],
}
THIN = 5  # fewer items than this: a thin verse


def collect():
    """verse key 'book.chapter.verse' (chapter and verse from 1) -> Counter(kind), and items per folder."""
    kind_of = {folder: kind for kind, folders in KINDS.items() for folder in folders}
    verses, items = collections.defaultdict(collections.Counter), collections.Counter()
    for path in BOOKS.glob("**/*.json"):
        parts = path.relative_to(BOOKS).parts
        if len(parts) == 1:  # the catalogues, not books
            continue
        folder = parts[0] + ("/" + parts[1] if parts[0] == "media" else "")
        try:
            refs = json.loads(path.read_text(encoding="utf-8")).get("references")
        except (OSError, ValueError, AttributeError):
            continue
        if not isinstance(refs, dict):
            continue
        items[folder] += 1
        for key in refs:
            verses[key][kind_of.get(folder, folder)] += 1
    return verses, items


def report():
    verses, items = collect()
    bible = json.loads((ROOT / "data" / "bible_pt.json").read_text(encoding="utf-8"))
    total = covered = thin = no_media = 0
    per_book, per_kind = [], collections.Counter()
    for index, book in enumerate(bible):
        n = book_thin = book_no_media = 0
        for c, chapter in enumerate(book["chapters"], 1):
            for v in range(1, len(chapter) + 1):
                kinds = verses.get(f"{index}.{c}.{v}", {})
                n += 1
                book_thin += sum(kinds.values()) < THIN
                book_no_media += "Vídeos e áudios" not in kinds
                covered += bool(kinds)
                for kind in kinds:
                    per_kind[kind] += 1
        total += n
        thin += book_thin
        no_media += book_no_media
        per_book.append({"book": book["name"], "verses": n, "thin": book_thin, "noMedia": book_no_media})
    return {
        "verses": total, "withAnyItem": covered, "thin": thin, "withoutVideoAudio": no_media,
        "itemsByFolder": dict(items.most_common()), "versesByKind": dict(per_kind.most_common()),
        "thinnestBooks": sorted(per_book, key=lambda b: -b["thin"] / b["verses"])[:10],
        "leastVideoAudio": sorted(per_book, key=lambda b: -b["noMedia"] / b["verses"])[:10],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--json", action="store_true")
    data = report()
    if parser.parse_args().json:
        json.dump(data, sys.stdout, ensure_ascii=False, indent=1)
        return
    print(f"Versículos: {data['verses']}; com pelo menos um item: {data['withAnyItem']}; "
          f"com menos de {THIN} itens: {data['thin']}; sem vídeo nem áudio: {data['withoutVideoAudio']}")
    print("Versículos por tipo de fonte:", data["versesByKind"])
    for title, key, field in (("Livros mais finos", "thinnestBooks", "thin"), ("Livros com menos vídeo/áudio", "leastVideoAudio", "noMedia")):
        print(f"\n{title}:")
        for b in data[key]:
            print(f"  {b['book']:<28} {b[field]:>4} de {b['verses']:>4} versículos ({100 * b[field] // b['verses']} %)")


if __name__ == "__main__":
    main()
