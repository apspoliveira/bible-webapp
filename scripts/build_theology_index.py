#!/usr/bin/env python3
"""Theology index of the library: every theological item of the catalogues sorted into one topic.

Reads the catalogues of the study library (Ellen G. White, dissertations, Christian and Adventist literature, study books
and guides) and writes data/study-books/theology-index.json, which the page /teologia/biblioteca shows. The topic is picked
from the title by the first matching rule of TOPICS (most specific first); items that match nothing go to the fallback of
their collection. Re-run it after importing books:

  python3 scripts/build_theology_index.py
"""

import json
import re
import sys
from collections import Counter
from multiprocessing import Pool
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from study_book_paths import book_path  # noqa: E402
from theology_concepts import SUBTOPICS  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
BOOKS = ROOT / "data" / "study-books"
OUT = BOOKS / "theology-index.json"
EXCERPTS = BOOKS / "theology-excerpts.json"

# (id, label, regex over the lower-case title: English and Portuguese). Order matters.
TOPICS = [
    ("conselhos", "Conselhos e testemunhos (Espírito de Profecia)", r"manuscript release|letters? (from|to)|^to (brother|sister)|testimon(y|ies) (for|to) the church|testemunhos"),
    ("sabado", "Sábado e lei de Deus", r"sabbath|sábado|sabado|ten commandments|decalogue|dez mandamentos|\blaw\b|\blei\b|sunday|domingo|lord.s day"),
    ("santuario", "Santuário e juízo", r"sanctuary|santuário|santuario|temple|templo|investigative|day of atonement|1844|tabernacle|tabernáculo|priesthood|sacerdócio|high priest|heavenly court"),
    ("profecia", "Profecia: Daniel e Apocalipse", r"daniel|revelation|apocalyps|apocalipse|prophe|profec|profet|beast|besta|babylon|babilónia|three angels|três anjos|seal|trumpet|little horn|seven churches|dragon"),
    ("escatologia", "Escatologia: vinda de Cristo e fim", r"second coming|second advent|segunda vinda|eschat|escatolog|millenn|milénio|milênio|parousia|last day|final events|eventos finais|end time|time of the end|new earth|nova terra|resurrection|ressurrei|state of the dead|estado dos mortos|immortal|hell|inferno|heaven|céu|annihil|spiritism|spiritualism|espiritismo|judgment|juízo|julgamento"),
    ("salvacao", "Salvação e vida em Cristo", r"salvation|salvação|grace|graça|justification|justificação|righteousness|justiça|faith|fé\b|atonement|expiação|cross|cruz|redemption|redenção|conversion|conversão|sanctification|santificação|gospel|evangelho|repent|arrepend|forgiv|perdão|glad tidings|christ.s righteousness"),
    ("deus", "Deus, Cristo e o Espírito", r"trinity|trindade|godhead|christolog|holy spirit|espírito santo|incarnation|encarna|creator|creation|criação|\bgod\b|\bdeus\b|\\bjesus\\b|\\bchrist\\b|\\bchrist.s\\b|\\bcristo\\b|messiah|messias|son of man|filho do homem|angel|anjo|satan|devil|great controversy|grande conflito|cosmic conflict|theodicy"),
    ("igreja", "A igreja, o remanescente e a missão", r"church|igreja|remnant|remanescente|mission|missão|evangelism|evangelismo|baptism|batismo|baptis|lord.s supper|ceia|spiritual gifts|dons espirituais|ministry|ministério|pastor|leadership|liderança|discipl|organization|unity|unidade|worship|culto|prayer meeting|witness|testemunho"),
    ("historia", "História e pioneiros adventistas", r"miller|millerite|adventist history|history of the|pioneer|pioneiro|biograph|life sketches|life incidents|autobiograph|james white|general conference|reformation|reforma|history|história|historical|origins|origem"),
    ("vida", "Vida cristã, família e saúde", r"health|saúde|diet|regime|alimenta|temperance|temperança|family|família|lar\b|home|marriage|casamento|parent|children|crianças|education|educação|youth|jovens|stewardship|mordomia|tithe|dízimo|devotion|devocional|prayer|oração|christian life|vida cristã|character|caráter|holiness|santidade|growth|comfort|rest\b|love|amor|ethics|ética|medical|healing|cura|temperance|worldliness|sex|dress|music|música"),
    ("biblia", "A Bíblia, inspiração e interpretação", r"bible|bíblia|scripture|escritura|inspiration|inspiração|hermeneutic|canon|exegesis|exegese|interpret|translation|tradução|textual|bible commentary|comentário bíblico|comentário|testament|testamento|torah|pentateuch|genesis|exodus|psalm|isaiah|jeremiah|ezekiel|job\b|proverbs|matthew|mark\b|luke|john\b|acts|romans|corinth|galatians|ephesians|hebrews|paul|peter|james\b|jude"),
]
FALLBACK = {"prophecy": ("conselhos", "Conselhos e testemunhos (Espírito de Profecia)"), "dissertation": ("estudos", "Estudos bíblicos e teológicos académicos"),
            "literature": ("devocional", "Literatura devocional e clássicos cristãos"), "study": ("estudos", "Estudos bíblicos e teológicos académicos")}
