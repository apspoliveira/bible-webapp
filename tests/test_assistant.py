import json
import os
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer

CONFIG = tempfile.mkdtemp()
os.environ["BIBLE_WEBAPP_CONFIG"] = CONFIG

import assistant  # noqa: E402


class FakeGemini(BaseHTTPRequestHandler):
    calls = []

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        FakeGemini.calls.append((self.headers.get("x-goog-api-key"), body))
        last = body["contents"][-1]
        if "responseMimeType" in body.get("generationConfig", {}):
            reply = {"candidates": [{"content": {"role": "model", "parts": [{"text": json.dumps(
                {"nota": 14, "pontos_fortes": ["Citou o texto"], "em_falta": [], "sugestao": "Mais exemplos."})}]}}]}
        elif last["role"] == "user" and "functionResponse" not in last["parts"][0]:
            reply = {"candidates": [{"content": {"role": "model", "parts": [
                {"functionCall": {"name": "free_practice", "args": {"references": ["João 3:16"]}}}]}}]}
        else:
            reply = {"candidates": [{"content": {"role": "model", "parts": [{"text": "Aberto."}]}}]}
        payload = json.dumps(reply).encode()
        self.send_response(200)
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def log_message(self, *args):
        pass


class AssistantTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = HTTPServer(("127.0.0.1", 0), FakeGemini)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        assistant.API = f"http://127.0.0.1:{cls.server.server_port}/v1beta"

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()

    def test_key_is_stored_outside_the_project_with_private_mode(self):
        assistant.KEY_FILE = assistant.CONFIG.__class__(CONFIG) / "gemini.key"
        assistant.save_key("x" * 30)
        self.assertTrue(assistant.configured())
        self.assertEqual(oct(assistant.KEY_FILE.stat().st_mode & 0o777), "0o600")
        with self.assertRaises(ValueError):
            assistant.save_key("curta")

    def test_tool_call_is_run_and_the_action_returned(self):
        assistant.KEY_FILE = assistant.CONFIG.__class__(CONFIG) / "gemini.key"
        FakeGemini.calls.clear()
        assistant.save_key("y" * 30)
        seen = []

        def free_practice(args):
            seen.append(args)
            return {"aberto": 1}, {"type": "practice", "lines": ["João 3:16"]}

        result = assistant.chat([{"role": "user", "text": "Quero praticar João 3:16"}], {"free_practice": free_practice})
        self.assertEqual(result["answer"], "Aberto.")
        self.assertEqual(result["actions"], [{"type": "practice", "lines": ["João 3:16"]}])
        self.assertEqual(seen, [{"references": ["João 3:16"]}])
        self.assertEqual(FakeGemini.calls[0][0], "y" * 30)  # the key goes in a header, never in the address

    def test_assess_returns_a_clamped_grade_and_sends_the_answer(self):
        assistant.KEY_FILE = assistant.CONFIG.__class__(CONFIG) / "gemini.key"
        FakeGemini.calls.clear()
        assistant.save_key("z" * 30)
        result = assistant.assess("Pergunta?", "Rm 14:1", "", "A minha resposta", 150, 200)
        self.assertEqual(result["nota"], 10.0)  # 14 is clamped to the 0-10 scale
        self.assertEqual(result["pontos_fortes"], ["Citou o texto"])
        sent = FakeGemini.calls[-1][1]["contents"][0]["parts"][0]["text"]
        self.assertIn("A minha resposta", sent)
        self.assertIn("entre 150 e 200", sent)


if __name__ == "__main__":
    unittest.main()
