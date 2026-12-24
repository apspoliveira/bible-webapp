#!/usr/bin/env python3
"""A short, ordered page of the Academia.edu documents worth downloading by hand: those whose title points to Bible-heavy theology.

  PYTHONPATH=scripts .venv/bin/python scripts/academia_priority_list.py [quantos=150]

Writes importer/academia-lista.html (opens at http://localhost:8792/academia-lista.html) (open it in Firefox, logged in to Academia.edu: tick each document once it is in
Transferências; the ticks stay in the browser). Then run academia_list_from_saved.py and import_academia_downloads.py.
Nothing is fetched from the network.
"""
import html
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIST = ROOT / "data" / "academia" / "seventh-day-adventist-theology.json"
OUT = ROOT / "importer" / "academia-lista.html"

GOOD = {  # words in a title (accents removed) -> weight
    3: "daniel apocalypse apocalipse revelation revelacion sanctuary santuario santuary atonement expiacion expiacao judgment judgement juizo juicio sabbath sabado "
       "sábado ellen exegesis exegese exegetical hermeneutic hermeneutics hermeneutica prophecy profecia profetica prophetic eschatology escatologia remnant remanente "
       "antichrist anticristo trinity trindade trinidad justification justificacao justificacion covenant pacto alianca atonement resurrection ressurreicao resurreccion "
       "millennium milenio armageddon creation criacao creacion genesis".split(),
    2: "isaiah isaias ezekiel ezequiel jeremiah jeremias hebrews hebreus hebreos romans romanos matthew mateus mateo john joao juan paul pablo paulo christ cristo "
       "jesus gospel evangelio evangelho law lei ley salvation salvacao salvacion grace graca gracia faith fe sin pecado pecado death muerte morte soul alma "
       "hell inferno infierno temple templo priesthood sacerdocio sacerdocio daniel psalm salmo salmos proverbs proverbios scripture escritura escrituras biblical "
       "biblico biblica bible biblia theology teologia text texto doctrine doutrina doctrina adventist adventista".split(),
}
BAD = "review reseña resenha interview entrevista editorial education educacion educacao teachers professores school escola students estudantes church planting "\
      "plantio plantacion ministry gender mission statistics pastoral leadership lideranca liderazgo health salud saude finance conference newsletter obituary "\
      "university universidad universidade survey perceptions".split()


def plain(text):
    return re.sub(r"[^a-z0-9 ]+", " ", unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower())


def score(title):
    words = set(plain(title).split())
    value = sum(w for w, group in ((w, g) for g, ws in GOOD.items() for w in ws) if False)
    for weight, group in GOOD.items():
        value += weight * len(words & {plain(w).strip() for w in group})
    value -= 3 * len(words & {plain(w).strip() for w in BAD})
    if re.search(r"\b(\w+ )?\d+(:\d+)?\b", title) and re.search(r"\d{1,2}:\d{1,3}", title):
        value += 2  # a title with a Bible reference (e.g. Rev. 16:16)
    if len(title) < 15 or "view paper" in title.lower():
        value -= 10
    return value


def main():
    count = int(sys.argv[1]) if len(sys.argv) > 1 else 150
    docs = [d for d in json.loads(LIST.read_text(encoding="utf-8"))["documents"] if d["status"] in ("to-download", "no-open-copy") and d.get("title")]
    ranked = sorted(((score(d["title"]), d) for d in docs), key=lambda p: (-p[0], p[1]["title"]))[:count]
    rows = "\n".join(
        f'<li><label><input type="checkbox" data-id="{d["id"]}"> <a href="{html.escape(d["url"])}" target="_blank" rel="noopener noreferrer">{html.escape(d["title"])}</a>'
        f' <small>({s})</small></label></li>' for s, d in ranked)
    OUT.write_text(f"""<!DOCTYPE html><html lang="pt"><head><meta charset="utf-8"><title>Academia.edu: para descarregar</title>
<style>body{{font:16px/1.5 system-ui;max-width:56rem;margin:2rem auto;padding:0 1rem}}li{{margin:.35rem 0;list-style:none}}small{{color:#777}}
li.done a{{text-decoration:line-through;color:#888}}</style></head><body>
<p><a href="academia.html">← Importar da Academia.edu</a></p><h1>Academia.edu: descarregar à mão ({len(ranked)} de {len(docs)})</h1>
<p>Ordenados pelo título (teologia com muita Bíblia primeiro). Abra cada ligação com o login do Academia.edu, carregue em «Download» e marque a caixa. O PDF deve ficar em Transferências.
Depois: <code>academia_list_from_saved.py</code> e <code>import_academia_downloads.py</code>.</p>
<p id="n"></p><ul>
{rows}
</ul><script>
var key='academiaPrioridade',done=JSON.parse(localStorage.getItem(key)||'{{}}');
function paint(){{var c=0;document.querySelectorAll('input[data-id]').forEach(function(i){{i.checked=!!done[i.dataset.id];i.closest('li').classList.toggle('done',i.checked);c+=i.checked}});document.getElementById('n').textContent=c+' marcados.'}}
document.addEventListener('change',function(e){{var i=e.target;if(i.dataset.id){{if(i.checked)done[i.dataset.id]=1;else delete done[i.dataset.id];localStorage.setItem(key,JSON.stringify(done));paint()}}}});paint();
</script></body></html>""", encoding="utf-8")
    print(len(ranked), "->", OUT)
    for s, d in ranked[:12]:
        print(s, d["title"][:80])


if __name__ == "__main__":
    main()
