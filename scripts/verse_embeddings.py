#!/usr/bin/env python3
"""Meaning vectors of Bible verses and paragraphs (multilingual-e5-small, local).

The model (data/models/multilingual-e5-small: model_quantized.onnx and
tokenizer.json, from huggingface.co/Xenova/multilingual-e5-small) turns a text
in any of ~100 languages into a 384-number vector; texts about the same idea
get close vectors even without words in common, and across languages.

  build:  PYTHONPATH=scripts .venv/bin/python scripts/verse_embeddings.py build
          -> data/models/verses-pt.npy, verses-kjv.npy (float16) and verses-*.keys.json

Used by suggest_verses (serve.py) and the evaluation (eval_verse_suggestions.js).
"""

import argparse
import json
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
MODEL_DIR = ROOT / "data" / "models" / "multilingual-e5-small"
VECTOR_DIR = ROOT / "data" / "models"
BIBLES = {"pt": ROOT / "data" / "bible_pt.json", "kjv": ROOT / "data" / "bible_kjv.json"}


class Embedder:
    def __init__(self, max_tokens=256, threads=0):
        import onnxruntime
        from tokenizers import Tokenizer
        options = onnxruntime.SessionOptions()
        if threads:
            options.intra_op_num_threads = threads
        self.session = onnxruntime.InferenceSession(str(MODEL_DIR / "model_quantized.onnx"), options,
                                                    providers=["CPUExecutionProvider"])
        self.tokenizer = Tokenizer.from_file(str(MODEL_DIR / "tokenizer.json"))
        self.tokenizer.enable_truncation(max_tokens)
        self.tokenizer.enable_padding()

    def encode(self, texts, kind="query", batch=64):
        """L2-normalised vectors; kind is 'query' (paragraphs) or 'passage' (verses), as e5 was trained."""
        out = np.zeros((len(texts), 384), dtype=np.float32)
        # similar lengths together: less padding
        order = sorted(range(len(texts)), key=lambda i: len(texts[i]))
        for start in range(0, len(order), batch):
            chunk = order[start:start + batch]
            encodings = self.tokenizer.encode_batch([f"{kind}: {texts[i]}" for i in chunk])
            ids = np.array([e.ids for e in encodings], dtype=np.int64)
            mask = np.array([e.attention_mask for e in encodings], dtype=np.int64)
            hidden = self.session.run(None, {"input_ids": ids, "attention_mask": mask,
                                             "token_type_ids": np.zeros_like(ids)})[0]
            summed = (hidden * mask[:, :, None]).sum(axis=1) / np.maximum(mask.sum(axis=1, keepdims=True), 1)
            out[chunk] = summed / np.linalg.norm(summed, axis=1, keepdims=True)
        return out


def bible_verses(name):
    """[(bookIdx, chapter, verse)], [text] of one Bible (0-based book, 1-based chapter and verse)."""
    keys, texts = [], []
    for b, book in enumerate(json.loads(BIBLES[name].read_text(encoding="utf-8"))):
        for c, chapter in enumerate(book.get("chapters") or []):
            for v, text in enumerate(chapter or []):
                keys.append((b, c + 1, v + 1))
                texts.append(str(text or ""))
    return keys, texts


def build(names=("pt", "kjv")):
    embedder = Embedder(max_tokens=128)
    for name in names:
        keys, texts = bible_verses(name)
        print(f"{name}: {len(texts)} versículos…", flush=True)
        vectors = embedder.encode(texts, kind="passage", batch=128)
        np.save(VECTOR_DIR / f"verses-{name}.npy", vectors.astype(np.float16))
        (VECTOR_DIR / f"verses-{name}.keys.json").write_text(json.dumps(keys), encoding="utf-8")


class VerseIndex:
    """Nearest verses to a text, in one or both Bibles (scores of the same verse summed)."""

    def __init__(self, names=("pt", "kjv")):
        self.tables = []
        for name in names:
            vectors = np.load(VECTOR_DIR / f"verses-{name}.npy").astype(np.float32)
            keys = [tuple(k) for k in json.loads((VECTOR_DIR / f"verses-{name}.keys.json").read_text(encoding="utf-8"))]
            self.tables.append((name, vectors, keys))
        self.embedder = None

    def similar(self, queries, k=50, bibles=None):
        """queries: vectors (n, 384) -> [[((b, c, v), score)]], best first."""
        results = []
        for q in queries:
            total = {}
            used = [t for t in self.tables if not bibles or t[0] in bibles]
            for name, vectors, keys in used:
                scores = vectors @ q
                for i in np.argpartition(-scores, k)[:k * 2]:
                    total[keys[i]] = total.get(keys[i], 0.0) + float(scores[i]) / len(used)
            results.append(sorted(total.items(), key=lambda x: -x[1])[:k])
        return results

    def search(self, texts, k=50, bibles=None):
        if self.embedder is None:
            self.embedder = Embedder()
        return self.similar(self.embedder.encode(texts, kind="query"), k, bibles)


