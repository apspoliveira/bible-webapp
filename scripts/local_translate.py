#!/usr/bin/env python3
"""English -> Portuguese translation on this computer, with the Argos Translate model run directly.

argostranslate itself imports stanza (and so PyTorch, several GB); its model is only a CTranslate2
network plus a SentencePiece model, and both libraries are small. The model (66 MB) is unpacked in
data/models/translate-en-pt/ by `python scripts/local_translate.py --install`.
"""

import re
import sys
import threading
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MODEL_DIR = ROOT / "data" / "models" / "translate-en-pt"
MODEL_URL = "https://argos-net.com/v1/translate-en_pt-1_9.argosmodel"
_LOCK = threading.Lock()
_STATE = {}


def _package_dir():
    found = sorted(MODEL_DIR.glob("*/model/model.bin"))
    return found[0].parent.parent if found else None


def available():
    return _package_dir() is not None


def _load():
    with _LOCK:
        if not _STATE:
            import ctranslate2
            import sentencepiece
            package = _package_dir()
            if package is None:
                raise RuntimeError("O modelo local de tradução inglês–português não está instalado "
                                   "(python scripts/local_translate.py --install).")
            _STATE["sp"] = sentencepiece.SentencePieceProcessor(model_file=str(package / "sentencepiece.model"))
            _STATE["ct"] = ctranslate2.Translator(str(package / "model"), device="cpu", inter_threads=1)
    return _STATE["sp"], _STATE["ct"]


SENTENCE_END = re.compile(r"(?<=[.!?…])[\"'”’)\]]*\s+(?=[\"'“‘(\[]?[A-Z0-9¿¡])")


def sentences(text):
    return [s.strip() for s in SENTENCE_END.split(text) if s.strip()]


def translate(text):
    """The Portuguese of an English text, sentence by sentence (line breaks are kept)."""
    sp, ct = _load()
    out = []
    for line in str(text).split("\n"):
        parts = sentences(line)
        if not parts:
            out.append(line)
            continue
        tokens = [sp.encode(part, out_type=str) for part in parts]
        results = ct.translate_batch(tokens, beam_size=4, max_batch_size=16, max_decoding_length=512)
        out.append(" ".join("".join(result.hypotheses[0]).replace("\u2581", " ").strip() for result in results))
    return "\n".join(out)


def install():
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    target = MODEL_DIR / "model.argosmodel"
    if not available():
        print("A descarregar o modelo (66 MB)…", flush=True)
        urllib.request.urlretrieve(MODEL_URL, target)
        with zipfile.ZipFile(target) as archive:
            archive.extractall(MODEL_DIR)
        target.unlink()
    print("Modelo instalado em", MODEL_DIR)


if __name__ == "__main__":
    if "--install" in sys.argv:
        install()
    else:
        print(translate(" ".join(sys.argv[1:]) or "The Lord is my shepherd; I shall not want."))
