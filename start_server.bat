@echo off
cd /d "%~dp0"
set "PYTHONPATH=%~dp0scripts;%PYTHONPATH%"
echo A iniciar servidor local em http://localhost:8791/app/ ...
start "" /B python serve.py
powershell -NoProfile -Command "$deadline = (Get-Date).AddSeconds(10); do { try { $response = Invoke-RestMethod -Uri 'http://127.0.0.1:8791/app-health' -TimeoutSec 1; if ($response.service -eq 'biblia-webapp' -and $response.version -eq 10) { exit 0 } } catch [System.Net.WebException] { }; Start-Sleep -Milliseconds 250 } while ((Get-Date) -lt $deadline); exit 1"
if errorlevel 1 (
  echo O servidor atualizado nao respondeu. Feche a instancia antiga na porta 8791 e tente novamente.
  pause
  exit /b 1
)
start "" "http://127.0.0.1:8791/app/"
