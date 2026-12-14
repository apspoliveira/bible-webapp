"""Only keep what quotes the Bible: count the verse references of a text (eng/por/spa, spoken forms too)."""
import json
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent


class NoVerses(ValueError):
    """The text cites no Bible verse, so it is not kept."""


def counts(texts):
    """How many distinct references each text cites."""
    texts = list(texts)
    if not texts:
        return []
    result = subprocess.run(["node", str(HERE / "verse_count.js")], input=json.dumps(texts), capture_output=True,
                            text=True, check=True, encoding="utf-8")
    return json.loads(result.stdout)


def count(text):
    return counts([text])[0]


def require(text, what="conteúdo"):
    """Raise NoVerses unless the text cites at least one verse."""
    if count(text) < 1:
        raise NoVerses(f"O {what} não cita versículos da Bíblia, por isso não foi guardado.")
