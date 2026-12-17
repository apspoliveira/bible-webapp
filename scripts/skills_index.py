#!/usr/bin/env python3
"""Index of the project's agent skills (.claude/skills/*/SKILL.md).

Lists name, origin, size and description; flags probable duplicates and skills
that target technology this app does not use. Reads only; changes nothing.

    python3 scripts/skills_index.py              # Markdown on stdout
    python3 scripts/skills_index.py --json       # JSON
    python3 scripts/skills_index.py -o docs/skills-indice.md
"""
import argparse, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKILLS = ROOT / ".claude" / "skills"

# Technology the app does not use (stack: React 19 + Vite + Tailwind 4, Python backend).
NOT_USED = {
    "Next.js": r"\bnext\.?js\b|app router|next-intl",
    "React Native / Expo": r"react native|\bexpo\b",
    "MUI / TanStack Router": r"\bmui\b|material.ui|tanstack router",
    "Express / Node microservices": r"express \+ typescript|node\.js \+ express",
    "Neon / Prisma / Drizzle": r"\bneon\b|prisma|drizzle",
    "Three.js / WebGL / MediaPipe": r"three\.?js|webgl|mediapipe|react three fiber|google maps",
    "WebSocket multiplayer": r"websocket|multiplayer",
    "App Store / mobile apps": r"app store|google play|ios and android",
}
WORDS = re.compile(r"[a-zà-ú]{4,}")


def frontmatter(text):
    m = re.match(r"---\s*\n(.*?)\n---\s*\n?", text, re.S)
    meta, body = {}, text
    if m:
        body = text[m.end():]
        key = None
        for line in m.group(1).splitlines():
            k, sep, v = line.partition(":")
            if sep and not line.startswith((" ", "\t")):
                key = k.strip()
                v = v.strip()
                meta[key] = "" if v in (">", "|", ">-", "|-") else v.strip("\"'")
            elif key and line.strip():  # continuation of a folded or block value
                meta[key] = (meta[key] + " " + line.strip()).strip()
    return meta, body


def load():
    rows = []
    for d in sorted(p for p in SKILLS.iterdir() if p.is_dir()):
        f = d / "SKILL.md"
        if not f.is_file():
            continue
        meta, body = frontmatter(f.read_text(encoding="utf-8", errors="replace"))
        files = [p for p in d.rglob("*") if p.is_file()]
        desc = meta.get("description", "")
        hay = (meta.get("name", "") + " " + desc).lower()
        rows.append({
            "dir": d.name,
            "name": meta.get("name", d.name),
            "origin": "projeto" if d.name.startswith("bible-") else "terceiros",
            "description": desc,
            "lines": body.count("\n") + 1,
            "files": len(files),
            "kb": round(sum(p.stat().st_size for p in files) / 1024, 1),
            "missing": [k for k in ("name", "description") if not meta.get(k)],
            "not_used": [k for k, rx in NOT_USED.items() if re.search(rx, hay)],
            "_words": set(WORDS.findall(desc.lower())),
        })
    return rows


def duplicates(rows, threshold=0.5):
    out = []
    for i, a in enumerate(rows):
        for b in rows[i + 1:]:
            if not a["_words"] or not b["_words"]:
                continue
            j = len(a["_words"] & b["_words"]) / len(a["_words"] | b["_words"])
            if j >= threshold or a["name"] == b["name"]:
                out.append((a["dir"], b["dir"], round(j, 2)))
    return sorted(out, key=lambda t: -t[2])


def markdown(rows, dups):
    n_third = sum(r["origin"] == "terceiros" for r in rows)
    out = [f"# Índice de skills\n",
           f"{len(rows)} skills ({len(rows) - n_third} do projeto, {n_third} de terceiros), "
           f"{sum(r['kb'] for r in rows):.0f} kB. Gerado por `scripts/skills_index.py`.\n"]
    bad = [r for r in rows if r["missing"]]
    if bad:
        out.append("## Frontmatter incompleto\n")
        out += [f"- `{r['dir']}`: falta {', '.join(r['missing'])}" for r in bad] + [""]
    nu = [r for r in rows if r["not_used"]]
    out.append(f"## Provavelmente não aplicáveis a esta app ({len(nu)})\n")
    out.append("Heurística por palavras-chave no nome e na descrição: confirme antes de apagar.\n")
    out += [f"- `{r['dir']}`: {', '.join(r['not_used'])}" for r in nu] + [""]
    out.append(f"## Possíveis duplicados ({len(dups)})\n")
    out.append("Descrições com palavras em comum (Jaccard ≥ 0,5) ou nome igual.\n")
    out += [f"- `{a}` ≈ `{b}` ({j})" for a, b, j in dups] + [""]
    out.append("## Todas\n")
    out.append("| Skill | Origem | Linhas | Ficheiros | kB | Descrição |")
    out.append("|---|---|---:|---:|---:|---|")
    for r in rows:
        d = r["description"].replace("|", "\\|")
        d = d if len(d) <= 110 else d[:107] + "…"
        out.append(f"| `{r['dir']}` | {r['origin']} | {r['lines']} | {r['files']} | {r['kb']} | {d} |")
    return "\n".join(out) + "\n"


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--json", action="store_true")
    ap.add_argument("-o", "--output")
    a = ap.parse_args()
    if not SKILLS.is_dir():
        sys.exit(f"Não existe {SKILLS}")
    rows = load()
    dups = duplicates(rows)
    for r in rows:
        r.pop("_words")
    text = (json.dumps({"skills": rows, "duplicates": dups}, ensure_ascii=False, indent=1)
            if a.json else markdown(rows, dups))
    if a.output:
        Path(a.output).write_text(text, encoding="utf-8")
        print(f"escrito {a.output}")
    else:
        print(text)


if __name__ == "__main__":
    main()
