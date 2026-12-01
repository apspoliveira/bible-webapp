"""Builds data/lxx_refs.js (window.LXX_VERSE_STRONGS) from the public-domain
CrossWire SWORD LXX module (Septuagint with Strong's numbers).

Maps OSIS book/chapter/verse entries in LXX.zip onto the canonical 39 Old
Testament books in data/bible_pt.js (0-based book, chapter, verse).

Run: python build_lxx_strongs.py
"""
import io
import json
import os
import re
import struct
import urllib.request
import zipfile
import zlib

URL = "https://crosswire.org/ftpmirror/pub/sword/packages/rawzip/LXX.zip"
DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")

OSIS_TO_BOOK_IDX = {
    "Gen": 0, "Exod": 1, "Lev": 2, "Num": 3, "Deut": 4, "Josh": 5, "Judg": 6,
    "Ruth": 7, "1Sam": 8, "2Sam": 9, "1Kgs": 10, "2Kgs": 11, "1Chr": 12,
    "2Chr": 13, "Ezra": 14, "Neh": 15, "Esth": 16, "Job": 17, "Ps": 18,
    "Prov": 19, "Eccl": 20, "Song": 21, "Isa": 22, "Jer": 23, "Lam": 24,
    "Ezek": 25, "Dan": 26, "Hos": 27, "Joel": 28, "Amos": 29, "Obad": 30,
    "Jonah": 31, "Mic": 32, "Nah": 33, "Hab": 34, "Zeph": 35, "Hag": 36,
    "Zech": 37, "Mal": 38,
}


def load_pt_ot_shape():
    txt = open(os.path.join(DATA, "bible_pt.js"), encoding="utf-8").read()
    books = json.loads(txt[txt.index("["):txt.rindex("]") + 1])
    return [[len(ch) for ch in b["chapters"]] for b in books[:39]]


def build():
    shape = load_pt_ot_shape()
    result = [
        [[[] for _ in range(vcount)] for vcount in ch_counts]
        for ch_counts in shape
    ]

    z = zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(URL, timeout=60).read()))
    bzs = z.read("modules/texts/ztext/lxx/ot.bzs")
    bzv = z.read("modules/texts/ztext/lxx/ot.bzv")
    bzz = z.read("modules/texts/ztext/lxx/ot.bzz")

    blocks = {}
    for idx in range(len(bzs) // 12):
        off, comp_sz, _ = struct.unpack("<III", bzs[idx * 12:idx * 12 + 12])
        if comp_sz > 0:
            blocks[idx] = zlib.decompress(bzz[off:off + comp_sz])

    cur_book = None
    cur_chap = 0
    cur_verse = 0
    filled = 0

    for i in range(len(bzv) // 10):
        blk, voff, vsz = struct.unpack("<IIH", bzv[i * 10:i * 10 + 10])
        if vsz == 0 or blk not in blocks:
            continue
        raw = blocks[blk][voff:voff + vsz].decode("utf-8", "replace")

        book_m = re.search(r'<div\s+osisID="([^"]+)"[^>]*type="book"', raw)
        if book_m:
            cur_book = OSIS_TO_BOOK_IDX.get(book_m.group(1))
            cur_chap = 0
            cur_verse = 0
            continue

        chap_m = re.search(r'<chapter\s+osisID="([^".]+)\.(\d+)"', raw)
        if chap_m:
            b_idx = OSIS_TO_BOOK_IDX.get(chap_m.group(1))
            if b_idx is not None:
                cur_book = b_idx
                cur_chap = int(chap_m.group(2))
                cur_verse = 0
            continue

        if cur_book is None or cur_chap < 1:
            continue

        cur_verse += 1
        if cur_chap <= len(result[cur_book]) and cur_verse <= len(result[cur_book][cur_chap - 1]):
            strongs = re.findall(r'strong:(G\d+)', raw)
            if strongs:
                result[cur_book][cur_chap - 1][cur_verse - 1] = strongs
                filled += 1

    out_path = os.path.join(DATA, "lxx_refs.js")
    with open(out_path, "w", encoding="utf-8") as f:
        f.write("window.LXX_VERSE_STRONGS = ")
        json.dump(result, f, separators=(",", ":"))
        f.write(";\n")
    print(f"Wrote {out_path} ({filled} OT verses with LXX Strong's)")


if __name__ == "__main__":
    build()