ORDER = ["biblia", "deus", "salvacao", "sabado", "santuario", "profecia", "escatologia", "igreja", "historia", "vida", "conselhos", "devocional", "estudos"]
LABELS = {t[0]: t[1] for t in TOPICS} | {v[0]: v[1] for v in FALLBACK.values()}

SDA_GROUPS = {"Uriah Smith", "E. J. Waggoner", "J. N. Andrews", "James White", "W. H. Littlejohn", "Ellen G. White", "Joseph Bates", "A. T. Jones",
              "J. N. Loughborough", "S. N. Haskell", "William Miller", "Joshua V. Himes", "Charles Fitch", "Alonzo L. Baker and F. D. Nichol", "Vários autores adventistas"}


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def topic_of(collection, title, extra=""):
    text = (title + " " + extra).lower()
    for key, _label, pattern in TOPICS:
        if re.search(pattern, text):
            return key
    return FALLBACK[collection][0]


def rows():
    for d in read(BOOKS / "dissertations.json")["dissertations"]:
        yield ("dissertation", d["id"], d["title"], d.get("author", ""), d.get("language", "eng"), "dissertation")
    for b in read(BOOKS / "literature.json")["books"]:
        origin = "meu" if b.get("origin") == "Os meus livros" else "adventista" if b.get("group") in SDA_GROUPS else "clássico"
        yield ("literature", b["id"], b["title"], b.get("author", ""), b.get("language", "eng"), origin)
    for path in sorted((BOOKS / "ellen-white").glob("*.json")):
        d = json.loads(path.read_text(encoding="utf-8"))
        yield ("prophecy", d["id"], d["title"], "Ellen G. White", d.get("language", "eng"), "egw")
    for path in sorted((BOOKS / "biblioteca").glob("*.json")) + sorted((BOOKS / "livros").glob("*.json")):
        d = json.loads(path.read_text(encoding="utf-8"))
        yield ("study", d["id"], d.get("title", path.stem), d.get("author", ""), d.get("language", "eng"), "study")


TOKEN = re.compile(r"[a-zà-ÿ0-9][a-zà-ÿ0-9'’.-]*")
MAX_N = max(len(t.split()) for *_, terms in SUBTOPICS for t in terms)
TERM_OWNER = {}  # term -> [subtopic ids]
for sub_id, _label, _parent, terms in SUBTOPICS:
    for term in terms:
        TERM_OWNER.setdefault(term, []).append(sub_id)
FIRST = {}  # first word of a phrase -> phrases that start with it
for term in TERM_OWNER:
    FIRST.setdefault(term.split()[0], []).append(term)
VERSES_PER_WORK = 12


EXCERPT_MIN, EXCERPT_MAX = 180, 640
EXCERPTS_PER_WORK = 40  # candidates kept per work and sub-topic pair: the best two lines


def clip(text, limit=420):
    """The paragraph cut at the end of a sentence near `limit` characters."""
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) <= limit:
        return text
    cut = max(text.rfind(". ", 0, limit), text.rfind("? ", 0, limit), text.rfind("! ", 0, limit))
    return text[:cut + 1] if cut > limit * 0.5 else text[:limit].rsplit(" ", 1)[0] + "…"


def analyse(job):
    """(id, path) -> (id, words, concept hits per sub-topic, most cited verses, best excerpts per sub-topic)."""
    ident, path = job
    try:
        data = json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return ident, 0, {}, [], {}
    lines = [str(x) for x in (data.get("lines") or [])]
    hits = Counter()
    words = 0
    best = {}  # sub-topic -> [(score, line number)]
    for n, line in enumerate(lines):
        tokens = [t.strip(".-'") for t in TOKEN.findall(line.lower().replace("’", "'"))]
        words += len(tokens)
        line_hits = Counter()
        seen = {}
        for i, token in enumerate(tokens):
            for phrase in FIRST.get(token, ()):
                parts = phrase.split()
                if len(parts) == 1 or tokens[i + 1:i + len(parts)] == parts[1:]:
                    for owner in TERM_OWNER[phrase]:
                        line_hits[owner] += 1
                        seen.setdefault(owner, set()).add(phrase)
        hits.update(line_hits)
        if EXCERPT_MIN <= len(line) <= EXCERPT_MAX:
            for owner, count in line_hits.items():
                distinct = len(seen[owner])
                if distinct >= 2 or count >= 3:  # a line about the concept, not one that mentions it
                    best.setdefault(owner, []).append((distinct * 3 + count, n))
    excerpts = {}
    for owner, found in best.items():
        top = sorted(found, key=lambda x: -x[0])[:2]
        excerpts[owner] = [(score, n, clip(lines[n])) for score, n in top]
    verses = Counter({key: len(at) for key, at in (data.get("references") or {}).items() if re.fullmatch(r"\d+\.\d+\.\d+", key)})
    return ident, words, dict(hits), verses.most_common(VERSES_PER_WORK), excerpts


