# 🎬 EGW YouTube Integration - Quick Start

## ⚡ Começar AGORA (5 minutos)

### 1. Instalar

```bash
pip install -r requirements-egw.txt
```

### 2. Testar (5 vídeos)

```bash
python3 scripts/download_youtube_transcripts.py --limit 5
```

### 3. Ver Resultados

```bash
ls -la data/youtube/transcripts/*/
```

Pronto! Transcripts estão em `data/youtube/transcripts/[channel]/`

---

## 🎯 Usar na Aplicação

Adicione ao `index.html`:

```html
<!-- EGW YouTube Transcripts -->
<link rel="stylesheet" href="src/css/egw-crossrefs.css">
<script src="src/js/egw-crossrefs.js"></script>
```

Depois no console:

```javascript
// Descarregar referências de um versículo
const refs = EGWCrossrefs.getReferences('39.3.16'); // Matthew 3:16

// Ver no painel
const panel = EGWCrossrefs.createReferencePanel('39.3.16');
document.body.appendChild(panel);

// Pesquisar
const results = EGWCrossrefs.search('resurrection');
```

---

## 📚 Documentação Completa

- **YOUTUBE_QUICKSTART.md** - Este arquivo (5 min read)
- **YOUTUBE_GUIDE.md** - Guia detalhado
- **GIT_WORKFLOW_TRANSCRIPTS.md** - Como fazer commits

---

## ⚙️ Comandos Principais

```bash
# Testar com 5 vídeos
python3 scripts/download_youtube_transcripts.py --limit 5

# Download de um canal específico
python3 scripts/download_youtube_transcripts.py \
  --channel "https://www.youtube.com/@3abnaustraliaradio885" \
  --limit 10

# Download completo (todas canais, todos vídeos)
python3 scripts/download_youtube_transcripts.py

# Apenas novos vídeos desde última execução
python3 scripts/download_youtube_transcripts.py --new-only

# Reconstruir índice de busca
python3 scripts/download_youtube_transcripts.py --build-index

# Limpar cache e recomeçar
python3 scripts/download_youtube_transcripts.py --clear-cache

# Ver help
python3 scripts/download_youtube_transcripts.py --help
```

---

## 📂 Resultados

Estrutura criada:

```
data/youtube/transcripts/
├── 3abn-australia-radio/
│   ├── sermon-title-1_videoID.txt
│   ├── sermon-title-2_videoID.txt
│   └── ...
├── 3abn-portugues/
│   └── ...
├── newlife-sda/
│   └── ...
└── [450+ channels]...
```

Metadados:

```
data/youtube/
├── progress.json         # Rastreamento de downloads
├── index.json            # Índice de busca
└── download.log          # Log completo
```

Índice de referências:

```
data/egw_crossrefs.js    # Pronto para usar na app!
```

---

## 🔄 Fluxo de Trabalho

```
Descarregar Transcritos → Armazenar Localmente → Indexar → Usar na App → Git Commit
   (1-48h)                   (Automático)         (10min)   (Offline)    (GitHub)
```

---

## 💾 Fazer Commit para GitHub

```bash
# Ver o que vai ser commitado
git status

# Adicionar transcripts
git add data/youtube/transcripts/
git add data/youtube/progress.json
git add data/youtube/index.json

# Commit
git commit -m "Add sermon transcripts - [channel names]"

# Push
git push origin main
```

**Ver GIT_WORKFLOW_TRANSCRIPTS.md para estratégias avançadas**

---

## ⚠️ Observações

1. **Primeira execução**: Pode demorar 24-48 horas
2. **Cache**: Transcripts já descarregados NÃO são baixados novamente
3. **Offline**: Depois de descarregar, funciona 100% offline
4. **Licença**: Transcripts para pesquisa/estudo (respeitar direitos autorais)
5. **YouTube**: Alguns vídeos podem não ter transcrição (script pula automaticamente)

---

## 🆘 Problemas?

| Erro | Solução |
|------|---------|
| `youtube_transcript_api not found` | `pip install youtube-transcript-api` |
| `yt-dlp not found` | `pip install yt-dlp` |
| Transcripts disabled | Normal - vídeo sem transcrição |
| Rate limited | Script aguarda - deixe rodar |
| Verificação falha | `python3 verify-egw-integration.py` |

---

## 📋 Resumo de Funcionalidades

✅ Descarregar transcrições de 450+ canais Adventistas  
✅ Armazenar organizadamente por canal  
✅ Extrair referências bíblicas automaticamente  
✅ Indexar para busca rápida  
✅ Usar na aplicação web offline  
✅ Versionar com Git  
✅ CI/CD automático (futuro)  
✅ Full-text search (futuro)  

---

## 🚀 Próximas Ações

1. **Agora**: `pip install -r requirements-egw.txt`
2. **Hoje**: `python3 scripts/download_youtube_transcripts.py --limit 5`
3. **Amanhã**: `python3 scripts/download_youtube_transcripts.py` (download completo)
4. **Semana**: Commits e push para GitHub
5. **Depois**: Manutenção e expansão

---

**Pronto?** Execute:

```bash
python3 scripts/download_youtube_transcripts.py --limit 5
```

Ver resultados em: `data/youtube/transcripts/`

🎉 Começou!
