# 🎬 EGW YouTube Integration - Complete Guide

Guia completo para gerenciar transcripts do YouTube na bible-webapp.

## 📋 Índice

1. [Setup](#setup)
2. [Descarregar Transcripts](#descarregar-transcripts)
3. [Usar na Aplicação](#usar-na-aplicação)
4. [Integração de Referências](#integração-de-referências)
5. [Versionar com Git](#versionar-com-git)
6. [Troubleshooting](#troubleshooting)

---

## Setup

### Pré-requisitos

- Python 3.7+
- ~500 MB de espaço em disco (para download completo)
- Conexão internet

### Instalação

```bash
# 1. Instalar dependências Python
pip install -r requirements-egw.txt

# 2. Verificar instalação
python3 verify-egw-integration.py

# Resultado esperado: ✓ All checks passed!
```

**Dependências instaladas:**
- `youtube-transcript-api` - Descarregar transcrições
- `yt-dlp` - Listar vídeos dos canais
- `pymupdf` - Suporte futuro para PDFs

### Canais Pré-configurados

Você já tem 450+ canais Adventistas em:

```bash
cat data/youtube/channels.txt | wc -l
# Output: 451 (450 canais + 1 linha de comentário)
```

Exemplos:

```
3ABN Australia Radio - https://www.youtube.com/@3abnaustraliaradio885
3ABN Português - https://www.youtube.com/@3ABNPortugu%C3%AAs
Newlife SDA Church Nairobi - https://www.youtube.com/@newlifesdachurchnairobi
...
```

---

## Descarregar Transcripts

### Estratégia Recomendada

```
Semana 1: Teste com --limit 5 (5 min)
Semana 2: Download de 5 canais com --limit 10 (1-2h)
Semana 3: Download completo (24-48h)
Depois: Manutenção mensal com --new-only
```

### Comando Principal

```bash
python3 scripts/download_youtube_transcripts.py [OPTIONS]
```

### Opções

```
--limit N              Limitar N vídeos por canal
--channel URL          Descarregar apenas um canal
--new-only             Apenas novos vídeos desde última execução
--build-index          Construir índice de busca após download
--clear-cache          Limpar cache e recomeçar
--output-dir PATH      Diretório de saída (default: data/youtube/transcripts)
--help                 Ver todas as opções
```

### Exemplos de Uso

#### 1. Teste Rápido (5 minutos)

```bash
python3 scripts/download_youtube_transcripts.py --limit 5
```

Descarrega 5 vídeos de CADA canal (225+ vídeos totais)

Resultado:
```
data/youtube/transcripts/
├── 3abn-australia-radio/
│   ├── sermon-title-1_videoID.txt
│   ├── sermon-title-2_videoID.txt
│   ├── ...
│   └── sermon-title-5_videoID.txt
├── 3abn-portugues/
│   └── ...
└── ...
```

#### 2. Um Canal Específico (10-30 minutos)

```bash
python3 scripts/download_youtube_transcripts.py \
  --channel "https://www.youtube.com/@3abnaustraliaradio885" \
  --limit 10
```

Descarrega 10 vídeos de um canal

#### 3. Download Completo (24-48 horas)

```bash
python3 scripts/download_youtube_transcripts.py
```

**Sem --limit**: descarrega TODOS os vídeos de TODOS os canais

Dica: Deixar rodar overnight!

#### 4. Apenas Novos Vídeos (Manutenção)

```bash
python3 scripts/download_youtube_transcripts.py --new-only
```

Verifica `progress.json` e só descarrega novos vídeos desde última execução

Usar após mês ou trimestre!

#### 5. Reconstruir Índice

```bash
python3 scripts/download_youtube_transcripts.py --build-index
```

Cria `data/youtube/index.json` para busca na aplicação

### Monitorar Progresso

Enquanto executa:

```bash
# Terminal 1: Executar download
python3 scripts/download_youtube_transcripts.py

# Terminal 2: Monitorar log em tempo real
tail -f data/youtube/download.log

# Terminal 3: Ver arquivos sendo criados
watch -n 1 'find data/youtube/transcripts -name "*.txt" | wc -l'
```

### Verificar Resultados

```bash
# Ver estrutura
tree data/youtube/transcripts/ -L 2

# Contar transcrições
find data/youtube/transcripts -name "*.txt" | wc -l

# Ver tamanho total
du -sh data/youtube/transcripts/

# Ver tamanho por canal
du -sh data/youtube/transcripts/*/

# Ver um transcript
head -20 data/youtube/transcripts/3abn-australia-radio/example.txt
```

### Exemplo de Transcript

Arquivo: `data/youtube/transcripts/3abn-australia-radio/genesis-chapter-1_dQw4w9WgXcQ.txt`

Conteúdo:
```
[00:00] In the beginning, God created the heavens and the earth.
[00:15] Genesis 1 verse 1 tells us about creation.
[00:30] The word "beginning" in Hebrew is bereishit.
[00:45] This speaks of a point in time when God began creation.
[01:00] Let's explore what it means that God created.
[01:15] Creation implies purpose and design.
[01:30] We see the same word used in Proverbs 8:22.
...
```

---

## Usar na Aplicação

### Integração Básica

Adicione ao `index.html` (após carregar Bíblia):

```html
<!-- EGW Cross-references -->
<link rel="stylesheet" href="src/css/egw-crossrefs.css">
<script src="src/js/egw-crossrefs.js"></script>
<script src="src/js/egw-integration-example.js"></script>
```

### No Console do Navegador

```javascript
// 1. Verificar se carregou
console.log(EGWCrossrefs.getMetadata());
// Output: {total_verses: 1250, total_references: 3847, ...}

// 2. Ver referências de um versículo
const refs = EGWCrossrefs.getReferences('39.3.16'); // Matthew 3:16
console.log(refs);
// Output: [
//   {
//     type: 'youtube',
//     title: 'John the Baptist - Baptism Study',
//     url: 'https://www.youtube.com/watch?v=abc123',
//     snippet: '[00:15] John baptizing Jesus...'
//   },
//   ...
// ]

// 3. Pesquisar
const results = EGWCrossrefs.search('resurrection');
console.log(results);
// Output: {
//   '39.11.25': [...refs...],
//   '39.28.5': [...refs...],
//   ...
// }

// 4. Obter referências de um capítulo
const chapterRefs = EGWCrossrefs.getChapterReferences('39.3');
console.log(chapterRefs); // Todas as refs de Mateus 3
```

### Adicionar Painel HTML

```javascript
// Criar painel
const panel = EGWCrossrefs.createReferencePanel('39.3.16', {
  maxItems: 10,      // Mostrar 10 referências
  showType: true     // Mostrar ícone do tipo
});

// Adicionar ao DOM
document.getElementById('my-container').appendChild(panel);
```

### Integração em Verso Existente

Se você tem elementos de versículo com `data-verse`:

```html
<div class="verse" data-verse="39.3.16">
  Matthew 3:16
</div>
```

Injetar painéis automaticamente:

```javascript
// Após carregar dados
await EGWCrossrefs.load();

// Injetar em todos os versículos
EGWCrossrefs.injectIntoBible('.verse', {
  maxItems: 5,
  showType: true
});
```

---

## Integração de Referências

### Fluxo Completo

```
1. download_youtube_transcripts.py
   ↓
   data/youtube/transcripts/ (armazenamento)
   ↓
2. build_egw_youtube_index.py
   ↓
   data/egw_crossrefs.js (índice de referências)
   ↓
3. egw-crossrefs.js (módulo JS)
   ↓
4. egw-integration-example.js (integração na UI)
   ↓
5. Aplicação Web (mostra referências)
```

### Passo 1: Descarregar Transcripts

```bash
python3 scripts/download_youtube_transcripts.py --limit 5
```

Resultado: Transcripts em `data/youtube/transcripts/`

### Passo 2: Indexar Referências

```bash
python3 scripts/build_egw_youtube_index.py --limit 5
```

Resultado: `data/egw_crossrefs.js` com referências bíblicas

### Passo 3: Usar na App

Incluir no HTML e acessar via JavaScript:

```javascript
await EGWCrossrefs.load();
const refs = EGWCrossrefs.getReferences('39.3.16');
```

---

## Versionar com Git

### Adicionar Transcripts ao Git

```bash
# Ver o que vai ser adicionado
git status

# Adicionar transcripts
git add data/youtube/transcripts/
git add data/youtube/progress.json
git add data/youtube/index.json

# Verificar antes de fazer commit
git diff --cached | head -50

# Fazer commit
git commit -m "Add sermon transcripts - [channel names]"

# Push
git push origin main
```

### Commits por Canal (Recomendado)

```bash
# Canal 1
git add data/youtube/transcripts/3abn-australia-radio/
git commit -m "Add transcripts: 3ABN Australia (1250 videos)"

# Canal 2
git add data/youtube/transcripts/3abn-portugues/
git commit -m "Add transcripts: 3ABN Português (890 videos)"

# Metadados
git add data/youtube/progress.json data/youtube/index.json
git commit -m "Update download progress"

# Push tudo junto
git push origin main
```

### Verificar Tamanho

```bash
# Tamanho dos transcripts
du -sh data/youtube/transcripts/

# Tamanho do repositório
du -sh .git/

# Arquivos mais pesados no git
git rev-list --all --objects | sort -k2 | tail -20
```

### Limpar Histórico se Necessário

```bash
# Comprimir transcripts
tar -czf transcripts-backup.tar.gz data/youtube/transcripts/

# Remover originais
rm -rf data/youtube/transcripts/

# Atualizar .gitignore
echo "transcripts/" >> data/youtube/.gitignore

# Commit
git add .gitignore data/youtube/transcripts-backup.tar.gz
git commit -m "Compress transcripts for smaller repo"
git push
```

---

## Troubleshooting

### Erros Comuns

#### 1. "youtube_transcript_api not found"

```bash
pip install youtube-transcript-api
```

#### 2. "yt-dlp not found"

```bash
pip install yt-dlp
```

#### 3. Verificação falha

```bash
python3 verify-egw-integration.py
# Seguir instruções mostradas
```

### YouTube Problemas

#### Transcripts Disabled

Normal - alguns canais/vídeos não disponibilizam transcrições.

Script automaticamente pula e continua.

Ver log:
```bash
grep "Transcripts disabled" data/youtube/download.log
```

#### Rate Limiting

YouTube pode limitar requisições rápidas.

Script automaticamente aguarda e tenta novamente.

Se persistir:
```bash
# Diminuir limite e tentar depois
python3 scripts/download_youtube_transcripts.py --limit 3

# Ou específico canal
python3 scripts/download_youtube_transcripts.py \
  --channel "https://..." \
  --limit 10
```

#### Sem Progressso

Verificar log:
```bash
tail -100 data/youtube/download.log

# Ver estrutura
ls -la data/youtube/transcripts/*/
```

### Cache

Limpar e recomeçar:

```bash
python3 scripts/download_youtube_transcripts.py --clear-cache
```

Usar cache existente:

```bash
# Continua de onde parou
python3 scripts/download_youtube_transcripts.py
```

---

## Referência Rápida

| Tarefa | Comando |
|--------|---------|
| Teste | `python3 scripts/download_youtube_transcripts.py --limit 5` |
| Um canal | `python3 scripts/download_youtube_transcripts.py --channel "URL"` |
| Completo | `python3 scripts/download_youtube_transcripts.py` |
| Novos | `python3 scripts/download_youtube_transcripts.py --new-only` |
| Índice | `python3 scripts/build_egw_youtube_index.py` |
| Verificar | `python3 verify-egw-integration.py` |
| Ver log | `tail -f data/youtube/download.log` |
| Limpar | `python3 scripts/download_youtube_transcripts.py --clear-cache` |

---

## Próximos Passos

1. Instalar: `pip install -r requirements-egw.txt`
2. Testar: `python3 scripts/download_youtube_transcripts.py --limit 5`
3. Ver: `ls data/youtube/transcripts/*/`
4. Integrar: Adicionar scripts JS ao `index.html`
5. Usar: `EGWCrossrefs.getReferences('39.3.16')`
6. Commit: `git add data/youtube/transcripts/`
7. Push: `git push origin main`

---

**Pronto?** Comece com:

```bash
python3 scripts/download_youtube_transcripts.py --limit 5
```

🎉 Boa sorte!
