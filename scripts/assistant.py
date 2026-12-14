"""Gemini (free tier, the user's own key) as an optional engine of the study assistant.

The key lives in ~/.config/bible-webapp/gemini.key (outside the project, mode 600) and never reaches the browser.
Only what the user types in the assistant goes to Google. The assistant acts through a few safe tools (free practice,
a verse's text, a short phrase from the library); the library's own text is shown to the user, never sent to Google.
"""
import json
import os
import urllib.error
import urllib.request
from pathlib import Path

CONFIG = Path(os.environ.get("BIBLE_WEBAPP_CONFIG") or Path.home() / ".config" / "bible-webapp")
KEY_FILE = CONFIG / "gemini.key"
MODEL_FILE = CONFIG / "gemini.model"
DEFAULT_MODEL = "gemini-2.5-flash"
API = os.environ.get("GEMINI_API_BASE", "https://generativelanguage.googleapis.com/v1beta")
MAX_STEPS = 5

SYSTEM = ("És o assistente de uma aplicação de estudo bíblico orientada para a prática livre de versículos. "
          "Responde em português europeu, com frases curtas, simples e suaves (no máximo 4 frases). "
          "Para praticar versículos usa a ferramenta free_practice; para ler um versículo usa verse_text; "
          "para uma frase curta sobre um versículo vinda da biblioteca da app usa library_phrase (é mostrada "
          "ao utilizador, não a vês). Não inventes citações; se não souberes, diz que não sabes.")

TOOLS = [{"functionDeclarations": [
    {"name": "free_practice", "description": "Abre a prática livre com estes versículos (uma referência por item, "
     "por exemplo 'João 3:16' ou 'Salmos 23:1-6').",
     "parameters": {"type": "OBJECT", "properties": {"references": {"type": "ARRAY", "items": {"type": "STRING"}}},
                    "required": ["references"]}},
    {"name": "verse_text", "description": "O texto bíblico (Almeida) de uma referência, até 12 versículos.",
     "parameters": {"type": "OBJECT", "properties": {"reference": {"type": "STRING"}}, "required": ["reference"]}},
    {"name": "library_phrase", "description": "Mostra ao utilizador uma frase curta e importante da biblioteca "
     "(vídeos e áudios) que fala deste versículo.",
     "parameters": {"type": "OBJECT", "properties": {"reference": {"type": "STRING"}}, "required": ["reference"]}},
]}]


class AssistantError(RuntimeError):
    pass


def configured():
    return KEY_FILE.is_file() and bool(KEY_FILE.read_text(encoding="utf-8").strip())


def save_key(key):
    key = str(key or "").strip()
    if not 20 <= len(key) <= 200 or any(c.isspace() for c in key):
        raise ValueError("A chave não parece válida.")
    CONFIG.mkdir(parents=True, exist_ok=True)
    KEY_FILE.write_text(key, encoding="utf-8")
    os.chmod(KEY_FILE, 0o600)


def forget_key():
    KEY_FILE.unlink(missing_ok=True)


def _call(contents):
    if not configured():
        raise AssistantError("Falta a chave do Gemini.")
    model = MODEL_FILE.read_text(encoding="utf-8").strip() if MODEL_FILE.is_file() else DEFAULT_MODEL
    body = json.dumps({"systemInstruction": {"parts": [{"text": SYSTEM}]}, "contents": contents, "tools": TOOLS,
                       "generationConfig": {"temperature": 0.4, "maxOutputTokens": 600}}).encode("utf-8")
    request = urllib.request.Request(f"{API}/models/{model}:generateContent", data=body, method="POST", headers={
        "Content-Type": "application/json", "x-goog-api-key": KEY_FILE.read_text(encoding="utf-8").strip()})
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            return json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        if error.code == 429:
            raise AssistantError("Limite do plano gratuito atingido; tente daqui a pouco.") from None
        if error.code in (400, 401, 403):
            raise AssistantError("O Gemini recusou o pedido (chave inválida ou sem acesso).") from None
        raise AssistantError(f"O Gemini respondeu com erro HTTP {error.code}.") from None
    except (urllib.error.URLError, TimeoutError, OSError):
        raise AssistantError("Não foi possível contactar o Gemini (sem rede?).") from None


def chat(messages, tools):
    """messages: [{role: user|assistant, text}] -> {answer, actions}. `tools` maps a tool name to
    f(args) -> (result for the model, action for the browser or None)."""
    contents = [{"role": "user" if m["role"] == "user" else "model", "parts": [{"text": m["text"]}]} for m in messages]
    actions = []
    for _ in range(MAX_STEPS):
        data = _call(contents)
        try:
            parts = data["candidates"][0]["content"]["parts"]
        except (KeyError, IndexError, TypeError):
            raise AssistantError("O Gemini não devolveu resposta.") from None
        calls = [p["functionCall"] for p in parts if "functionCall" in p]
        if not calls:
            answer = "".join(p.get("text", "") for p in parts).strip()
            return {"answer": answer or "(sem resposta)", "actions": actions}
        contents.append({"role": "model", "parts": parts})
        replies = []
        for call in calls:
            tool = tools.get(call.get("name"))
            if tool is None:
                result = {"erro": "ferramenta desconhecida"}
            else:
                try:
                    result, action = tool(call.get("args") or {})
                    if action:
                        actions.append(action)
                except (ValueError, KeyError, TypeError) as error:
                    result = {"erro": str(error)}
            replies.append({"functionResponse": {"name": call.get("name"), "response": {"resultado": result}}})
        contents.append({"role": "user", "parts": replies})
    raise AssistantError("O assistente fez demasiados passos; reformule o pedido.")
