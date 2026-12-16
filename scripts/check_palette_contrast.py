#!/usr/bin/env python3
"""Contrast of the app's text/background pairs in every look and theme (WCAG 2 ratio and APCA Lc).

Reads the colour variables of src/css/design-system.css (the legacy pages) and checks the pairs
the interface really uses: body and secondary text on the background, the card and the tertiary
background; links and gold text on the background; white (or dark) text on the primary button;
the field border against the card (3:1 for non-text parts). Exit code 1 if a pair is below target.
"""
import re
import sys
from pathlib import Path

CSS = Path(__file__).resolve().parent.parent / "src" / "css" / "design-system.css"
LOOKS = ["", "pergaminho", "moderno", "contraste"]


def blocks(text):
    out = {}
    for sel, body in re.findall(r"([^{}]+)\{([^{}]*)\}", re.sub(r"/\*.*?\*/", "", text, flags=re.S)):
        vars_ = dict(re.findall(r"(--[\w-]+):\s*([^;]+);", body))
        if vars_:
            for s in sel.split(","):
                out.setdefault(" ".join(s.split()), {}).update(vars_)
    return out


def resolved(b, look, dark):
    sels = [':root', '[data-bs-theme="light"]']
    if dark:
        sels = ['[data-bs-theme="dark"]']
    v = {}
    for s in sels:
        v.update(b.get(s, {}))
    if look:
        v.update(b.get('html[data-look="%s"]' % look, {}))
        if dark:
            v.update(b.get('html[data-look="%s"][data-bs-theme="dark"]' % look, {}))
    return v


def rgb(h):
    h = h.strip().lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def lum(c):
    f = [(x / 255) / 12.92 if x / 255 <= 0.04045 else (((x / 255) + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]


def wcag(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def apca(text, bg):
    """APCA-W3 0.0.98G (sRGB), signed Lc: positive = dark text on light."""
    def y(c):
        return sum(k * (x / 255) ** 2.4 for k, x in zip((0.2126729, 0.7151522, 0.0721750), c))
    yt, yb = y(text), y(bg)
    yt = yt if yt > 0.022 else yt + (0.022 - yt) ** 1.414
    yb = yb if yb > 0.022 else yb + (0.022 - yb) ** 1.414
    if abs(yb - yt) < 0.0005:
        return 0.0
    if yb > yt:
        c = (yb ** 0.56 - yt ** 0.57) * 1.14
        return 0.0 if c < 0.1 else (c - 0.027) * 100
    c = (yb ** 0.65 - yt ** 0.62) * 1.14
    return 0.0 if c > -0.1 else (c + 0.027) * 100


def main():
    b = blocks(CSS.read_text(encoding="utf-8"))
    bad = 0
    for look in LOOKS:
        for dark in (False, True):
            v = resolved(b, look, dark)
            get = lambda k: rgb(v[k]) if k in v and v[k].strip().startswith("#") else None
            bg, card, tert = get("--bs-body-bg"), get("--app-surface") or get("--bs-body-bg"), get("--bs-tertiary-bg")
            primary = get("--app-primary")
            on_primary = (255, 255, 255) if not dark else (15, 22, 40)
            pairs = [("texto/fundo", get("--bs-body-color"), bg, 4.5), ("texto/cartão", get("--bs-body-color"), card, 4.5),
                     ("secundário/fundo", get("--bs-secondary-color"), bg, 4.5), ("secundário/terciário", get("--bs-secondary-color"), tert, 4.5),
                     ("ligação/fundo", primary, bg, 4.5), ("ligação/cartão", primary, card, 4.5),
                     ("ouro-texto/fundo", get("--app-accent-text"), bg, 4.5), ("botão (texto/primário)", on_primary, primary, 4.5),
                     ("borda do campo/cartão", get("--app-field-border") or ((rgb("#5a6fa8") if dark else rgb("#7b8498"))), card, 3.0)]
            name = "%s %s" % (look or "base", "escuro" if dark else "claro")
            for label, fg, back, target in pairs:
                if not fg or not back:
                    continue
                r = wcag(fg, back)
                lc = abs(apca(fg, back))
                flag = "" if r >= target else "  <-- abaixo de %.1f" % target
                bad += bool(flag)
                if flag or "-v" in sys.argv:
                    print("%-18s %-24s WCAG %5.2f  APCA %5.1f%s" % (name, label, r, lc, flag))
    print("%d pares abaixo do alvo" % bad)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
