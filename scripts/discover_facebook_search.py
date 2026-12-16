#!/usr/bin/env python3
"""Finds Adventist pages with Facebook's own search (facebook.com/search/pages), in a headless Chrome with the person's
own session (the one the importer already uses). For every place and every term it searches, keeps the pages whose name
says Adventist and appends the new ones to data/facebook/pages.txt at once (a stop keeps what was found; the searches
done are remembered in data/facebook/search-state.json, so it can be resumed). Slow on purpose (long pauses): Facebook
can flag an account that searches too fast.
  PYTHONPATH=scripts .venv/bin/python scripts/discover_facebook_search.py [--pause 25] [--max-queries N] [--dry-run]
"""
import argparse, datetime, fcntl, json, random, re, subprocess, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import chrome_guard  # noqa: E402
import discover_youtube_channels as places  # noqa: E402
import facebook_account  # noqa: E402
import instagram_account  # noqa: E402
import social_lists  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
STATE = ROOT / "data" / "facebook" / "search-state.json"
ADVENTIST = re.compile(r"iasd|advent|s[eé]timo dia|7[ºo°]? dia|\bsda\b|\basi\b|desbravador|escola sabatina|aventureiros|\badra\b|hope channel|3abn|amazing facts|voice of prophecy|novo tempo|nuevo tiempo|voz da profecia|adventista", re.I)
BRAZIL = "Rio de Janeiro;São Paulo;Belo Horizonte;Salvador;Brasília;Curitiba;Fortaleza;Recife;Porto Alegre;Manaus;Belém;Goiânia;Campinas;São Luís;Maceió;Natal;Teresina;João Pessoa;Campo Grande;Cuiabá;Florianópolis;Vitória;Aracaju;Porto Velho;Rio Branco;Macapá;Boa Vista;Palmas;Santos;Niterói;Londrina;Joinville;Ribeirão Preto;Uberlândia;Sorocaba;Juiz de Fora;Feira de Santana;Itabuna;Ilhéus;Petrolina;Caxias do Sul;Blumenau;Maringá;Cascavel;Santarém;Mossoró;Campina Grande;Vitória da Conquista;Montes Claros;Bauru".split(";")
WORLD = "Angola;Moçambique;Cabo Verde;Guiné-Bissau;São Tomé;Timor;Macau;Luxembourg;France;Paris;Suisse;Canada;Toronto;USA;New York;Newark;Boston;Orlando;Miami;Brazilian church;Spain;Madrid;México;Argentina;Chile;Perú;Colombia;Venezuela;Philippines;Nigeria;Ghana;Kenya;Uganda;Zimbabwe;South Africa;India;Jamaica;Haiti;Australia;UK London;Germany;Romania;Russia;Ukraine;Poland;Italy;Kenya Nairobi;Tanzania;Zambia;Malawi;Rwanda;Cameroon;Korea;Indonesia".split(";")
TERMS = ["igreja adventista {p}", "IASD {p}", "adventistas {p}"]
GLOBAL = ["igreja adventista do sétimo dia", "Seventh-day Adventist church", "Adventist", "adventistas", "IASD", "escola sabatina", "desbravadores", "aventureiros adventistas", "jovens adventistas", "ministério jovem adventista", "ministério da mulher adventista", "ministério da família adventista", "rádio adventista", "hope channel", "Adventist youth", "Adventist Pathfinders", "Adventist pastor", "adventist sermon", "iglesia adventista", "juventud adventista", "colégio adventista", "universidade adventista", "ADRA", "Adventist Review", "Adventist news", "Sabbath School", "Adventist Bible study", "Adventist evangelism", "Adventist women's ministries", "Adventist music"]


def search(query):
    cookies = instagram_account.firefox_cookies("facebook.com", ("c_user", "xs"))
    process = subprocess.Popen(chrome_guard.limited(["node", str(ROOT / "scripts" / "facebook_search.mjs"), query, "10"]),
                               stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)
    try:
        output = process.communicate(json.dumps({"cookies": cookies}), timeout=200)[0]
    except subprocess.TimeoutExpired:
        facebook_account.stop_process(process)  # not a kill: it has to close its Chrome
        raise RuntimeError("tempo esgotado")
    rows = []
    for line in output.splitlines():
        try:
            o = json.loads(line)
        except ValueError:
            continue
        if "error" in o:
            raise RuntimeError(o["error"])
        if "page" in o:
            rows.append(o["page"])
    return rows


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--pause", type=float, default=25)
    ap.add_argument("--max-queries", type=int, default=0)
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    pt = list(dict.fromkeys(p.strip() for p in places.PLACES if p.strip()))
    local = [t.format(p=p) for p in pt + BRAZIL + WORLD for t in TERMS]
    random.Random(5).shuffle(local)
    queries = GLOBAL + local
    try:
        state = json.loads(STATE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        state = {"done": []}
    done = set(state["done"])
    known = {e["key"] for e in social_lists.read("facebook")}
    todo = [q for q in queries if q not in done]
    if args.max_queries:
        todo = todo[:args.max_queries]
    print("%d pesquisas por fazer; %d páginas já na lista" % (len(todo), len(known)), flush=True)
    lock = open(STATE.with_suffix(".lock"), "w")
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        print("Já há uma pesquisa de páginas a correr.", flush=True)
        return
    added = failures = 0
    for n, query in enumerate(todo, 1):
        chrome_guard.sweep()
        while chrome_guard.reading():  # one heavy job at a time
            time.sleep(60)
        try:
            rows = search(query)
            failures = 0
        except (RuntimeError, OSError) as error:
            failures += 1
            print("[%d/%d] erro em «%s»: %s" % (n, len(todo), query, str(error)[:120]), flush=True)
            if failures >= 3:
                print("Erros seguidos (sessão pedida ou limite): paro; retoma daqui.", flush=True)
                break
            time.sleep(120 * failures)
            continue
        fresh = 0
        for row in rows:
            if not ADVENTIST.search(row["name"]):
                continue
            url = "https://www.facebook.com/" + row["slug"]
            entry = social_lists.entry_of("facebook", url)
            key = entry["key"] if entry else row["slug"].lower()
            if key in known:
                continue
            known.add(key)
            fresh += 1
            added += 1
            name = re.sub(r"\s+", " ", row["name"]).strip()[:70]
            if not args.dry_run:
                with social_lists.FILES["facebook"].open("a", encoding="utf-8") as h:
                    if added == 1:
                        h.write("\n# Encontradas por discover_facebook_search.py (%s)\n" % datetime.date.today().strftime("%d-%m-%Y"))
                    h.write("%s - %s\n" % (name, url))
        if not args.dry_run:
            done.add(query)
            state["done"] = sorted(done)
            STATE.write_text(json.dumps(state, ensure_ascii=False), encoding="utf-8")
        print("[%d/%d] %s: %d resultados, %d novas (total %d)" % (n, len(todo), query, len(rows), fresh, added), flush=True)
        time.sleep(args.pause + random.random() * args.pause)
    print("Acrescentadas a pages.txt: %d" % added, flush=True)


if __name__ == "__main__":
    main()
