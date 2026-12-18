"""Reads the look tokens of the React app (frontend/src/index.css) and of the older pages (src/css/design-system.css),
compares them (B11) and measures WCAG contrast of every look, light and dark (B13)."""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REACT = ROOT / 'frontend/src/index.css'
LEGACY = ROOT / 'src/css/design-system.css'
LOOKS = ['classico', 'pergaminho', 'moderno', 'ministerio', 'legivel', 'contraste']
# token -> (React variable, legacy variable)
PAIRS = {
    'primary': ('--primary', '--app-primary'),
    'accent': ('--accent', '--app-accent'),
    'accent-text': ('--accent-text', '--app-accent-text'),
    'background': ('--background', '--bs-body-bg'),
    'surface': ('--surface', '--app-surface'),
    'foreground': ('--foreground', '--bs-body-color'),
    'muted': ('--muted', '--bs-secondary-color'),
    'border': ('--border', '--bs-border-color'),
}


def blocks(text):
    text = re.sub(r'/\*.*?\*/', '', text, flags=re.S)
    for sel, body in re.findall(r'([^{}]+)\{([^{}]*)\}', text):
        decl = dict((k.strip(), v.strip()) for k, v in re.findall(r'(--[\w-]+)\s*:\s*([^;]+);', body))
        yield sel.strip(), decl


def key(selector, dark_token):
    """('classico'|look, 'light'|'dark') for a selector, or None."""
    sel = ' '.join(selector.split())
    m = re.search(r'data-look="(\w+)"', sel)
    look = m.group(1) if m else 'classico'
    if not m and sel not in (':root', ':root, [data-bs-theme="light"]', '.dark', '[data-bs-theme="dark"]', ':root,\n[data-bs-theme="light"]'):
        if not re.fullmatch(r':root,\s*\[data-bs-theme="light"\]', sel):
            return None
    if re.search(dark_token, sel):
        return look, 'dark'
    return look, 'light'


def load(path, dark_token):
    out = {}
    for sel, decl in blocks(path.read_text(encoding='utf-8')):
        if '@' in sel or not decl:
            continue
        k = key(sel, dark_token)
        if k:
            out.setdefault(k, {}).update(decl)
    return out


def resolve(tokens, look, mode, name):
    for k in ((look, mode), ('classico', mode)):
        if name in tokens.get(k, {}):
            return tokens[k][name]
    return None


def hex_rgb(value):
    if not value or not re.fullmatch(r'#[0-9a-fA-F]{6}', value.strip()):
        return None
    v = value.strip()
    return tuple(int(v[i:i + 2], 16) / 255 for i in (1, 3, 5))


def luminance(rgb):
    f = lambda c: c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = (f(c) for c in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def ratio(a, b):
    la, lb = luminance(a), luminance(b)
    hi, lo = max(la, lb), min(la, lb)
    return (hi + 0.05) / (lo + 0.05)


def differences():
    react, legacy = load(REACT, r'\.dark'), load(LEGACY, r'data-bs-theme="dark"')
    out = []
    for look in LOOKS:
        for mode in ('light', 'dark'):
            for token, (rv, lv) in PAIRS.items():
                a, b = resolve(react, look, mode, rv), resolve(legacy, look, mode, lv)
                if a and b and a.lower() != b.lower() and hex_rgb(a) and hex_rgb(b):
                    out.append((look, mode, token, a, b))
    return out


CHECKS = [  # (foreground token, background token, minimum, what)
    ('foreground', 'background', 4.5, 'text on the page'),
    ('foreground', 'surface', 4.5, 'text on a card'),
    ('muted', 'background', 4.5, 'secondary text on the page'),
    ('muted', 'surface', 4.5, 'secondary text on a card'),
    ('primary', 'background', 4.5, 'links and primary text on the page'),
    ('primary', 'surface', 4.5, 'links and primary text on a card'),
    ('accent-text', 'background', 4.5, 'gold text on the page'),
    ('accent-text', 'surface', 4.5, 'gold text on a card'),
    ('primary-foreground', 'primary', 4.5, 'text on a primary button'),
    ('control-border', 'background', 3.0, 'control outline'),
]


def contrast_report():
    react = load(REACT, r'\.dark')
    out = []
    for look in LOOKS:
        for mode in ('light', 'dark'):
            for fg, bg, minimum, what in CHECKS:
                a = hex_rgb(resolve(react, look, mode, '--' + fg))
                b = hex_rgb(resolve(react, look, mode, '--' + bg))
                if a and b:
                    r = ratio(a, b)
                    out.append((look, mode, what, round(r, 2), minimum, r >= minimum))
    return out


if __name__ == '__main__':
    d = differences()
    print('Divergências React ↔ legacy:', len(d))
    for row in d:
        print('  ', *row)
    bad = [r for r in contrast_report() if not r[5]]
    print('Contrastes abaixo do mínimo:', len(bad))
    for row in bad:
        print('  ', *row[:5])
