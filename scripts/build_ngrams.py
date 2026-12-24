#!/usr/bin/env python3
"""Most frequent 1-, 2- and 3-word sequences (n-grams) of each source of the app, and of all of them together («geral»).

  PYTHONPATH=scripts .venv/bin/python scripts/build_ngrams.py [fonte ...]     (no argument: every source)

Writes data/ngrams/<source>.json and data/ngrams/index.json (the page /estudar/comentario/mais-comentados?... reads them).
Per source and language (por/eng/spa) it keeps the 1500 most frequent of each size, in two lists: «all» and «content» (without
sequences that start or end with a common word: de, the, of…). Counts are occurrences. Very rare sequences are dropped while
counting to bound memory (counts of the rarest are therefore approximate; the top of each list is exact enough to rank).
"""
import json
import re
import sys
import time
from collections import Counter
from multiprocessing import Pool
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "ngrams"
TOP = 1500
KEEP_FOR_GENERAL = 30000
PRUNE_AT = 5_000_000
SOURCES = ["bible", "commentary", "prophecy", "study", "magazine", "dissertation", "literature", "sabbath", "poetry", "music", "video", "audio", "social"]
WORD = re.compile(r"[^\W\d_]+(?:['’-][^\W\d_]+)*")
SKIP_LINE = re.compile(r"^(Página do PDF \d+|\[Sem texto extraível)")
STOP = {
    "por": "a o as os um uma uns umas de do da dos das em no na nos nas por para pra com sem sobre entre até ao aos à às e ou mas que se como não nem já mais muito também só então porque quando onde quem qual quais isso isto este esta estes estas esse essa esses essas aquele aquela eu tu ele ela nós vós eles elas me te lhe lhes nos vos meu minha meus minhas teu tua teus tuas seu sua seus suas é são foi eram era ser sou está estão estava estar ter tem tinha têm há haver vai vão vou ir pelo pela pelos pelas num numa dum duma cujo cuja seja sido sendo ainda aqui lá".split(),
    "eng": "a an the of and or but in on at to for from by with without about as into over under between up down out is are was were be been being am do does did have has had will would shall should can could may might must not no nor so than then that this these those it its he she they we you i me him her them us my your his their our who whom whose which what when where why how all any each every some such only own same too very just also there here if because while after before during".split(),
    "spa": "el la los las un una unos unas de del al en con sin sobre entre hasta por para como y o pero que se no ni ya más muy también solo entonces porque cuando donde quien cual esto este esta estos estas ese esa esos esas aquel aquella yo tú él ella nosotros ellos ellas me te le les nos lo su sus mi mis tu tus es son fue eran era ser soy está están estaba estar tener tiene tenía hay ha han he va van voy ir sea sido siendo aún aquí allí".split(),
}
STOP = {k: set(v) for k, v in STOP.items()}


def language_of(code, sample):
    c = (code or "").lower()[:3]
    if c in ("por", "pt") or c.startswith("pt"):
        return "por"
    if c in ("eng", "en") or c.startswith("en"):
        return "eng"
    if c in ("spa", "es") or c.startswith("es"):
        return "spa"
    scores = {k: sum(w in s for w in sample) for k, s in STOP.items()}
    best = max(scores, key=scores.get)
    return best if scores[best] > 3 else None


class Tally:
    def __init__(self):
        self.langs = {}  # lang -> {"tokens": n, 1: Counter, 2: Counter, 3: Counter}

    def add(self, language, text_lines):
        for line in text_lines:
            if not isinstance(line, str) or SKIP_LINE.match(line):
                continue
            words = WORD.findall(line.lower())
            if not words:
                continue
            lang = language or language_of("", words[:60])
            if not lang:
                continue
            bucket = self.langs.setdefault(lang, {"tokens": 0, 1: Counter(), 2: Counter(), 3: Counter()})
            bucket["tokens"] += len(words)
            bucket[1].update(words)
            if len(words) > 1:
                bucket[2].update(" ".join(p) for p in zip(words, words[1:]))
            if len(words) > 2:
                bucket[3].update(" ".join(p) for p in zip(words, words[1:], words[2:]))

    def prune(self):
        for bucket in self.langs.values():
            for n in (2, 3):
                if len(bucket[n]) > PRUNE_AT:
                    bucket[n] = Counter({k: v for k, v in bucket[n].items() if v > 1})


def is_content(gram, lang):
    words = gram.split(" ")
    stop = STOP[lang]
    return words[0] not in stop and words[-1] not in stop and len(words[0]) > 1 and len(words[-1]) > 1


