#!/usr/bin/env python3
"""Finds Adventist church channels of Portugal on YouTube and adds the new ones to data/youtube/channels.txt.

YouTube has no channel search that yt-dlp can use, so this searches videos («igreja adventista <place>»,
«IASD <place> culto»…) for every place of Portugal and reads which channel each result belongs to. A channel is
kept when its name looks Adventist and Portuguese (a place of Portugal in the name, or manual_transcripts.region_of
says "pt"). Kept channels already in channels.txt (same channel id or same name) are skipped; the new ones are
appended under a dated comment, so canais.html shows them as new. Everything else found is noted in
data/youtube/discovery-state.json (candidates) for a look by hand.

It can be stopped at any time and resumed: the queries done are remembered. Use --dry-run to only look.
  PYTHONPATH=scripts .venv/bin/python scripts/discover_youtube_channels.py [--limit 40] [--pause 4] [--dry-run]
"""
import argparse
import datetime
import json
import random
import re
import sys
import time
import unicodedata
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import manual_transcripts  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
CHANNELS = ROOT / "data" / "youtube" / "channels.txt"
STATE = ROOT / "data" / "youtube" / "discovery-state.json"

# Districts, cities and towns of Portugal (continent and islands), with the places where Adventist churches are
PLACES = """Portugal;Lisboa;Porto;Braga;Coimbra;Viseu;Faro;Setúbal;Aveiro;Leiria;Santarém;Évora;Beja;Portalegre;Castelo Branco;
Guarda;Bragança;Vila Real;Viana do Castelo;Funchal;Ponta Delgada;Angra do Heroísmo;Horta;Madeira;Açores;Algarve;
Amadora;Odivelas;Loures;Sintra;Cascais;Oeiras;Almada;Seixal;Barreiro;Moita;Montijo;Alcochete;Palmela;Sesimbra;Sines;
Vila Franca de Xira;Alhandra;Mafra;Torres Vedras;Caldas da Rainha;Peniche;Óbidos;Alcobaça;Nazaré;Marinha Grande;
Pombal;Figueira da Foz;Tomar;Torres Novas;Abrantes;Entroncamento;Ourém;Fátima;Rio Maior;Cartaxo;Almeirim;Benavente;
Matosinhos;Maia;Gondomar;Valongo;Vila Nova de Gaia;Gaia;Avintes;Espinho;Santa Maria da Feira;Ovar;Oliveira de Azeméis;
São João da Madeira;Vale de Cambra;Arouca;Paredes;Penafiel;Marco de Canaveses;Amarante;Felgueiras;Lousada;Paços de Ferreira;
Santo Tirso;Trofa;Póvoa de Varzim;Vila do Conde;Barcelos;Guimarães;Vizela;Fafe;Famalicão;Vila Nova de Famalicão;Esposende;
Chaves;Mirandela;Macedo de Cavaleiros;Miranda do Douro;Valença;Valença do Minho;Monção;Ponte de Lima;Caminha;Viana;
Lamego;Régua;Tondela;Santa Comba Dão;Mangualde;Nelas;Oliveira do Hospital;Seia;Covilhã;Fundão;Belmonte;Guarda;Sabugal;
Castelo Branco;Idanha;Portalegre;Elvas;Estremoz;Vila Viçosa;Évora;Montemor-o-Novo;Redondo;Reguengos;Moura;Serpa;Beja;
Odemira;Santiago do Cacém;Grândola;Alcácer do Sal;Vendas Novas;Lagos;Lagoa;Portimão;Albufeira;Loulé;Olhão;Tavira;Faro;
Silves;Vila Real de Santo António;Quarteira;Monchique;Aljezur;Ílhavo;Águeda;Anadia;Oliveira do Bairro;Mealhada;Cantanhede;
Condeixa;Miranda do Corvo;Lousã;Penela;Soure;Montemor-o-Velho;Figueira;Leiria;Batalha;Porto de Mós;Ansião;Alvaiázere;
Queluz;Massamá;Rio de Mouro;Agualva;Cacém;Mem Martins;Algueirão;Amora;Corroios;Charneca da Caparica;Costa da Caparica;
Laranjeiro;Pragal;Almada;Montijo;Alverca;Póvoa de Santa Iria;Sacavém;Moscavide;Camarate;Odivelas;Ramada;Pontinha;Lumiar;
Benfica;Carnide;Alvalade;Telheiras;Olivais;Marvila;Parque das Nações;Arroios;Roçadas;Graça;Campo Grande;Colombo;Algés;
Linda-a-Velha;Carnaxide;Paço de Arcos;Oeiras;Estoril;Parede;Carcavelos;Alcabideche;Tires;São Domingos de Rana;Funchal;
Machico;Santa Cruz;Câmara de Lobos;Ribeira Brava;Porto Santo;Ponta Delgada;Ribeira Grande;Lagoa Açores;Terceira;São Miguel;
Faial;Pico;Santa Maria;Graciosa;Flores;Corvo;São Jorge""".replace("\n", "").split(";")
TEMPLATES = ["igreja adventista {p}", "IASD {p} culto", "adventistas {p}", "igreja adventista do sétimo dia {p} sermão"]
ADVENTIST = re.compile(r"iasd|advent|s[eé]timo dia|\bsda\b|\basi\b|upad|uportugal|\bucp\b|escola sabatina|esperan[cç]a", re.I)


