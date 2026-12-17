#!/usr/bin/env python3
"""Temas-chave da biblioteca, extraídos do texto (TF-IDF com bigramas).

Para cada opção da biblioteca (livros, Ellen White, revistas, vídeos, redes sociais…)
descobre as palavras e expressões que mais caracterizam cada obra (TF-IDF dentro da
opção e da língua), e junta, para cada tema, os versículos citados perto das linhas
em que o tema aparece. Resultado: data/library-themes/<opção>.json.

Uso:  python3 scripts/build_library_themes.py [--limit N] [--only opção] [--workers N]
"""
import argparse, collections, glob, json, math, os, re, sys, time, unicodedata
import multiprocessing as mp
Pool = mp.get_context("fork").Pool

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SB = os.path.join(ROOT, 'data', 'study-books')
OUT = os.path.join(ROOT, 'data', 'library-themes')

OPTIONS = [
    ('livros', 'Livros de estudo', ['livros/*.json', 'familia/*.json']),
    ('biblioteca', 'Biblioteca de estudo', ['biblioteca/*.json']),
    ('literatura', 'Literatura', ['literatura/*.json']),
    ('ellen-white', 'Ellen G. White', ['ellen-white/*.json']),
    ('revistas', 'Revistas', ['revistas/*/*.json']),
    ('dissertacoes', 'Dissertações', ['dissertacoes/*.json']),
    ('escola-sabatina', 'Escola Sabatina', ['escola-sabatina/*.json']),
    ('youtube', 'Vídeos YouTube', ['youtube/*/*.json']),
    ('audios-videos', 'Áudios e vídeos', ['media/3abn/**/*.json', 'media/audioverse/**/*.json', 'media/podcasts/**/*.json', 'media/amara/**/*.json']),
    ('facebook', 'Facebook', ['media/facebook/**/*.json']),
    ('instagram', 'Instagram', ['media/instagram/**/*.json']),
    ('musica-poesia', 'Música e poesia', ['musica/*.json', 'poesia/*.json']),
]

STOP = {
 'eng': set("""about above after again against all also although always among and any are because been before being below between both but can cannot could did does doing done down during each either else even ever every few for from further had has have having her here hers herself him himself his how however into its itself just let like made make many may might more most much must myself neither never nor not now off often once only onto other others our ours ourselves out over own per quite rather said same shall she should since some such than that the their theirs them themselves then there these they this those through thus too under until upon very was were what when where whether which while who whom whose why will with within without would yet you your yours yourself yourselves one two three four five first second third new old good great well back come came comes coming going gone goes get gets got take took taken give gave given say says saying see saw seen seem seems still thing things way ways day days time times year years man men people really actually know known think thought want wanted need needed look looked looks tell told let's that's don't it's i'm you're we're they're isn't didn't doesn't can't won't""".split()),
 'por': set("""ainda além ambos ante antes após até bem cada como contra com cuja cujo dela dele deles delas depois desde dessa desse desta deste disso disto durante ela elas ele eles ainda embora entre então era eram essa esse essas esses esta estas está estão este estes estava estavam foi foram fora fosse há isso isto já jamais lhe lhes mais mas mesmo meu meus minha minhas muito muitos nada nas nem nenhum nessa nesse nesta neste nós nossa nosso nossas nossos num numa não nos onde ora outra outras outro outros para pela pelas pelo pelos pois por porque porém qual quais quando quanto quantos que quem sem ser seria seu seus sua suas são sob sobre também tanto tão tem têm tenho teu teus tua tuas uma umas uns você vocês vos aquele aquela aquilo aqui aí ali assim agora então todo toda todos todas tudo isso fazer feito fez faz dizer disse diz dia dias vez vezes ano anos coisa coisas pessoa pessoas pode podem podia poder pois ter tinha tinham tido vai vão vamos vem vêm ver visto vou vem""".split()),
 'spa': set("""algo algún alguna algunas alguno algunos ante antes aquel aquella aquello aquí así aunque bajo bien cada como con contra cual cuales cuando cuanto cuyo de del desde donde dos durante ella ellas ello ellos entre era eran eres es esa esas ese eso esos esta está están estas este esto estos fue fueron gran ha había han hasta hay la las le les lo los mas más me mi mientras mis mucho muchos muy nada ni no nos nosotros nuestra nuestro nuestros nunca otra otras otro otros para pero poco por porque pues que quien quienes se sea según ser si sí sido sin sino sobre sois somos son soy su sus también tan tanto te tiene tienen todo toda todas todos tras tu tus un una uno unos usted ustedes vosotros vuestro y ya yo cosa cosas día días vez veces año años persona personas puede pueden hacer hace hizo dijo dice tiene""".split()),
}
NOISE = set("""página paginas página páginas pagina pdf captura chapter chapters capítulo capitulo verse verses vers versículo versículos copyright http https www com org html isbn press publishing university lesson lição lección sabbath sabado sábado amen chap ibid idem nrsv typed untitled appendix apêndice commentary editor editors bulletin assn leaflet notebook selecto seleto quoted miscellaneous manuscript release releases reproduction reproduced eproduced reproduce prohibited permission issn nkjv kjv niv esv digest adventistreview digitalcommon davarlogo volumen semestre número numero diciembre julio enero junio speaker equipo universitário kerygma unasp laughter applause aplausos aplauso música music musica amém andrew andrews digitalcommons edu cooranbong""".split())