def title_subtopics(title):
    low = " " + re.sub(r"[^a-zà-ÿ0-9' ]+", " ", title.lower()) + " "
    return {sub_id for sub_id, _l, _p, terms in SUBTOPICS if any(" " + t + " " in low for t in terms)}


def main():
    items = []
    for collection, ident, title, author, language, origin in rows():
        items.append({"c": collection, "i": ident, "t": re.sub(r"\s+", " ", title).strip(), "a": author, "l": language[:3],
                      "k": topic_of(collection, title), "o": origin})
    jobs = [(it["i"], str(book_path(it["i"]))) for it in items]
    with Pool(6) as pool:
        results = {r[0]: r for r in pool.imap_unordered(analyse, jobs, chunksize=4)}
    by_id = {it["i"]: it for it in items}
    excerpt_pool = {}  # sub-topic -> [(score, work id, line, text)]
    total_words = sum(r[1] for r in results.values()) or 1
    total_hits = Counter()
    for r in results.values():
        total_hits.update(r[2])
    mean = {k: v / total_words for k, v in total_hits.items()}
    parent = {sub_id: p for sub_id, _l, p, _t in SUBTOPICS}
    verse_totals = {}  # group (topic or sub-topic) -> Counter of verse keys
    for it in items:
        _id, words, hits, verses, excerpts = results[it["i"]]
        chosen = title_subtopics(it["t"])
        if words >= 800:
            scored = sorted(((hits[k] / words / mean[k], k) for k in hits if hits[k] >= 6 and k in mean), reverse=True)
            chosen |= {k for rel, k in scored[:3] if rel >= REL_MIN and hits[k] / words * 10000 >= DENSITY_MIN}
        subs = sorted(chosen, key=lambda k: -(hits.get(k, 0) / words / mean[k] if words and k in mean else 0))[:4]
        it["s"] = subs
        if subs and it["k"] == "devocional" and it["o"] in ("meu", "adventista"):  # no title clue: the topic of its main sub-topic
            it["k"] = parent[subs[0]]
        it["ks"] = [it["k"]] + sorted({parent[k] for k in subs} - {it["k"]})
        it["v"] = [key for key, _n in verses]
        for owner in subs:
            for score, n, text in excerpts.get(owner, ()):
                excerpt_pool.setdefault(owner, []).append((score + min(hits.get(owner, 0) / max(words, 1) / mean[owner], 10), it["i"], n, text))
        for group in it["ks"] + subs:
            verse_totals.setdefault(group, Counter()).update(dict(verses))
    sub_counts = Counter(k for it in items for k in it["s"])
    topic_counts = Counter(k for it in items for k in it["ks"])
    top = {g: [key for key, _n in c.most_common(TOP_VERSES)] for g, c in verse_totals.items()}
    out = {"version": 2,
           "topics": [{"id": k, "label": LABELS[k], "count": topic_counts.get(k, 0), "v": top.get(k, [])} for k in ORDER],
           "subtopics": [{"id": sid, "label": label, "topic": p, "count": sub_counts.get(sid, 0), "v": top.get(sid, [])}
                         for sid, label, p, _t in SUBTOPICS if sub_counts.get(sid, 0)],
           "items": items}
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    excerpts_out = {}
    for owner, pool_ in excerpt_pool.items():
        picked, used_works, used_text = [], Counter(), set()
        for score, ident, n, text in sorted(pool_, key=lambda x: -x[0]):
            if used_works[ident] >= 2 or text[:80] in used_text:
                continue
            used_works[ident] += 1
            used_text.add(text[:80])
            it = by_id[ident]
            picked.append({"i": ident, "c": it["c"], "n": n, "t": text, "w": it["t"], "a": it["a"], "s": round(score, 1)})
            if len(picked) >= EXCERPTS_PER_SUB:
                break
        excerpts_out[owner] = picked
    EXCERPTS.write_text(json.dumps({"version": 1, "excerpts": excerpts_out}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(len(items), "itens;", {LABELS[k]: topic_counts.get(k, 0) for k in ORDER})
    print({sid: sub_counts.get(sid, 0) for sid, *_ in SUBTOPICS})


REL_MIN = 2.5      # how many times more frequent than in the whole collection
DENSITY_MIN = 3    # concept words per 10 000 words
TOP_VERSES = 30
EXCERPTS_PER_SUB = 12


if __name__ == "__main__":
    main()