def texts(source):
    """Yield (language, [lines]) for each work of a source."""
    sys.path.insert(0, str(ROOT))
    import serve
    from study_book_paths import book_path
    base = ROOT / "data"
    if source == "bible":
        for file, lang in (("bible_pt.json", "por"), ("bible_kjv.json", "eng")):
            bible = json.loads((base / file).read_text(encoding="utf-8-sig"))
            for book in bible:
                yield lang, [re.sub(r"\{[^}]*\}", "", v) for chapter in book["chapters"] for v in chapter]
        return
    if source == "commentary":
        for path in sorted((base / "commentary").glob("*.json")):
            entries = json.loads(path.read_text(encoding="utf-8")).get("entries") or {}
            yield "eng", [p for verses in entries.values() for blocks in verses.values() for b in blocks for p in b.get("paragraphs") or [] if isinstance(p, str)]
        return
    if source in ("video", "audio", "social"):
        social = source == "social"
        items = [i for i in serve.youtube_catalog_videos() if (i.get("platform") in serve.SOCIAL_PLATFORMS) == social and (social or (i.get("mediaType") or "video") == source)]
    elif source == "sabbath":
        items = serve._catalog_list(serve.SABBATH_CATALOG, "books")
    else:
        items = serve.library_catalog(source)
    for item in items:
        try:
            data = json.loads(book_path(item["id"], item, serve.STUDY_BOOK_DIR).read_text(encoding="utf-8"))
        except (OSError, ValueError, KeyError):
            continue
        if isinstance(data.get("lines"), list):
            yield language_of(data.get("language") or item.get("language"), []) , data["lines"]


def work(source):
    t0 = time.time()
    tally, count = Tally(), 0
    for language, lines in texts(source):
        tally.add(language, lines)
        count += 1
        if count % 200 == 0:
            tally.prune()
    result = {}
    for lang, bucket in tally.langs.items():
        entry = {"tokens": bucket["tokens"]}
        general = {}
        for n in (1, 2, 3):
            full = bucket[n].most_common(KEEP_FOR_GENERAL)
            general[n] = full
            entry[f"all{n}"] = full[:TOP]
            entry[f"content{n}"] = [kv for kv in full if is_content(kv[0], lang)][:TOP] if n > 1 else [kv for kv in full if kv[0] not in STOP[lang] and len(kv[0]) > 1][:TOP]
        result[lang] = (entry, general)
    print(f"{source}: {count} obras, {sum(e['tokens'] for e, _ in result.values()):,} palavras, {time.time() - t0:.0f}s", flush=True)
    return source, result


def main():
    wanted = sys.argv[1:] or SOURCES
    OUT.mkdir(parents=True, exist_ok=True)
    index = json.loads((OUT / "index.json").read_text()) if (OUT / "index.json").is_file() else {"sources": {}}
    with Pool(min(6, len(wanted))) as pool:
        done = dict(pool.imap_unordered(work, wanted))
    for source, result in done.items():
        (OUT / f"{source}.json").write_text(json.dumps({lang: e for lang, (e, _) in result.items()}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        index["sources"][source] = {lang: e["tokens"] for lang, (e, _) in result.items()}
    # general = every source together, from what each one kept
    totals = {}
    for source in SOURCES:
        path = OUT / f"{source}.json"
        if not path.is_file():
            continue
        # the general list needs the wider per-source counts: reuse the ones just computed, else the saved top lists
        data = {lang: (e, None) for lang, e in json.loads(path.read_text(encoding="utf-8")).items()}
        if source in done:
            data = done[source]
        for lang, (entry, general) in data.items():
            t = totals.setdefault(lang, {"tokens": 0, "sets": {}})
            t["tokens"] += entry["tokens"]
            for n in (1, 2, 3):
                pairs = general[n] if general else entry[f"all{n}"]
                t["sets"].setdefault(n, Counter()).update(dict(pairs))
    general_out = {}
    for lang, t in totals.items():
        entry = {"tokens": t["tokens"]}
        for n in (1, 2, 3):
            full = t["sets"][n].most_common()
            entry[f"all{n}"] = full[:TOP]
            entry[f"content{n}"] = [kv for kv in full if is_content(kv[0], lang)][:TOP] if n > 1 else [kv for kv in full if kv[0] not in STOP[lang] and len(kv[0]) > 1][:TOP]
        general_out[lang] = entry
    (OUT / "general.json").write_text(json.dumps(general_out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    index["sources"]["general"] = {lang: e["tokens"] for lang, e in general_out.items()}
    index["built"] = time.strftime("%Y-%m-%d")
    (OUT / "index.json").write_text(json.dumps(index, ensure_ascii=False), encoding="utf-8")
    print("pronto:", {k: sum(v.values()) for k, v in index["sources"].items()})


if __name__ == "__main__":
    main()