WORD = re.compile(r"[^\W\d_]{2,}", re.U)

def _topics(fname, var):
    t = open(os.path.join(ROOT, 'data', fname), encoding='utf-8').read()
    i = t.index(var + '=') + len(var) + 1
    return json.JSONDecoder().raw_decode(t[i:])[0]

def lexicon():
    """Nomes de temas bíblicos (Nave, Torrey, Thompson; e a tradução portuguesa) para dar peso a temas reconhecíveis."""
    en, pt = set(), set()
    for fname, var in (('nave_refs.js', 'window.NAVE_TOPICS'), ('torrey_refs.js', 'window.TORREY_TOPICS'), ('tcr_refs.js', 'window.TCR_TOPICS')):
        try:
            for t in _topics(fname, var):
                en.add(t[0].lower().strip())
        except Exception as e:
            print('aviso: léxico', fname, e, file=sys.stderr)
    try:
        pt.update(v.lower().strip() for v in json.load(open(os.path.join(ROOT, 'data', 'tcr_pt.json')))['names'].values())
    except Exception:
        pass
    return {'eng': en, 'por': pt, 'spa': set()}

def lang_key(l):
    l = (l or 'eng')[:3].lower()
    return l if l in STOP else 'eng'

WORDS_LEX = set()

def norm(w, lang):
    if w in WORDS_LEX: return w
    if lang == 'eng':
        if w.endswith('ies') and len(w) > 5: return w[:-3] + 'y'
        if w.endswith('s') and not w.endswith(('ss', 'us', 'is')) and len(w) > 4: return w[:-1]
        return w
    if w.endswith('ões') and len(w) > 5: return w[:-3] + 'ão'
    if w.endswith('ns') and len(w) > 4: return w[:-2] + 'm'
    if w.endswith('es') and len(w) > 5 and w[-3] in 'rz': return w[:-2]
    if w.endswith('s') and len(w) > 4 and not w.endswith(('is', 'us')): return w[:-1]
    return w

def singular(w, lang):
    """The singular of a plural word, ignoring the lexicon exemption in norm()."""
    if lang == 'eng':
        if w.endswith('ies') and len(w) > 5: return w[:-3] + 'y'
        if w.endswith('s') and not w.endswith(('ss', 'us', 'is')) and len(w) > 4: return w[:-1]
        return w
    if w.endswith('ões') and len(w) > 5: return w[:-3] + 'ão'
    if w.endswith('es') and len(w) > 5 and w[-3] in 'rz': return w[:-2]
    if w.endswith('s') and len(w) > 4 and not w.endswith(('is', 'us')): return w[:-1]
    return w

def tokens(text, lang):
    stop = STOP[lang]
    out = []
    for m in WORD.finditer(text.lower().replace('’', "'")):
        w = m.group()
        ok = len(w) >= 4 and w not in stop and w not in NOISE
        out.append(norm(w, lang) if ok else None)
    return out

def pretty(folder):
    return re.sub(r'\s+', ' ', folder.replace('-', ' ').replace('_', ' ')).strip().title()

