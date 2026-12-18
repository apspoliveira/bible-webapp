"""Builds frontend/src/data/crencas-proof.ts: for each of the 28 Fundamental Beliefs, the Bible references the church gives for it
(the parenthesis that ends each belief on https://www.adventist.org/beliefs/), as numbers [book index, chapter, first verse, last verse];
first verse 0 means the whole chapter. The «Teologia» tab of the study panel uses it to say which beliefs cite the verse being studied.
The reference strings below were copied once from that page; the app itself never reads from the web.
    python scripts/build_belief_proofs.py"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROOFS = {
    1: "Ps. 119:105; Prov. 30:5, 6; Isa. 8:20; John 17:17; 1 Thess. 2:13; 2 Tim. 3:16, 17; Heb. 4:12; 2 Peter 1:20, 21",
    2: "Gen. 1:26; Deut. 6:4; Isa. 6:8; Matt. 28:19; John 3:16; 2 Cor. 1:21; 2 Cor. 13:14; Eph. 4:4-6; 1 Peter 1:2",
    3: "Gen. 1:1; Deut. 4:35; Ps. 110:1, 4; John 3:16; 14:9; 1 Cor. 15:28; 1 Tim. 1:17; 1 John 4:8; Rev. 4:11",
    4: "Isa. 53:4-6; Dan. 9:25-27; Luke 1:35; John 1:1-3, 14; 5:22; 10:30; 14:1–3, 9, 13; Rom. 6:23; 1 Cor. 15:3, 4; 2 Cor. 3:18; 5:17-19; Phil. 2:5–11; Col. 1:15-19; Heb. 2:9-18; 8:1, 2",
    5: "Gen. 1:1, 2; 2 Sam. 23:2; Ps. 51:11; Isa. 61:1; Luke 1:35;4:18; John 14:16-18, 26; 15:26; 16:7-13; Acts 1:8; 5:3; 10:38; Rom. 5:5; 1 Cor. 12:7-11; 2 Cor. 3:18; 2 Peter 1:21",
    6: "Gen. 1-2;5; 11; Exod. 20:8-11; Ps. 19:1–6; 33:6, 9; 104; Isa. 45:12, 18; Acts 17:24; Col. 1:16; Heb. 1:2; 11:3; Rev. 10:6; 14:7",
    7: "Gen. 1:26-28; 2:7; Ps. 8:4-8; Acts 17:24-28; Gen. 3; Ps. 51:5; Rom. 5:12-17; 2 Cor. 5:19, 20; Ps. 51:10; 1 John 4:7, 8, 11, 20; Gen. 2:15",
    8: "Rev. 12:4-9; Isa. 14:12-14; Eze. 28:12-18; Gen. 3; Rom. 1:19-32; 5:12-21; 8:19-22; Gen. 6-8; 2 Peter 3:6; 1 Cor. 4:9; Heb. 1:14",
    9: "John 3:16; Isa. 53; 1 Peter 2:21, 22; 1 Cor. 15:3, 4, 20-22; 2 Cor. 5:14, 15, 19-21; Rom. 1:4; 3:25; 4:25; 8:3, 4; 1 John 2:2; 4:10; Col. 2:15; Phil. 2:6-11",
    10: "2 Cor. 5:17-21; John 3:16; Gal. 1:4; 4:4-7; Titus 3:3-7; John 16:8; Gal. 3:13, 14; 1 Peter 2:21, 22; Rom. 10:17; Luke 17:5; Mark 9:23, 24; Eph. 2:5-10; Rom. 3:21-26; Col. 1:13, 14; Rom. 8:14-17; Gal. 3:26; John 3:3-8; 1 Peter 1:23; Rom. 12:2; Heb. 8:7-12; Eze. 36:25-27; 2 Peter 1:3, 4; Rom. 8:1-4; 5:6-10",
    11: "Ps 1:1, 2; 23:4; 77:11, 12; Col 1:13, 14; 2:6, 14, 15; Luke 10:17-20; Eph 5:19, 20; 6:12-18; 1 Thess 5:23; 2 Peter 2:9; 3:18; 2 Cor. 3:17, 18; Phil 3:7-14; 1 Thess 5:16-18; Matt 20:25-28; John 20:21; Gal 5:22-25; Rom 8:38, 39; 1 John 4:4; Heb 10:25",
    12: "Gen. 12:3; Acts 7:38; Eph. 4:11-15; 3:8-11; Matt. 28:19, 20; 16:13-20; 18:18; Eph. 2:19-22; 1:22, 23; 5:23-27; Col. 1:17, 18",
    13: "Rev. 12:17; 14:6-12; 18:1-4; 2 Cor. 5:10; Jude 3, 14; 1 Peter 1:16-19; 2 Peter 3:10-14; Rev. 21:1-14",
    14: "Rom. 12:4, 5; 1 Cor. 12:12-14; Matt. 28:19, 20; Ps. 133:1; 2 Cor. 5:16, 17; Acts 17:26, 27; Gal. 3:27, 29; Col. 3:10-15; Eph. 4:14-16; 4:1-6; John 17:20-23",
    15: "Rom. 6:1-6; Col. 2:12, 13; Acts 16:30-33; 22:16; 2:38; Matt. 28:19, 20",
    16: "1 Cor. 10:16, 17; 11:23-30; Matt. 26:17-30; Rev. 3:20; John 6:48-63; 13:1-17",
    17: "Rom. 12:4-8; 1 Cor. 12:9-11, 27, 28; Eph. 4:8, 11-16; Acts 6:1-7; 1 Tim. 3:1-13; 1 Peter 4:10, 11",
    18: "Joel 2:28, 29; Acts 2:14-21; Heb. 1:1-3; Rev. 12:17; 19:10",
    19: "Ex. 20:1-17; Ps. 40:7, 8; Matt. 22:36-40; Deut. 28:1-14; Matt. 5:17-20; Heb. 8:8-10; John 15:7-10; Eph. 2:8-10; 1 John 5:3; Rom. 8:3, 4; Ps. 19:7-14",
    20: "Gen. 2:1-3; Ex. 20:8-11; Luke 4:16; Isa. 56:5, 6; 58:13, 14; Matt. 12:1-12; Ex. 31:13-17; Eze. 20:12, 20; Deut. 5:12-15; Heb. 4:1-11; Lev. 23:32; Mark 1:32",
    21: "Gen. 1:26-28; 2:15; 1 Chron. 29:14; Haggai 1:3-11; Mal. 3:8-12; 1 Cor. 9:9-14; Matt. 23:23; 2 Cor. 8:1-15; Rom. 15:26, 27",
    22: "Rom. 12:1, 2; 1 John 2:6; Eph. 5:1-21; Phil. 4:8; 2 Cor. 10:5; 6:14-7:1; 1 Peter 3:1-4; 1 Cor. 6:19, 20; 10:31; Lev. 11:1-47; 3 John 2",
    23: "Gen. 2:18-25; Matt. 19:3-9; John 2:1-11; 2 Cor. 6:14; Eph. 5:21-33; Matt. 5:31, 32; Mark 10:11, 12; Luke 16:18; 1 Cor. 7:10, 11; Ex. 20:12; Eph. 6:1-4; Deut. 6:5-9; Prov. 22:6; Mal. 4:5, 6",
    24: "Heb. 8:1-5; 4:14-16; 9:11-28; 10:19-22; 1:3; 2:16, 17; Dan. 7:9-27; 8:13, 14; 9:24-27; Num. 14:34; Eze. 4:6; Lev. 16; Rev. 14:6, 7; 20:12; 14:12; 22:12",
    25: "Titus 2:13; Heb. 9:28; John 14:1-3; Acts 1:9-11; Matt. 24:14; Rev. 1:7; Matt. 24:43, 44; 1 Thess. 4:13-18; 1 Cor. 15:51-54; 2 Thess. 1:7-10; 2:8; Rev. 14:14-20; 19:11-21; Matt. 24; Mark 13; Luke 21; 2 Tim. 3:1-5; 1 Thess. 5:1-6",
    26: "Rom. 6:23; 1 Tim. 6:15, 16; Eccl. 9:5, 6; Ps. 146:3, 4; John 11:11-14; Col. 3:4; 1 Cor. 15:51-54; 1 Thess. 4:13-17; John 5:28, 29; Rev. 20:1-10",
    27: "Rev. 20; 1 Cor. 6:2, 3; Jer. 4:23-26; Rev. 21:1-5; Mal. 4:1; Eze. 28:18, 19",
    28: "2 Peter 3:13; Isa. 35; 65:17-25; Matt. 5:5; Rev. 21:1-7; 22:1-5; 11:15",
}
BOOKS = {'gen': 0, 'ex': 1, 'exod': 1, 'lev': 2, 'num': 3, 'deut': 4, 'josh': 5, 'judg': 6, 'ruth': 7, '1sam': 8, '2sam': 9, '1kings': 10, '2kings': 11,
         '1chron': 12, '2chron': 13, 'ezra': 14, 'neh': 15, 'esther': 16, 'job': 17, 'ps': 18, 'prov': 19, 'eccl': 20, 'song': 21, 'isa': 22, 'jer': 23,
         'lam': 24, 'eze': 25, 'ezek': 25, 'dan': 26, 'hos': 27, 'joel': 28, 'amos': 29, 'obad': 30, 'jon': 31, 'mic': 32, 'nah': 33, 'hab': 34,
         'zeph': 35, 'hag': 36, 'haggai': 36, 'zech': 37, 'mal': 38, 'matt': 39, 'mark': 40, 'luke': 41, 'john': 42, 'acts': 43, 'rom': 44, '1cor': 45,
         '2cor': 46, 'gal': 47, 'eph': 48, 'phil': 49, 'col': 50, '1thess': 51, '2thess': 52, '1tim': 53, '2tim': 54, 'titus': 55, 'philem': 56,
         'heb': 57, 'james': 58, '1peter': 59, '2peter': 60, '1john': 61, '2john': 62, '3john': 63, 'jude': 64, 'rev': 65}

def parse(text):
    out, book = [], None
    for tok in text.replace('\u2013', '-').split(';'):
        tok = tok.strip()
        m = re.match(r'^((?:[123]\s*)?[A-Za-z]+)\.?\s*(.*)$', tok)
        if m and not tok[0].isdigit() or (m and tok[0] in '123' and re.match(r'^[123]\s*[A-Za-z]', tok)):
            key = re.sub(r'\s+', '', m.group(1)).lower()
            if key not in BOOKS: raise SystemExit('unknown book: ' + tok)
            book, tok = BOOKS[key], m.group(2).strip()
        if book is None or not tok: continue
        if ':' not in tok:
            for part in re.split(r',\s*', tok):
                r = re.match(r'^(\d+)(?:-(\d+))?$', part)
                if r: out += [[book, c, 0, 0] for c in range(int(r[1]), int(r[2] or r[1]) + 1)]
            continue
        chapter, rest = tok.split(':', 1)
        for part in re.split(r',\s*', rest):
            r = re.match(r'^(\d+)(?:-(\d+))?$', part.strip())
            if r: out.append([book, int(chapter), int(r[1]), int(r[2] or r[1])])
    return out

proof = {n: parse(t) for n, t in PROOFS.items()}
rows = ',\n'.join(f'  {n}: {json.dumps(v, separators=(",", ":"))}' for n, v in proof.items())
open(os.path.join(ROOT, 'frontend/src/data/crencas-proof.ts'), 'w').write(
    '// Generated by scripts/build_belief_proofs.py: [book index, chapter, first verse, last verse] (first verse 0 = the whole chapter).\n'
    'export const BELIEF_PROOFS: Record<number, number[][]> = {\n' + rows + ',\n};\n')
print(sum(len(v) for v in proof.values()), 'references')
