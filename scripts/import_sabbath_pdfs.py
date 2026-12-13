"""Extract 1990-1999 Sabbath School PDFs into JSON-ready quarter objects."""
import json
import re
import sys
from pathlib import Path
import pymupdf

FILENAME_RE = re.compile(r"^SS(19[89]\d)(01|04|07|10)01-0([1-4])\.pdf$", re.IGNORECASE)
QUARTER_LETTER = {"1": "a", "2": "b", "3": "c", "4": "d"}
LESSON_RE = re.compile(r"(?m)^Lesson\s+(1[0-3]|[1-9])\b([^\n]*)")


def clean_line(text: str) -> str:
    text = text.replace("\u00a0", " ").replace("\ufffd", "").replace("\t", " ")
    return re.sub(r" {2,}", " ", text).strip()


def extract_quarter(pdf_path: Path) -> dict:
    match = FILENAME_RE.match(pdf_path.name)
    if not match:
        raise ValueError(f"Nome de PDF inesperado: {pdf_path.name}")
    year = int(match.group(1))
    q_num = match.group(3)
    code = f"{year % 100:02d}{QUARTER_LETTER[q_num]}"
    book_id = f"sabbath-{code}"

    lines = []
    sections = []
    seen_lessons = set()
    next_expected = 1

    with pymupdf.open(pdf_path) as doc:
        for page_index, page in enumerate(doc):
            raw = page.get_text("text")
            page_lines = [clean_line(line) for line in raw.splitlines()]
            page_lines = [line for line in page_lines if line]
            if not page_lines:
                continue

            if not sections and page_index == 0:
                sections.append({"title": "Introdução e Índice", "start": len(lines)})

            lesson_match = LESSON_RE.search("\n".join(page_lines))
            if lesson_match:
                num = int(lesson_match.group(1))
                if num == next_expected or (num not in seen_lessons and num > next_expected and num <= 13):
                    seen_lessons.add(num)
                    next_expected = num + 1
                    extra = lesson_match.group(2).strip(" :.-—")
                    sec_title = f"Lesson {num}" + (f" — {extra}" if extra else "")
                    sections.append({"title": sec_title, "start": len(lines)})

            lines.extend(page_lines)

    if not sections:
        sections.append({"title": "Conteúdo", "start": 0})

    title = f"{year} T{q_num} — Lições da Escola Sabatina (PDF)"
    return {
        "version": 1,
        "id": book_id,
        "title": title,
        "language": "eng",
        "quarter": code,
        "lines": lines,
        "sections": sections,
    }


def main():
    if len(sys.argv) < 3:
        raise SystemExit("Uso: python import_sabbath_pdfs.py <saida.json> <pdf1> [pdf2 ...]")
    out_path = Path(sys.argv[1])
    books = [extract_quarter(Path(p)) for p in sys.argv[2:]]
    out_path.write_text(json.dumps(books, ensure_ascii=False), encoding="utf-8")
    print(f"Extraídos {len(books)} trimestres PDF para {out_path}")


if __name__ == "__main__":
    main()
