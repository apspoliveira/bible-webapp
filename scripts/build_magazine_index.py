#!/usr/bin/env python3
"""Índice do que há nas revistas: um registo por artigo (título, autor, ano, temas).

Lê data/study-books/revistas/*/*.json e escreve data/study-books/magazine-index.json
(ignorado pelo git, como o resto da pasta), que a página /app/biblioteca/revistas lê.
Correr depois de importar revistas:  python3 scripts/build_magazine_index.py
"""
import glob
import json
import os
import re
import unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BOOKS = os.path.join(ROOT, 'data', 'study-books')
OUT = os.path.join(BOOKS, 'magazine-index.json')

# (nome em português, palavras em inglês, português e espanhol, sem acentos)
THEMES = [
    ('Sábado', r'sabbaths?(?! school)|sabado|sabatico|reposo|seventh day'),
    ('Santuário e juízo', r'sanctuar\w*|santuari\w*|judg(e?)ment|juizo|juicio|1844|azazel|atonement|expiacao|expiacion|high priest'),
    ('Segunda vinda', r'second coming|advent hope|return of christ|segunda vinda|volta de (jesus|cristo)|segunda venida|millenni\w+|milenio'),
    ('Profecia: Daniel e Apocalipse', r'prophec\w*|prophetic|profec\w*|profetic\w*|daniel|revelation|apocalip\w*|antichrist|anticristo|beast|babylon|babilonia|three angels|tres anjos'),
    ('Salvação e graça', r'salvation|salvacao|salvacion|grace|graca|gracia|justification|justificacao|justificacion|righteousness|redemption|redencao|forgiv\w*|perdao|gospel|evangelho|evangelio'),
    ('Jesus Cristo', r'christ|cristo|jesus|messiah|messias|mesias|calvary|calvario|cross|cruz|resurrection|ressurreicao|resurreccion'),
    ('Deus e o Espírito Santo', r'trinity|trindade|trinidad|holy spirit|espirito santo|espiritu santo|the father|deus pai'),
    ('Criação e ciência', r'creat\w+|criacao|creacion|evolution\w*|evolucao|evolucion|genesis|flood|diluvio|fossils?|geolog\w*|science|ciencia|darwin\w*|carbon'),
    ('Morte e vida eterna', r'death|dead|morte|mortos|muerte|muertos|immortal\w*|imortal\w*|inmortal\w*|hell|inferno|infierno|eternal life|vida eterna|spiritualism|espiritismo|espiritualismo'),
    ('Lei de Deus', r'law of god|ten commandments|commandments?|mandamentos?|mandamientos?|lei de deus|ley de dios|covenants?|alianca|pacto'),
    ('Oração e vida espiritual', r'pray\w*|oracao|oracion|devotion\w*|devocional|faith|fe|trust|confianca|revival|reavivamento|avivamiento|discipleship|discipulado|worship|adoracao|adoracion'),
    ('Família e casamento', r'family|families|familia|marriage|casamento|matrimonio|husbands?|wives|parents?|pais e filhos|children|criancas|ninos|divorce|divorcio'),
    ('Jovens e educação', r'youth|young people|jovens|juventude|jovenes|educat\w+|educacao|educacion|schools?|escolas?|students?|universit\w+'),
    ('Saúde', r'health\w*|saude|salud|diet\w*|dieta|vegetarian\w*|temperance|temperanca|alcohol|alcool|tobacco|medical|medic\w+|depress\w+|ansiedade|anxiety|stress'),
    ('Missão e evangelismo', r'mission\w*|missao|mision\w*|evangelis\w+|outreach|church plant\w*|witness\w*|testemunh\w*'),
    ('Igreja e liderança', r'church|igreja|iglesia|pastor\w*|elders?|anciaos?|ancianos?|leader\w*|lider\w*|ministry|ministerio|preach\w*|pregacao|predicacion|sermons?|sermao|tithe\w*|dizimo|diezmo|stewardship|mordomia'),
    ('Ellen G. White e pioneiros', r'ellen (g )?white|spirit of prophecy|espirito de profecia|espiritu de profecia|pioneers?|pioneiros|pioneros|william miller|james white'),
    ('História e arqueologia', r'history|historia|histor\w+|reformation|reforma|reformers?|archaeolog\w*|arqueolog\w*|ancient|antig[oa]s?|excavations?'),
    ('Interpretação da Bíblia', r'hermeneutic\w*|exegesis|exegese|interpret\w+|translation|traducao|hebrew|hebraic\w*|greek|grego|manuscripts?|canon|inspiration|inspiracao|inspiracion|scripture|escrituras?'),
    ('Sociedade e liberdade religiosa', r'religious liberty|liberdade religiosa|libertad religiosa|freedom|politic\w*|war|guerra|society|sociedade|sociedad|slavery|racism|racismo|poverty|pobreza|women|mulher(es)?|mujer(es)?|ecumen\w*|catholic\w*|catolic\w*|papa\w*|islam\w*|muslim\w*'),
]
PATTERNS = [re.compile(r'\b(?:%s)\b' % words) for _, words in THEMES]