def load_groups():
    g = {}
    def cat(f, key, field):
        try:
            for it in json.load(open(os.path.join(SB, f)))[key]:
                if it.get(field): g[it['id']] = it[field]
        except Exception: pass
    cat('magazines.json', 'issues', 'magazine'); cat('youtube.json', 'videos', 'channel')
    return g
GROUPS = load_groups()
_LEX_RAW = lexicon()
WORDS_LEX.update(w for ps in _LEX_RAW.values() for p in ps for w in WORD.findall(p.lower()))
def _norm_phrase(p, lang):
    return ' '.join(norm(w, lang) for w in WORD.findall(p.lower()))
LEX = {lang: {_norm_phrase(p, lang) for p in ps} for lang, ps in _LEX_RAW.items()}

def group_of(path, doc):
    rel = os.path.relpath(path, SB).split(os.sep)
    i = doc.get('id', '')
    if i in GROUPS: return GROUPS[i]
    if rel[0] in ('revistas', 'youtube'): return pretty(rel[1])
    if rel[0] == 'media': return (pretty(rel[1]) + ' · ' + pretty(rel[2])) if len(rel) > 3 else pretty(rel[1])
    t = re.sub(r'\s+[—-]\s+(PDF|OCR).*$', '', doc.get('title') or i)
    return t[:90]

def read(path):
    try:
        d = json.load(open(path))
    except Exception:
        return None
    if not d.get('references') or not d.get('lines'): return None
    return d

def pass1(args):
    opt, path = args
    d = read(path)
    if not d: return opt, None, None
    lang = lang_key(d.get('language'))
    seen = set()
    for line in d['lines']:
        for t in tokens(line, lang):
            if t: seen.add(t)
    return opt, lang, seen

IDF = {}  # (opt, lang) -> (N, {word: df})

