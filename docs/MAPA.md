# Mapa do projeto

Como as peças se encaixam, do ficheiro até ao ecrã.

```
 scripts/ (Python/JS, correm uma vez)      data/ (a biblioteca)            src/ (o código do browser)
 importam, constroem índices  ───────────► JSON/JS gerados, por tema  ───► js/ css/ fonts/ leem data/
                                                   ▲                                │
                                                   │ serve.py (porta 8791)          ▼
                                                   └──────────────  páginas .html  +  app/ (interface React)
```

## Pastas

| Pasta | O que é | Mexer à mão? |
|---|---|---|
| `serve.py`, `start.sh`, `start_server.bat` | Servidor local (`PYTHONPATH=scripts .venv/bin/python serve.py`) → http://localhost:8791/ | só ao mudar o servidor |
| `app/` | Interface React **já compilada**; é o que se abre em `/app/` | não: gerada por `npm run build` em `frontend/` |
| `frontend/` | Código-fonte da interface React | sim, para mudar a interface |
| `angular-frontend/` | Pré-visualização Angular (experimental) | raramente |
| `*.html` na raiz | Páginas clássicas (prática, comentário, biblioteca, transcrições…), abertas dentro de `/app/` | sim |
| `src/js/` | Lógica de cada página (um `.js` por página/funcionalidade) | sim |
| `src/css/`, `src/fonts/` | Estilos e tipos de letra | sim |
| `sw.js`, `manifest.json` | Funcionamento offline / instalação como app | cuidado: subir a versão da cache ao mudar ficheiros |
| `scripts/` | Importadores e construtores de dados (`import_*`, `build_*`, `download_*`) | executar, não editar a correr |
| `data/` | Toda a biblioteca (≈16 GB): Bíblia, dicionários, comentários, vídeos, livros | gerada pelos scripts |
| `tests/` | Testes (`python -m unittest discover -s tests`, `node` para os `.js`) | sim |
| `docs/` | Documentação | sim |

## Fluxos principais

- **Transcrições de vídeo:** `importer/transcricoes.html` + `importer/js/transcript-import.js` → `importer/serve.py` → `scripts/manual_transcripts.py` → `data/youtube/transcripts/<canal>/` → aparece na biblioteca (`study-library.html`).
- **Biblioteca de estudo:** `scripts/import_*` → `data/study-books/` e `data/magazines/` (locais, fora do git) → `study-library.html`.
- **Versículos sugeridos:** `scripts/verse_embeddings.py` e `build_cocitation.py` → `data/models/` → `src/js/verse-suggestions.js`.
- **Referências cruzadas:** `data/tsk_refs.js` & co. → `crossrefs.html`, `daily-crossrefs.html`, `tcr-chain.html`.
- **Escola Sabatina:** `scripts/import_sabbath_*` → `escola-sabatina.html`.

## Documentação

- [`../README.md`](../README.md): como executar.
- [`egw/`](egw/): integração EGW e fluxo git das transcrições.
- [`youtube/`](youtube/): descarregar transcrições do YouTube.
- [`escola-sabatina/`](escola-sabatina/): lições da Escola Sabatina.
- [`JSON_RESOURCES.md`](JSON_RESOURCES.md): formato dos ficheiros JSON.