def fold(text):
    return unicodedata.normalize("NFKD", str(text or "")).encode("ascii", "ignore").decode().lower()


def read_state():
    try:
        return json.loads(STATE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {"done": [], "candidates": {}}


def write_state(state):
    STATE.write_text(json.dumps(state, ensure_ascii=False, indent=1), encoding="utf-8")


def known_channels():
    """(ids, normalised names) of the channels already in channels.txt."""
    ids, names = set(), set()
    lines = CHANNELS.read_text(encoding="utf-8").splitlines()
    excluded = CHANNELS.with_name("excluded.txt")  # removed on purpose: never add them again
    if excluded.exists():
        lines += excluded.read_text(encoding="utf-8").splitlines()
    for line in lines:
        if line.startswith("#") or " - http" not in line:
            continue
        name, url = line.rsplit(" - http", 1)
        names.add(re.sub(r"\W+", "", fold(name)))
        found = re.search(r"/channel/(UC[\w-]+)", url)
        if found:
            ids.add(found.group(1))
    return ids, names


def is_portuguese(name, place_words):
    folded = fold(name)
    if manual_transcripts.region_of(name) == "pt":
        return True
    if manual_transcripts.BRAZIL_PLACES.search(folded) or manual_transcripts.NOT_PORTUGAL.search(folded):
        return False
    return any(re.search(r"\b%s\b" % re.escape(word), folded) for word in place_words)


def append_channel(name, url, header):
    with CHANNELS.open("a", encoding="utf-8") as handle:
        if header:
            handle.write("\n# Canais de igrejas adventistas de Portugal encontrados por discover_youtube_channels.py (%s)\n" % datetime.date.today().strftime("%d-%m-%Y"))
        handle.write("%s - %s\n" % (name, url))


def search(yt_dlp, query, limit):
    options = {"quiet": True, "extract_flat": True, "socket_timeout": 25, "skip_download": True, "no_warnings": True}
    with yt_dlp.YoutubeDL(options) as ydl:
        return ydl.extract_info("ytsearch%d:%s" % (limit, query), download=False).get("entries") or []


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--limit", type=int, default=40, help="results per search (default 40)")
    parser.add_argument("--pause", type=float, default=4, help="seconds between searches (default 4)")
    parser.add_argument("--dry-run", action="store_true", help="look but do not touch channels.txt")
    parser.add_argument("--max-queries", type=int, default=0, help="stop after this many searches (0 = all)")
    args = parser.parse_args()
    import yt_dlp

    places = list(dict.fromkeys(p.strip() for p in PLACES if p.strip()))
    place_words = sorted({fold(p) for p in places if fold(p) not in ("portugal", "madeira", "santa cruz", "viana", "figueira")}, key=len, reverse=True)
    queries = [t.format(p=p) for p in places for t in TEMPLATES]
    random.Random(7).shuffle(queries)  # a stop halfway still covers all kinds of places
    state = read_state()
    done = set(state["done"])
    ids, names = known_channels()
    added = []
    failures = 0
    todo = [q for q in queries if q not in done]
    if args.max_queries:
        todo = todo[:args.max_queries]
    print("%d pesquisas por fazer (%d já feitas); %d canais já em channels.txt" % (len(todo), len(done), len(ids) + len(names)), flush=True)
    for number, query in enumerate(todo, 1):
        try:
            entries = search(yt_dlp, query, args.limit)
            failures = 0
        except Exception as error:  # noqa: BLE001 yt-dlp raises its own errors
            failures += 1
            print("[%d/%d] erro em «%s»: %s" % (number, len(todo), query, str(error)[:100]), flush=True)
            if failures >= 5:
                print("Demasiados erros seguidos: paro (volte a correr mais tarde, retoma daqui).", flush=True)
                break
            time.sleep(30 * failures)
            continue
        fresh = 0
        for entry in entries:
            cid, name = entry.get("channel_id"), (entry.get("channel") or entry.get("uploader") or "").strip()
            if not cid or not name or not ADVENTIST.search(name):
                continue
            slot = state["candidates"].setdefault(cid, {"name": name, "pt": is_portuguese(name, place_words), "queries": []})
            if query not in slot["queries"]:
                slot["queries"].append(query)
            key = re.sub(r"\W+", "", fold(name))
            if slot["pt"] and cid not in ids and key not in names:
                ids.add(cid)
                names.add(key)
                added.append((name, "https://www.youtube.com/channel/" + cid))
                if not args.dry_run:  # written at once: a stop halfway keeps what was found
                    append_channel(name, "https://www.youtube.com/channel/" + cid, header=len(added) == 1)
                fresh += 1
                print("   + %s" % name, flush=True)
        if not args.dry_run:
            done.add(query)
            state["done"] = sorted(done)
            write_state(state)
        print("[%d/%d] %s: %d resultados, %d canais novos (total %d)" % (number, len(todo), query, len(entries), fresh, len(added)), flush=True)
        time.sleep(args.pause + random.random() * args.pause)
    print("Acrescentados a channels.txt: %d%s" % (len(added), " (dry-run: nada escrito)" if args.dry_run else ""), flush=True)
    others = [v["name"] for v in state["candidates"].values() if not v["pt"]]
    print("Candidatos adventistas sem sinais de Portugal (para ver à mão em discovery-state.json): %d" % len(others), flush=True)


if __name__ == "__main__":
    main()
