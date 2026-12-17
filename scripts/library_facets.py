#!/usr/bin/env python3
"""Taxonomy audit of the library (data/library-themes/*.json and data/study-books).

Applies the taxonomy skills (blog-taxonomy audit, ia-*, generate-taxonomy) to the
real data. Reads only.

  - themes per shelf: how many, how many are thin (cited by one item), duplicates that
    differ only by accent, case, plural or a trailing 's';
  - the same theme under different names across shelves (vocabulary to unify);
  - facets of the catalogues: language, group, source, platform.

    python3 scripts/library_facets.py              # Markdown on stdout
    python3 scripts/library_facets.py --json
"""
import argparse, collections, glob, json, os, re, sys, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SB = os.path.join(ROOT, "data", "study-books")
TH = os.path.join(ROOT, "data", "library-themes")


def fold(s):
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9 ]", "", s).strip()


def stem(s):
    return " ".join(re.sub(r"(es|s)$", "", w) if len(w) > 4 else w for w in fold(s).split())


def themes():
    out = {}
    for f in sorted(glob.glob(os.path.join(TH, "*.json"))):
        name = os.path.basename(f)[:-5]
        if name == "index":
            continue
        d = json.load(open(f, encoding="utf-8"))
        out[name] = d.get("themes", [])
    return out


def theme_audit(all_themes):
    rep, global_names = {}, collections.defaultdict(lambda: collections.defaultdict(set))
    for shelf, ts in all_themes.items():
        thin = [t for t in ts if t.get("items", 0) <= 1]
        groups = collections.defaultdict(list)
        for t in ts:
            groups[(t.get("lang"), stem(t["name"]))].append(t["name"])
            global_names[(t.get("lang"), stem(t["name"]))][shelf].add(t["name"])
        dup = [sorted(set(v)) for v in groups.values() if len(set(v)) > 1]
        rep[shelf] = {"themes": len(ts), "thin": len(thin),
                      "no_verses": sum(1 for t in ts if not any(g.get("verses") for g in t.get("groups", []))),
                      "variants": dup[:15], "n_variants": len(dup)}
    cross = {f"{k[1]} [{k[0]}]": {s: sorted(n) for s, n in v.items()}
             for k, v in global_names.items() if len(v) >= 4}
    rep["_cross_shelf"] = dict(sorted(cross.items(), key=lambda kv: -len(kv[1]))[:25])
    return rep


def facets():
    out = {}
    for f in sorted(glob.glob(os.path.join(SB, "*.json"))):
        name = os.path.basename(f)[:-5]
        if name.endswith(".cache"):
            continue
        try:
            d = json.load(open(f, encoding="utf-8"))
        except Exception:
            continue
        items = d if isinstance(d, list) else next((d[k] for k in ("books", "videos", "items") if isinstance(d.get(k), list)), None)
        if not items or not isinstance(items[0], dict):
            continue
        c = {}
        for key in ("language", "group", "source", "origin", "platform", "mediaType"):
            vals = collections.Counter(str(i.get(key)) for i in items if i.get(key))
            if vals:
                c[key] = dict(vals.most_common(8))
        out[name] = {"items": len(items), "facets": c}
    return out


def markdown(t, fct):
    o = ["# Auditoria da taxonomia da biblioteca\n", "Gerado por `scripts/library_facets.py`.\n",
         "## Temas por prateleira\n",
         "| Prateleira | Temas | Finos (≤1 item) | Sem versículos | Variantes do mesmo tema |",
         "|---|---:|---:|---:|---:|"]
    for s, r in t.items():
        if s.startswith("_"):
            continue
        o.append(f"| {s} | {r['themes']} | {r['thin']} | {r['no_verses']} | {r['n_variants']} |")
    o.append("\n### Exemplos de variantes (acento, maiúsculas, plural)\n")
    for s, r in t.items():
        if s.startswith("_") or not r["variants"]:
            continue
        o.append(f"- **{s}**: " + "; ".join(" / ".join(v) for v in r["variants"][:5]))
    o.append("\n## O mesmo tema em várias prateleiras\n")
    o += [f"- `{k}` em {len(v)} prateleiras" for k, v in t["_cross_shelf"].items()]
    o.append("\n## Facetas dos catálogos\n")
    for n, v in fct.items():
        o.append(f"- **{n}** ({v['items']}): " + "; ".join(f"{k}: " + ", ".join(f"{a} {b}" for a, b in d.items()) for k, d in v["facets"].items()))
    return "\n".join(o) + "\n"


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--json", action="store_true")
    a = ap.parse_args()
    t, f = theme_audit(themes()), facets()
    print(json.dumps({"themes": t, "facets": f}, ensure_ascii=False, indent=1) if a.json else markdown(t, f))


if __name__ == "__main__":
    main()
