"""Import Andrews Bible Commentary photos into commentary-andrews/*.json.

Produces per-book JSON files matching the SDA Commentary schema:
  {
    "version": 1,
    "index": { "pages": N, "chapters": { "1": 1, ... } },
    "entries": { "1": { "1": [{ "page": 1, "paragraphs": [...] }] } },
    "pages": [...]
  }

Uses RapidOCR for running headers and combines RapidOCR with Tesseract for
body text. If RapidOCR is unavailable, OCR falls back to Tesseract.
"""
from __future__ import annotations

import argparse
import concurrent.futures
import json
import os
import re
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageOps
import pytesseract

try:
    from rapidocr_onnxruntime import RapidOCR
except ImportError:
    RapidOCR = None

DEFAULT_TESSERACT = r"C:\Program Files\Tesseract-OCR\tesseract.exe"
if os.path.exists(DEFAULT_TESSERACT):
    pytesseract.pytesseract.tesseract_cmd = DEFAULT_TESSERACT

OCR_CACHE_VERSION = 4
_RAPID_OCR = None

OT_BOOKS = [
    ("genesis", ["GENESIS"]),
    ("exodus", ["EXODUS"]),
    ("leviticus", ["LEVITICUS"]),
    ("numbers", ["NUMBERS"]),
    ("deuteronomy", ["DEUTERONOMY"]),
    ("joshua", ["JOSHUA"]),
    ("judges", ["JUDGES"]),
    ("ruth", ["RUTH"]),
    ("1samuel", ["1 SAMUEL", "1SAMUEL", "I SAMUEL"]),
    ("2samuel", ["2 SAMUEL", "2SAMUEL", "II SAMUEL"]),
    ("1kings", ["1 KINGS", "1KINGS", "I KINGS"]),
    ("2kings", ["2 KINGS", "2KINGS", "II KINGS"]),
    ("1chronicles", ["1 CHRONICLES", "1CHRONICLES", "I CHRONICLES"]),
    ("2chronicles", ["2 CHRONICLES", "2CHRONICLES", "II CHRONICLES"]),
    ("ezra", ["EZRA"]),
    ("nehemiah", ["NEHEMIAH"]),
    ("esther", ["ESTHER"]),
    ("job", ["JOB"]),
    ("psalms", ["PSALMS", "PSALM"]),
    ("proverbs", ["PROVERBS"]),
    ("ecclesiastes", ["ECCLESIASTES"]),
    ("songofsolomon", ["SONG OF SOLOMON", "SONG OF SONGS"]),
    ("isaiah", ["ISAIAH"]),
    ("jeremiah", ["JEREMIAH"]),
    ("lamentations", ["LAMENTATIONS"]),
    ("ezekiel", ["EZEKIEL"]),
    ("daniel", ["DANIEL"]),
    ("hosea", ["HOSEA"]),
    ("joel", ["JOEL"]),
    ("amos", ["AMOS"]),
    ("obadiah", ["OBADIAH"]),
    ("jonah", ["JONAH"]),
    ("micah", ["MICAH"]),
    ("nahum", ["NAHUM"]),
    ("habakkuk", ["HABAKKUK"]),
    ("zephaniah", ["ZEPHANIAH"]),
    ("haggai", ["HAGGAI"]),
    ("zechariah", ["ZECHARIAH"]),
    ("malachi", ["MALACHI"]),
]

BOOK_ORDER = {book_id: idx for idx, (book_id, _) in enumerate(OT_BOOKS)}

HEADER_BOOK_PATTERNS = [
    (book_id, re.compile(r"\b(" + "|".join(re.escape(a) for a in aliases) + r")\b"))
    for book_id, aliases in OT_BOOKS
]

VERSE_RANGE_RE = re.compile(
    r"(?m)^\s*(?:[|>•~*]+\s*)?(\d{1,3})\s*[:.]\s*(\d{1,3})(?:\s*[-–—=]\s*(?:(\d{1,3})\s*[:.]\s*)?(\d{1,3}))?\.?(?=\s|[A-Z]|$)"
)


def prepare_tesseract_image(rgb_crop: np.ndarray) -> np.ndarray:
    return cv2.cvtColor(rgb_crop, cv2.COLOR_RGB2GRAY)


def ocr_column_tesseract(rgb_crop: np.ndarray) -> str:
    gray = prepare_tesseract_image(rgb_crop)
    text = pytesseract.image_to_string(gray, lang="eng", config="--psm 6")
    return text.strip()


def _verse_anchor(text: str) -> bool:
    match = VERSE_RANGE_RE.match(text)
    if not match:
        return False
    chapter = int(match.group(1))
    chapter_end = int(match.group(3)) if match.group(3) else chapter
    return chapter_end == chapter


