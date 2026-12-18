"""Builds frontend/src/data/quiz-at-arc.tsv (Old Testament) and quiz-nt-arc.tsv (New Testament) from RomuloCSR/quiz-biblico-arc1911
(GPL-3.0): one JSON per book in perguntas/livros/NN-XXX.json. Lines: book, chapter:verse, question, correct, wrong answers joined
by «|», what to learn. The book name is taken from the file number (NN) so it matches data/bible_pt.json.
    python scripts/import_quiz_arc.py <folder with the 66 NN-XXX.json files>"""
import glob, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bible_list = json.load(open(os.path.join(ROOT, 'data/bible_pt.json')))
bible = {b['name']: b for b in bible_list}
lines = {'at': [], 'nt': []}
for f in sorted(glob.glob(os.path.join(sys.argv[1], '[0-9][0-9]-*.json'))):
    n = int(os.path.basename(f)[:2]) - 1
    book = bible_list[n]['name']
    for q in json.load(open(f)):
        m = re.search(r'(\d+):(\d+)', q['versiculo'])
        if not m: continue
        ch, v = int(m[1]), int(m[2])
        try: bible[book]['chapters'][ch - 1][v - 1]
        except IndexError: continue
        c = ord(q['correta']) - 65
        o = q['opcoes']
        lines['at' if n < 39 else 'nt'].append('\t'.join([book, f'{ch}:{v}', q['pergunta'], o[c], '|'.join(x for i, x in enumerate(o) if i != c), q['aprendizado']]))
for k, rows in lines.items():
    open(os.path.join(ROOT, f'frontend/src/data/quiz-{k}-arc.tsv'), 'w').write('\n'.join(rows) + '\n')
    print(k, len(rows))
