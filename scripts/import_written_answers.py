"""Builds frontend/src/data/escrita/ (one JSON per New Testament book + index.json) with the written-answer questions
from the Portuguese unfoldingWord Translation Questions (CC BY-SA 4.0, via github.com/BibleAquifer/UWTranslationQuestions):
one question and its model answer per passage, in the order of the Bible.
    python scripts/import_written_answers.py <folder with 40.json ... 66.json from por/json/>
Rows are [chapter, verse, lastVerse, question, answer]."""
import glob, html, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bible = {b['name']: b for b in json.load(open(os.path.join(ROOT, 'data/bible_pt.json')))}
NAMES = [b['name'] for b in json.load(open(os.path.join(ROOT, 'data/bible_pt.json')))][39:]
dest = os.path.join(ROOT, 'frontend/src/data/escrita')
os.makedirs(dest, exist_ok=True)
for old in glob.glob(os.path.join(dest, '*.json')): os.remove(old)
index = []
for n, name in enumerate(NAMES):
    f = os.path.join(sys.argv[1], f'{40 + n}.json')
    if not os.path.exists(f): continue
    rows = []
    for r in json.load(open(f)):
        m = re.match(r'(\d{2})(\d{3})(\d{3})(?:-(\d{2})(\d{3})(\d{3}))?$', r['index_reference'])
        q = re.search(r'<strong>(.*?)</strong>', r['content'], re.S)
        if not m or not q: continue
        ch, v1, v2 = int(m[2]), int(m[3]), int(m[6]) if m[5] and int(m[5]) == int(m[2]) else int(m[3])
        answer = re.sub(r'<[^>]+>', ' ', r['content'].split('</strong>', 1)[1])
        clean = lambda t: ' '.join(html.unescape(re.sub(r'<[^>]+>', ' ', t)).split())
        a, question = clean(answer), clean(q.group(1))
        try: bible[name]['chapters'][ch - 1][v1 - 1]
        except IndexError: continue
        if len(question) > 3 and len(a) > 3: rows.append([ch, v1, max(v1, v2), question, a])
    rows.sort(key=lambda x: (x[0], x[1]))
    json.dump(rows, open(os.path.join(dest, f'{n:02d}.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    index.append({'name': name, 'file': f'{n:02d}', 'count': len(rows)})
json.dump(index, open(os.path.join(dest, 'index.json'), 'w'), ensure_ascii=False)
print(sum(i['count'] for i in index), 'questions in', len(index), 'books')
