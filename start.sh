#!/usr/bin/env bash
set -u

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR" || exit 1

PYTHON_BIN="python3"
command -v python3 >/dev/null 2>&1 || PYTHON_BIN="python"

echo "A iniciar servidor local em http://localhost:8791 ..."
"$PYTHON_BIN" serve.py &
SERVER_PID=$!

cleanup() {
  if kill -0 "$SERVER_PID" 2>/dev/null; then
    kill "$SERVER_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT

DEADLINE=$((SECONDS + 10))
HEALTHY=0

while [ "$SECONDS" -lt "$DEADLINE" ]; do
  BODY="$(curl -fsS --max-time 1 "http://127.0.0.1:8791/app-health" 2>/dev/null || true)"
  if [ -n "$BODY" ] && "$PYTHON_BIN" -c '
import json, sys
try:
    data = json.loads(sys.argv[1])
    sys.exit(0 if data.get("service") == "biblia-webapp" and data.get("version") == 9 else 1)
except Exception:
    sys.exit(1)
' "$BODY"; then
    HEALTHY=1
    break
  fi
  sleep 0.25
done

if [ "$HEALTHY" -ne 1 ]; then
  echo "O servidor atualizado nao respondeu. Feche a instancia antiga na porta 8791 e tente novamente."
  read -r -p "Prima Enter para sair..."
  exit 1
fi

trap - EXIT

if command -v xdg-open >/dev/null 2>&1; then
  xdg-open "http://127.0.0.1:8791/index.html" >/dev/null 2>&1 || true
else
  echo "Abra manualmente no navegador: http://127.0.0.1:8791/index.html"
fi
