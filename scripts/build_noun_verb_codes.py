#!/usr/bin/env python3
"""Strong's codes that are nouns or verbs, read from the start of each lexicon entry (BDB, Thayer).
Writes frontend/src/data/strong-noun-verb.json, used by «Parecidos → Nomes e verbos»."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "frontend" / "src" / "data" / "strong-noun-verb.json"

HEBREW_CLASS = re.compile(r"\b(verb|noun|proper name|n\.pr|adjective|adverb|preposition|pronoun|conjunction|particle|interjection|numeral)\b")
NOUN_VERB = {"verb", "noun", "proper name", "n.pr"}
GREEK_NOUN = re.compile(r"^[^,;]{1,40}, *\(?[^;(]{0,60}?\b(ὁ|ἡ|τό)(?![\w])")
GREEK_VERB = re.compile(r"^[^,; (]+(ω|ῶ|μαι|μι)(?=[,;: (])")  # the headword of a verb
GREEK_GENITIVE = re.compile(r"^[^,; ]+,? \(?genitive\b")
GREEK_NAME = re.compile(r"^[\u0391-\u03a9\u1f08-\u1f0f\u1f18-\u1f1d\u1f28-\u1f2f\u1f38-\u1f3f\u1f48-\u1f4d\u1f59-\u1f5f\u1f68-\u1f6f\u1fec]")

# entries whose start does not say the class (cross-references), checked by hand: see, make, give...
BY_HAND = {
    "H7200", "H5975", "H4725",  # see, stand, place
    "G3962", "G5495", "G5485", "G2309", "G2476",  # father, hand, grace, will, stand
    "G2491", "G1401", "G1163", "G5315", "G4228", "G5346", "G5342", "G1122", "G2419", "G2414", "G1680", "G2347", "G1228", "G4567",
    "G1504", "G2364", "G3162", "G721", "G2917", "G3403", "G5048",  # John, servant, must, eat, foot, say, bring, scribe, Jerusalem, hope...
}
NOT_COUNTED = {
    "G3588",  # the article
    # they only say when or how often, or work as prepositions («para sempre», «perante»)
    "H8548", "H5769", "H5331", "H5703", "H5048", "G165",
    # one code for two words: «só, à parte» and «varas» («contra ti somente» ≠ «farás varas»)
    "H905",
    # verbs that fit any subject: be, do, give, come, go, take, put, say («fiz o que é mau» ≠ «farás uma arca»)
    "H1961", "H6213", "H5414", "H935", "H1980", "H3947", "H7760", "H559",
    "G1096", "G4160", "G1325", "G2064", "G2983", "G2192", "G3004",
}


def load(name):
    text = (ROOT / "data" / name).read_text(encoding="utf-8")
    return json.loads(text[text.index("=") + 1:].strip().rstrip(";"))


def hebrew(entry):
    found = HEBREW_CLASS.search(entry[:220])
    # a stem «Qal» with no class right after the headword: a verb whose entry mentions other classes later
    if (not found or found.start() > 60) and re.search(r"\bQal\b", entry[:600]):
        return True
    return bool(found) and found.group(1) in NOUN_VERB


def greek(entry):
    head = entry[:160]
    if re.search(r"\b(pronoun|preposition|conjunction|adverb|particle|numeral)\b", head[:90]):
        return False
    return any(rule.search(head) for rule in (GREEK_VERB, GREEK_NOUN, GREEK_GENITIVE, GREEK_NAME))


def classified(lexicon, rule):
    """Codes of nouns and verbs. A few entries cover several codes: they decide only for codes without their own."""
    own = {c: rule(e) for c, e in lexicon.items() if "_" not in c}
    merged = [(key.split("_"), entry) for key, entry in lexicon.items() if "_" in key]
    for parts, entry in merged:  # the entry headed by the code first
        own.setdefault(parts[0], rule(entry))
    for parts, entry in merged:
        for part in parts:
            own.setdefault(part, rule(entry))
    return [c for c, yes in own.items() if yes]


def main():
    codes = classified(load("bdb_lexicon.js"), hebrew) + classified(load("thayer_lexicon.js"), greek) + sorted(BY_HAND)
    codes = sorted(set(codes) - NOT_COUNTED, key=lambda c: (c[0], int(c[1:])))
    OUT.write_text(json.dumps(codes, separators=(",", ":")), encoding="utf-8")
    print(len(codes), "códigos de nomes e verbos em", OUT)


if __name__ == "__main__":
    main()