COCITATION = VECTOR_DIR / "cocitation.json"  # build_cocitation.py


class Suggester:
    """Two extra lists of verses for a paragraph, merged in the browser with
    the word search, TSK and dictionary (sabbath-school-study.js):
      semantic: verses closest in meaning to the paragraph's text, in the
                Bible of its language (Portuguese -> Almeida, others -> KJV);
      cocited:  verses that the library's paragraphs cite together with the
                verses this one cites (build_cocitation.py), with the cited
                verse that brought each in."""

    def __init__(self, cocitation=COCITATION):
        self.index = VerseIndex()
        self.cocitation_path = Path(cocitation)
        self.cocitation = None

    def cocited(self, cited, k=30):
        if self.cocitation is None:
            self.cocitation = (json.loads(self.cocitation_path.read_text(encoding="utf-8"))
                               if self.cocitation_path.is_file() else {})
        score, source = {}, {}
        for verse in cited[:40]:
            origin = ".".join(str(n) for n in verse)
            for key, value, _pairs in self.cocitation.get(origin, []):
                score[key] = score.get(key, 0.0) + value
                if value > source.get(key, ("", 0.0))[1]:
                    source[key] = (origin, value)
        best = sorted(score, key=lambda key: -score[key])[:k]
        return [[*map(int, key.split(".")), source[key][0]] for key in best]

    def suggest(self, paragraphs, language="por", k=30):
        """paragraphs: [{text, cited: [[b, c, v]]}] -> [{semantic: [[b, c, v]], cocited: [[b, c, v, "b.c.v"]]}]"""
        bible = ("pt",) if language in ("por", "pt", "spa") else ("kjv",)
        texts = [str(p.get("text") or "")[:4000] for p in paragraphs]
        wanted = [i for i, text in enumerate(texts) if len(text.split()) >= 4]
        semantic = {}
        if wanted:
            for i, found in zip(wanted, self.index.search([texts[i] for i in wanted], k=k, bibles=bible)):
                semantic[i] = [list(key) for key, _score in found]
        return [{"semantic": semantic.get(i, []), "cocited": self.cocited(p.get("cited") or [], k)}
                for i, p in enumerate(paragraphs)]


def eval_suggestions(sample_path, output, cocitation):
    """The server's two lists for each paragraph of eval_verse_suggestions.js's
    sample, in both of its modes (one cited passage hidden / no citations)."""
    sample = json.loads(sample_path.read_text(encoding="utf-8"))
    suggester = Suggester(cocitation)
    out = {}
    for language in ("por", "eng"):
        rows = []
        for index, item in enumerate(sample):
            if item["language"] != language:
                continue
            kept = [p for i, p in enumerate(item["passages"]) if i != item["hidden"]]
            cited = [[p["b"], p["c"], v] for p in kept for v in range(p["start"], min(p["end"], p["start"] + 30) + 1)]
            rows.append((f"{index}|esconder um", {"text": item["text"], "cited": cited}))
            rows.append((f"{index}|sem citações", {"text": item["text"], "cited": []}))
        for (key, _), result in zip(rows, suggester.suggest([r for _, r in rows], language)):
            out[key] = result
    output.write_text(json.dumps(out), encoding="utf-8")
    print(f"{len(out)} sugestões -> {output}")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("command", choices=["build", "search", "eval-suggestions"])
    parser.add_argument("text", nargs="?", help="search: o texto; eval-suggestions: a amostra (JSON)")
    parser.add_argument("output", nargs="?", type=Path, help="eval-suggestions: ficheiro de saída")
    parser.add_argument("--cocitation", type=Path, default=COCITATION)
    args = parser.parse_args()
    if args.command == "build":
        build()
    elif args.command == "eval-suggestions":
        eval_suggestions(Path(args.text), args.output, args.cocitation)
    else:
        for (b, c, v), score in VerseIndex().search([args.text], k=10)[0]:
            print(f"{b}.{c}.{v}\t{score:.3f}")


if __name__ == "__main__":
    main()