# títulos que não dizem nada do artigo: número de página, nome de ficheiro, «Lesson 5»
NOISE = re.compile(r'^(?:(?:page|pagina|p[aá]gina|lesson|li[cç][aã]o|lecci[oó]n|parte?)\s*\d+(?:\s*mobile)?|[\d\W_]+|.*\b[A-Z]{2,4} (?:[A-Z]{3} )?\d{4}\b.*|\S*_\S*|cover|contents|table of contents|front ?matter|back ?matter|editorial|index|title page|masthead|book reviews?|dissertation abstracts?|news|letters?)$', re.I)


def plain(text):
    text = unicodedata.normalize('NFKD', text.lower()).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', ' ', text)


def themes_of(title, body):
    """Até três temas: os do título; sem eles, os que o texto repete muito."""
    head = plain(title)
    found = [i for i, p in enumerate(PATTERNS) if p.search(head)]
    if found:
        return found[:3]
    text = plain(body)
    words = text.count(' ') + 1
    scores = [(len(p.findall(text)), i) for i, p in enumerate(PATTERNS)]
    return [i for n, i in sorted(scores, reverse=True)[:2] if n >= 4 and n * 1000 >= words * 4]


def year_of(*texts):
    for text in texts:
        found = re.search(r'(?<!\d)(1[89]\d\d|20[0-4]\d)(?!\d)', str(text or ''))
        if found:
            return int(found.group(1))
    return 0


def main():
    magazines, issues, articles = {}, [], []
    catalog = json.load(open(os.path.join(BOOKS, 'magazines.json'), encoding='utf-8'))
    names = {item['id']: item['magazine'] for item in catalog.get('issues', [])}
    for path in sorted(glob.glob(os.path.join(BOOKS, 'revistas', '*', '*.json'))):
        try:
            with open(path, encoding='utf-8') as handle:
                data = json.load(handle)
            name = names.get(data['id'])
            if not name:
                continue
            lines, sections = data.get('lines', []), data.get('sections', [])
            # as páginas soltas de um sítio (adra.org, andrews.edu…) juntam-se num só grupo
            if re.fullmatch(r'[\w-]+(\.[\w-]+)+', name):
                name = 'Sítios adventistas'
            mag = magazines.setdefault(name, {'name': name, 'issues': 0, 'articles': 0, 'from': 0, 'to': 0, 'n': len(magazines)})
            meta = {a.get('start'): a for a in data.get('articles') or [] if isinstance(a, dict)}
            issue = len(issues)
            year = year_of(data['title'], data['id'])
            issues.append([data['id'], data['title'], mag['n'], year])
            mag['issues'] += 1
            seen = set()
            for k, section in enumerate(sections):
                title = ' '.join(re.sub(r'[\x00-\x1f\x7f-\x9f\ue000-\uf8ff\ufffd]', ' ', str(section.get('title', ''))).split()).replace('“ ', '“')
                start = section.get('start', 0)
                if len(title) < 4 or NOISE.match(title) or title.lower() in seen:
                    continue
                seen.add(title.lower())
                end = sections[k + 1].get('start', len(lines)) if k + 1 < len(sections) else len(lines)
                body = ' '.join(lines[start:end])
                if len(body) < 400:
                    continue
                info = meta.get(start, {})
                y = year_of(info.get('date')) or year
                articles.append([issue, start, title[:200], str(info.get('author') or '')[:80], y, themes_of(title, body)])
                mag['articles'] += 1
                if y:
                    mag['from'] = min(mag['from'] or y, y)
                    mag['to'] = max(mag['to'], y)
        except (OSError, ValueError, KeyError) as error:
            print('ignorado', os.path.basename(path), error)
    ordered = sorted(magazines.values(), key=lambda m: m['n'])
    for mag in ordered:
        del mag['n']
    out = {'version': 1, 'themes': [t[0] for t in THEMES], 'magazines': ordered, 'issues': issues, 'articles': articles}
    with open(OUT + '.tmp', 'w', encoding='utf-8') as handle:
        json.dump(out, handle, ensure_ascii=False, separators=(',', ':'))
    os.replace(OUT + '.tmp', OUT)
    themed = sum(1 for a in articles if a[5])
    print(f'{len(ordered)} revistas, {len(issues)} números, {len(articles)} artigos ({themed} com tema), {os.path.getsize(OUT) / 1e6:.1f} MB')
    for i, (name, _) in enumerate(THEMES):
        print(f'  {sum(1 for a in articles if i in a[5]):6d}  {name}')


if __name__ == '__main__':
    main()