def _tesseract_lines(rgb_crop: np.ndarray) -> list[tuple[float, float, float, str, float]]:
    gray = prepare_tesseract_image(rgb_crop)
    data = pytesseract.image_to_data(
        gray, lang="eng", config="--psm 6", output_type=pytesseract.Output.DICT
    )
    grouped: dict[tuple[int, int, int], dict] = {}
    for idx, token in enumerate(data["text"]):
        if not token.strip() or data["conf"][idx] == "-1":
            continue
        key = (data["block_num"][idx], data["par_num"][idx], data["line_num"][idx])
        line = grouped.setdefault(
            key,
            {
                "top": int(data["top"][idx]),
                "bottom": 0,
                "left": int(data["left"][idx]),
                "right": 0,
                "tokens": [],
                "conf": [],
            },
        )
        line["top"] = min(line["top"], int(data["top"][idx]))
        line["bottom"] = max(line["bottom"], int(data["top"][idx]) + int(data["height"][idx]))
        line["left"] = min(line["left"], int(data["left"][idx]))
        line["right"] = max(
            line["right"], int(data["left"][idx]) + int(data["width"][idx])
        )
        line["tokens"].append((int(data["left"][idx]), token))
        line["conf"].append(float(data["conf"][idx]))

    lines = []
    for line in grouped.values():
        text = " ".join(token for _, token in sorted(line["tokens"]))
        confidence = sum(line["conf"]) / len(line["conf"]) / 100
        if not _verse_anchor(text) and re.match(
            r"^\s*\d{1,3}\s*[-–—=]\s*\d{1,3}\b", text
        ):
            y0 = max(0, line["top"] - 12)
            y1 = min(gray.shape[0], line["bottom"] + 12)
            x0 = max(0, line["left"] - 12)
            x1 = min(gray.shape[1], line["right"] + 12)
            region = gray[y0:y1, x0:x1]
            if region.size:
                enlarged = cv2.resize(
                    region, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC
                )
                refined = pytesseract.image_to_string(
                    enlarged, lang="eng", config="--psm 6"
                )
                anchor = next(
                    (candidate.strip() for candidate in refined.splitlines()
                     if _verse_anchor(candidate)),
                    None,
                )
                if anchor:
                    text = anchor
                    confidence = max(confidence, 0.7)

        if confidence < 0.45 and not _verse_anchor(text):
            continue
        if not re.search(r"[A-Za-z]{3}", text) and not _verse_anchor(text):
            continue
        lines.append(
            (line["top"], line["bottom"], line["left"], text, confidence)
        )
    return lines