def pass2(args):
    opt, path = args
    d = read(path)
    if not d: return None
    lang = lang_key(d.get('language'))
    N, df = IDF[(opt, lang)]
    lines = d['lines']
    toks = [tokens(l, lang) for l in lines]
    total = sum(len(t) for t in toks)
    uni = collections.Counter(); bi = collections.Counter()
    for tl in toks:
        prev = None
        for t in tl:
            if t:
                uni[t] += 1
                if prev: bi[prev + ' ' + t] += 1
            prev = t
    min_tf = 3 if total > 3000 else 2 if total > 400 else 1
    min_df = 2 if N < 60 else max(5, int(0.012 * N))
    lex = LEX[lang]
    def idf(w):
        if w not in df or df[w] < min_df: return 0
        if w in lex: return 2.2 * math.log(1 + N / df[w]) if df[w] <= 0.97 * N else 0
        return math.log(1 + N / df[w]) if df[w] <= 0.7 * N else 0
    cand = {}
    for w, c in uni.items():
        if c >= min_tf and idf(w) > 0: cand[w] = (1 + math.log(c)) * idf(w)
    for b, c in bi.items():
        if c >= max(min_tf, 2):
            a, w2 = b.split(' ')
            ia, ib = idf(a), idf(w2)
            if b in lex: cand[b] = (1 + math.log(c)) * 2.2 * 1.35 * (math.log(1 + N / min_df) if False else (ia + ib) / 2)
            elif ia and ib: cand[b] = (1 + math.log(c)) * (ia + ib) / 2 * 1.35
    best = sorted(cand.items(), key=lambda x: -x[1])
    chosen = []; used = set()
    for k, s in best:
        parts = k.split(' ')
        if len(parts) == 1 and k in used: continue
        chosen.append((k, s)); used.update(parts)
        if len(chosen) >= (20 if total > 400 else 6): break
    if not chosen: return None
    # «horn» and «horns» are one theme: fold a plural into its singular when the singular
    # is also a word of this shelf, and count each document once
    def canon(k):
        return ' '.join(singular(w, lang) if singular(w, lang) in df else w for w in k.split(' '))
    merged = collections.OrderedDict()
    for k, s in chosen:
        c = canon(k)
        m = merged.setdefault(c, [0, []])
        m[0] = max(m[0], s); m[1].append(k)
    chosen = [(c, m[0], m[1]) for c, m in merged.items()]
    # line -> verses
    by_line = collections.defaultdict(set)
    for ref, idxs in d['references'].items():
        for ix in idxs: by_line[ix].add(ref)
    grp = group_of(path, d)
    out = []
    for k, s, variants in chosen:
        hit = set()
        for v in variants:
            parts = v.split(' ')
            hit.update(i for i, tl in enumerate(toks) if parts[0] in tl and (len(parts) == 1 or any(tl[j] == parts[0] and j + 1 < len(tl) and tl[j + 1] == parts[1] for j in range(len(tl)))))
        verses = collections.Counter()
        for i in sorted(hit):
            for j in range(i - 4, i + 5):
                for r in by_line.get(j, ()): verses[r] += 1
        if verses: out.append((k, s, list(verses.items())))
    return opt, lang, grp, d.get('title') or d.get('id'), out

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--limit', type=int, default=0); ap.add_argument('--only'); ap.add_argument('--workers', type=int, default=12)
    a = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)
    files = []
    for opt, label, pats in OPTIONS:
        if a.only and opt != a.only: continue
        ps = sorted({p for pat in pats for p in glob.glob(os.path.join(SB, pat), recursive=True)})
        if a.limit: ps = ps[:a.limit]
        files += [(opt, p) for p in ps]
        print(opt, len(ps), 'ficheiros', flush=True)
    t0 = time.time()
    with Pool(a.workers) as pool:
        dfs = collections.defaultdict(lambda: [0, collections.Counter()])
        for n, (opt, lang, seen) in enumerate(pool.imap_unordered(pass1, files, chunksize=8)):
            if seen is None: continue
            e = dfs[(opt, lang)]; e[0] += 1; e[1].update(seen)
            if n % 2000 == 0: print('passo 1', n, len(files), round(time.time() - t0), 's', flush=True)
        for k, (N, c) in dfs.items(): IDF[k] = (N, dict(c))
        print('IDF pronto', {k: v[0] for k, v in IDF.items()}, round(time.time() - t0), 's', flush=True)
    # fork after IDF is filled, so workers inherit it
    new = lambda: {'items': 0, 'score': 0.0, 'groups': collections.defaultdict(lambda: {'items': 0, 'verses': collections.Counter()})}
    agg = collections.defaultdict(lambda: collections.defaultdict(new))  # (opt, lang) -> keyword -> data
    with Pool(a.workers) as pool:
        for n, res in enumerate(pool.imap_unordered(pass2, files, chunksize=8)):
            if n % 2000 == 0: print('passo 2', n, len(files), round(time.time() - t0), 's', flush=True)
            if not res: continue
            opt, lang, grp, title, out = res
            for k, sc, verses in out:
                e = agg[(opt, lang)][k]
                e['items'] += 1; e['score'] += sc
                g = e['groups'][grp]; g['items'] += 1
                for r, c in verses: g['verses'][r] += c
    labels = {o: l for o, l, _ in OPTIONS}
    index = []
    for opt, label, _ in OPTIONS:
        if a.only and opt != a.only: continue
        themes = []
        for (o, lang), kws in agg.items():
            if o != opt: continue
            n_docs = IDF[(opt, lang)][0]
            need = 2 if n_docs < 150 else 3  # a theme cited by one item is not a way to browse
            ranked = sorted(((k, e) for k, e in kws.items() if e['items'] >= need), key=lambda x: (-x[1]['items'], -x[1]['score']))[:450]
            for k, e in ranked:
                groups = sorted(e['groups'].items(), key=lambda x: -sum(x[1]['verses'].values()))[:8]
                themes.append({
                    'name': k, 'lang': lang, 'items': e['items'],
                    'groups': [{'name': g, 'items': v['items'], 'verses': [r for r, _ in v['verses'].most_common(40)]} for g, v in groups],
                })
        themes.sort(key=lambda t: (-t['items'], t['name']))
        json.dump({'version': 1, 'option': opt, 'label': label, 'themes': themes}, open(os.path.join(OUT, opt + '.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
        index.append({'id': opt, 'label': label, 'themes': len(themes)})
        print('escrito', opt, len(themes), 'temas', flush=True)
    if not a.only:
        json.dump({'version': 1, 'options': index}, open(os.path.join(OUT, 'index.json'), 'w'), ensure_ascii=False)
    print('feito em', round(time.time() - t0), 's')

if __name__ == '__main__':
    main()
