#!/usr/bin/env bash
# Importer: separate app (port 8792) that only fills data/ with transcripts and articles.
cd "$(dirname "$0")" && PYTHONPATH=scripts exec .venv/bin/python importer/serve.py