def ocr_column(rgb_crop: np.ndarray, merge_tesseract: bool = True) -> str:
    global _RAPID_OCR
    if RapidOCR is None:
        return ocr_column_tesseract(rgb_crop)
    if _RAPID_OCR is None:
        _RAPID_OCR = RapidOCR()

    detections, _ = _RAPID_OCR(rgb_crop)
    lines: list[tuple[float, float, float, str, float]] = []
    for box, text, confidence in detections or []:
        text = text.strip()
        if not text:
            continue
        top = min(point[1] for point in box)
        bottom = max(point[1] for point in box)
        left = min(point[0] for point in box)
        lines.append((top, bottom, left, text, float(confidence)))

    if merge_tesseract:
        for candidate in _tesseract_lines(rgb_crop):
            top, bottom, left, text, confidence = candidate
            match = next(
                (
                    idx for idx, rapid_line in enumerate(lines)
                    if abs((rapid_line[0] + rapid_line[1]) / 2 - (top + bottom) / 2)
                    < max(18, min(rapid_line[1] - rapid_line[0], bottom - top) * 0.8)
                ),
                None,
            )
            if match is not None:
                rapid_line = lines[match]
                if _verse_anchor(text) and not _verse_anchor(rapid_line[3]):
                    lines.append(candidate)
                elif confidence >= 0.9 and rapid_line[4] < 0.8:
                    lines[match] = candidate
                continue
            lines.append(candidate)

    lines.sort(key=lambda line: (line[0], line[2]))
    if not lines:
        return ""

    heights = sorted(bottom - top for top, bottom, _, _, _ in lines)
    line_height = heights[len(heights) // 2]
    output = []
    previous_bottom = None
    for top, bottom, _, text, _ in lines:
        if previous_bottom is not None and top - previous_bottom > line_height * 1.7:
            output.append("")
        output.append(text)
        previous_bottom = bottom
    return "\n".join(output)


def ocr_spread(image_path: Path) -> list[str]:
    im = ImageOps.exif_transpose(Image.open(image_path)).rotate(90, expand=True)
    arr = np.array(im.convert("RGB"))
    h, w, _ = arr.shape
    pages_out: list[str] = []
    # Each page has two printed columns; these splits follow the visible gutters.
    for px0, px_split, px1 in [(0.03, 0.335, 0.495), (0.50, 0.71, 0.97)]:
        x0, x1 = int(w * px0), int(w * px1)
        x_split = int(w * px_split)
        y_hdr0, y_hdr1 = int(h * 0.10), int(h * 0.16)
        y_body0, y_body1 = int(h * 0.16), int(h * 0.98)
        header = ocr_column(arr[y_hdr0:y_hdr1, x0:x1], merge_tesseract=False)
        col1 = ocr_column(arr[y_body0:y_body1, x0:x_split])
        col2 = ocr_column(arr[y_body0:y_body1, x_split:x1])
        pages_out.append("\n".join(part for part in (header, col1, col2) if part).strip())
    return pages_out


def _process_one(args: tuple[str, str]) -> tuple[str, list[str]]:
    img_str, cache_str = args
    img_path = Path(img_str)
    cache_path = Path(cache_str)
    if cache_path.exists():
        data = json.loads(cache_path.read_text(encoding="utf-8"))
        if (
            isinstance(data, dict)
            and data.get("ocr_version") == OCR_CACHE_VERSION
            and isinstance(data.get("pages"), list)
            and len(data["pages"]) == 2
        ):
            return img_path.name, data["pages"]
    pages = ocr_spread(img_path)
    cache_path.parent.mkdir(parents=True, exist_ok=True)
    cache_path.write_text(
        json.dumps(
            {"ocr_version": OCR_CACHE_VERSION, "image": img_path.name, "pages": pages},
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )
    return img_path.name, pages


def detect_book(page_text: str, current_book: str) -> str:
    head = "\n".join(page_text.splitlines()[:4])
    head = re.sub(r"(?<=[A-Z])(?=\d)|(?<=\d)(?=[A-Z])", " ", head)
    cur_order = BOOK_ORDER.get(current_book, -1)
    # Match ALL-CAPS running header in top lines, advancing at most +2 books at a time
    for book_id, pat in HEADER_BOOK_PATTERNS:
        if pat.search(head):
            order = BOOK_ORDER[book_id]
            if cur_order == -1 and order == 0:
                return book_id
            if cur_order <= order <= cur_order + 2:
                return book_id
    # Fallback: standalone ALL-CAPS book title line (introduction page of a new book)
    head_wide = "\n".join(page_text.splitlines()[:12])
    for book_id, pat in HEADER_BOOK_PATTERNS:
        order = BOOK_ORDER[book_id]
        if cur_order < order <= cur_order + 2 and re.search(rf"(?m)^[^\n]{{0,6}}{pat.pattern}[^\n]{{0,6}}$", head_wide):
            return book_id
    return current_book


def clean_paragraphs(text: str) -> list[str]:
    lines = [ln.strip() for ln in text.splitlines()]
    paras: list[str] = []
    buf: list[str] = []
    for ln in lines:
        if not ln:
            if buf:
                paras.append(" ".join(buf))
                buf = []
        else:
            if buf and buf[-1].endswith("-") and len(buf[-1]) > 2:
                buf[-1] = buf[-1][:-1] + ln
            else:
                buf.append(ln)
    if buf:
        paras.append(" ".join(buf))
    return [p for p in paras if len(p) > 2]


def build_book_doc(book_id: str, pages: list[str]) -> dict:
    if book_id == "intro":
        return {
            "version": 1,
            "index": {"pages": len(pages), "chapters": {}},
            "entries": {},
            "pages": pages,
        }
    entries: dict[str, dict[str, list[dict]]] = {}
    chapters_index: dict[str, int] = {}
    for page_num, page_text in enumerate(pages, start=1):
        lines = page_text.splitlines()
        body = "\n".join(lines[1:]) if len(lines) > 1 else page_text
        matches = list(VERSE_RANGE_RE.finditer(body))
        if not matches:
            continue
        for idx, m in enumerate(matches):
            ch = int(m.group(1))
            v_start = int(m.group(2))
            ch_end = int(m.group(3)) if m.group(3) else ch
            v_end = int(m.group(4)) if m.group(4) else v_start
            if ch < 1 or ch > 150 or v_start < 1 or v_start > 176:
                continue
            if ch_end != ch:
                continue
            start_pos = m.end()
            end_pos = matches[idx + 1].start() if idx + 1 < len(matches) else len(body)
            segment = body[start_pos:end_pos].strip()
            paragraphs = clean_paragraphs(segment)
            if not paragraphs:
                continue
            ch_key = str(ch)
            chapters_index.setdefault(ch_key, page_num)
            ch_dict = entries.setdefault(ch_key, {})
            # Attach to starting verse and range if within same chapter
            limit = min(v_end, v_start + 15) if v_end >= v_start else v_start
            for v in range(v_start, limit + 1):
                ch_dict.setdefault(str(v), []).append({"page": page_num, "paragraphs": paragraphs})
    return {
        "version": 1,
        "index": {"pages": len(pages), "chapters": chapters_index},
        "entries": entries,
        "pages": pages,
    }


def apply_manual_corrections(doc: dict, corrections: dict) -> None:
    for chapter, verses in corrections.items():
        chapter_entries = doc["entries"].setdefault(chapter, {})
        for verse, entry in verses.items():
            chapter_entries[verse] = [entry]
        page_numbers = [
            entry["page"]
            for entries in chapter_entries.values()
            for entry in entries
        ]
        if page_numbers:
            doc["index"]["chapters"][chapter] = min(page_numbers)


def main() -> int:
    parser = argparse.ArgumentParser(description="Import Andrews Bible Commentary images.")
    parser.add_argument("--input-dir", default=r"C:\Users\apspo\Downloads\Camera")
    parser.add_argument("--glob", default="20261207_*.jpg")
    parser.add_argument("--output-dir", default=str(Path(__file__).resolve().parent.parent / "data" / "commentary-andrews"))
    parser.add_argument("--workers", type=int, default=max(1, min(8, (os.cpu_count() or 4))))
    parser.add_argument("--limit", type=int, default=0, help="Optional limit on number of images (for testing)")
    args = parser.parse_args()

    published_dir = Path(__file__).resolve().parent.parent / "data" / "commentary-andrews"
    if Path(args.output_dir).resolve() == published_dir.resolve():
        parser.error(
            "Unreviewed OCR cannot be written to the published Andrews directory; "
            "use --output-dir to select a separate staging directory."
        )

    input_dir = Path(args.input_dir)
    images = sorted(input_dir.glob(args.glob))
    if args.limit > 0:
        images = images[: args.limit]
    if not images:
        print(f"No images found in {input_dir} matching {args.glob}", file=sys.stderr)
        return 1

    output_dir = Path(args.output_dir)
    cache_dir = output_dir / ".ocr_cache"
    output_dir.mkdir(parents=True, exist_ok=True)
    corrections_path = output_dir / "manual_corrections.json"
    manual_corrections = (
        json.loads(corrections_path.read_text(encoding="utf-8"))
        if corrections_path.exists()
        else {}
    )

    tasks = [(str(p), str(cache_dir / f"{p.stem}.json")) for p in images]
    engine_name = "RapidOCR" if RapidOCR is not None else "Tesseract fallback"
    print(
        f"Processing {len(tasks)} spread images with {args.workers} workers "
        f"using {engine_name}...",
        flush=True,
    )

    spreads: list[tuple[str, list[str]]] = [("", [])] * len(tasks)
    if args.workers <= 1:
        for i, t in enumerate(tasks):
            spreads[i] = _process_one(t)
            if (i + 1) % 25 == 0 or i + 1 == len(tasks):
                print(f"  OCR {i + 1}/{len(tasks)}", flush=True)
    else:
        with concurrent.futures.ProcessPoolExecutor(max_workers=args.workers) as pool:
            futures = {pool.submit(_process_one, t): i for i, t in enumerate(tasks)}
            done = 0
            for fut in concurrent.futures.as_completed(futures):
                idx = futures[fut]
                spreads[idx] = fut.result()
                done += 1
                if done % 50 == 0 or done == len(tasks):
                    print(f"  OCR {done}/{len(tasks)}", flush=True)

    books_pages: dict[str, list[str]] = {}
    current_book = "intro"
    for _, two_pages in spreads:
        for page_text in two_pages:
            current_book = detect_book(page_text, current_book)
            books_pages.setdefault(current_book, []).append(page_text or " ")

    available_books: list[str] = []
    for book_id, pages in books_pages.items():
        doc = build_book_doc(book_id, pages)
        apply_manual_corrections(doc, manual_corrections.get(book_id, {}))
        out_file = output_dir / f"{book_id}.json"
        out_file.write_text(json.dumps(doc, ensure_ascii=False), encoding="utf-8")
        available_books.append(book_id)
        print(f"Wrote {out_file.name}: {len(pages)} pages, {len(doc['index']['chapters'])} chapters", flush=True)

    (output_dir / "manifest.json").write_text(
        json.dumps({"version": 1, "books": available_books}, ensure_ascii=False),
        encoding="utf-8",
    )
    print(f"Done! Generated {len(available_books)} commentary documents in {output_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
