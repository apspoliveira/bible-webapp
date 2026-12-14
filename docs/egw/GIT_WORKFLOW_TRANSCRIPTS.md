# Git Workflow for Managing Sermon Transcripts

Guia completo para gerenciar e fazer commit dos transcripts do YouTube na aplicação bible-webapp.

## 📋 Escolher Estratégia de Armazenamento

### Opção 1: Transcripts no Repositório Git (Recomendado para começar)

**Prós:**
- ✓ Simples de configurar
- ✓ Versionamento completo
- ✓ Offline access total
- ✓ Fácil de compartilhar via GitHub

**Contras:**
- ✗ Repositório cresce rapidamente (1000 vídeos = 50MB+)
- ✗ Clones lentos com histórico completo
- ✗ Desafio se muitos contribuidores

**Usar quando:**
- Projeto pequeno (< 500 vídeos)
- Equipe pequena
- Prioridade: Simplicidade

**Setup:**
```bash
# Já configurado no .gitignore
# Apenas descomente se quiser excluir:
# echo "transcripts/" >> data/youtube/.gitignore

# Adicionar transcripts ao git
git add data/youtube/transcripts/
git commit -m "Add sermon transcripts - initial batch"
```

### Opção 2: Git LFS (Git Large File Storage)

**Prós:**
- ✓ Mantém repositório pequeno
- ✓ Apenas texto não é comprimido significativamente
- ✓ Melhor para grandes projetos
- ✓ Suportado no GitHub

**Contras:**
- ✗ Requer setup adicional
- ✗ Conexão lenta sem LFS
- ✗ Custo de armazenamento no GitHub

**Usar quando:**
- Projeto grande (> 1000 vídeos)
- Muitos clones/pushes
- Prioridade: Performance

**Setup:**

```bash
# 1. Instalar Git LFS
# Windows: https://git-lfs.github.com/
# macOS: brew install git-lfs
# Linux: sudo apt install git-lfs

git lfs install

# 2. Configurar para transcripts
cd data/youtube
echo "*.txt filter=lfs diff=lfs merge=lfs -text" > .gitattributes
git add .gitattributes

# 3. Adicionar transcripts
git add transcripts/
git commit -m "Add sermon transcripts (using Git LFS)"
git push
```

### Opção 3: Transcripts Fora do Git (Armazenamento Externo)

**Prós:**
- ✓ Repositório Git muito pequeno
- ✓ Transcripts ainda acessíveis
- ✓ Atualização independente

**Contras:**
- ✗ Gerenciamento mais complexo
- ✗ Sem versionamento de transcripts
- ✗ Requer servidor separado

**Usar quando:**
- Projeto muito grande
- Transcripts mudam frequentemente
- Equipe distribuída

**Setup:**
```bash
# Já configurado no .gitignore (padrão)
# Transcripts NÃO vão para git

# Apenas armazenar índice
git add data/youtube/index.json
git commit -m "Add transcript index"

# Transcripts são servidos externamente
# Ex: https://outro-servidor.com/transcripts/
```

---

## 🔄 Fluxo de Trabalho Padrão

### 1️⃣ Preparar Downloads

```bash
# Atualizar lista de canais (se necessário)
# Editar: data/youtube/channels.txt

# Verificar progresso anterior
cat data/youtube/progress.json
```

### 2️⃣ Baixar Transcripts

```bash
# Teste rápido
python3 scripts/download_youtube_transcripts.py --limit 5

# Download real
python3 scripts/download_youtube_transcripts.py

# Apenas novos vídeos
python3 scripts/download_youtube_transcripts.py --new-only
```

### 3️⃣ Verificar o Que Foi Baixado

```bash
# Ver estrutura
ls -la data/youtube/transcripts/

# Contar arquivos
find data/youtube/transcripts/ -name "*.txt" | wc -l

# Ver tamanho
du -sh data/youtube/transcripts/

# Verificar log
tail -100 data/youtube/download.log
```

### 4️⃣ Testar Localmente

```bash
# Verificar se os transcripts estão acessíveis
python3 scripts/build_egw_youtube_index.py --limit 5

# Testar a aplicação web
# Abrir em navegador: http://localhost:8000

# Procurar por uma referência bíblica
# DevTools > Console
# EGWCrossrefs.search('resurrection')
```

### 5️⃣ Fazer Commit

#### Opção A: Commit de Uma Vez (Pequeno Volume)

```bash
# Staged todos os arquivos
git add data/youtube/

# Verificar o que vai ser commitado
git status
git diff --cached | head -50  # Ver primeira parte

# Fazer commit
git commit -m "Add sermon transcripts - [channel names]"

# Push
git push origin main
```

#### Opção B: Commits por Canal (Recomendado)

```bash
# Mais limpo e rastreável

# Canal 1
git add data/youtube/transcripts/3abn-australia-radio/
git commit -m "Add transcripts: 3ABN Australia Radio (1250 videos)"

# Canal 2
git add data/youtube/transcripts/3abn-portugues/
git commit -m "Add transcripts: 3ABN Português (890 videos)"

# Metadados
git add data/youtube/progress.json data/youtube/index.json
git commit -m "Update download progress and transcript index"

# Push tudo junto
git push origin main
```

#### Opção C: Commits por Lote (Para Muitos Canais)

```bash
# Criar branch para lote
git checkout -b transcripts/batch-2024-01

# Baixar
python3 scripts/download_youtube_transcripts.py

# Commits agrupados
for dir in data/youtube/transcripts/*/; do
  if [ -n "$(git status --porcelain "$dir")" ]; then
    channel=$(basename "$dir")
    git add "$dir"
    git commit -m "Add transcripts: $channel"
  fi
done

# Metadados
git add data/youtube/progress.json data/youtube/index.json
git commit -m "Update download progress for batch"

# Push
git push origin transcripts/batch-2024-01

# No GitHub: Criar Pull Request
```

---

## 📊 Monitorar Tamanho do Repositório

```bash
# Tamanho total do repo
git rev-parse --git-dir
du -sh .git/

# Arquivos mais pesados
git rev-list --all --objects | \
  sort -k2 | \
  tail -20

# Transcripts por canal
du -sh data/youtube/transcripts/*/
```

## 🗜️ Comprimir Transcripts (Se Necessário)

Se o repositório ficar muito grande:

```bash
# 1. Comprimir transcripts
cd data/youtube
tar -czf transcripts-backup-$(date +%Y%m%d).tar.gz transcripts/

# 2. Remover originais
rm -rf transcripts/*

# 3. Adicionar ao gitignore
echo "transcripts/" >> .gitignore

# 4. Commit
git add .gitignore
git add transcripts-backup-*.tar.gz
git commit -m "Compress transcripts (original files removed)"
git push

# Para usar novamente:
# tar -xzf transcripts-backup-YYYYMMDD.tar.gz
```

## 🌐 GitHub Actions: Automação

Criar `.github/workflows/transcripts.yml`:

```yaml
name: Download Transcripts

on:
  schedule:
    # Primeira segunda de cada mês
    - cron: '0 2 1 * *'
  
  workflow_dispatch:  # Permanecer execução manual

permissions:
  contents: write

jobs:
  download:
    runs-on: ubuntu-latest
    
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4
        with:
          fetch-depth: 1  # Apenas HEAD, mais rápido
      
      - name: Set up Python
        uses: actions/setup-python@v4
        with:
          python-version: '3.11'
      
      - name: Install dependencies
        run: pip install -q -r requirements-egw.txt
      
      - name: Download new transcripts
        run: python3 scripts/download_youtube_transcripts.py --new-only --limit 50
      
      - name: Build index
        run: python3 scripts/download_youtube_transcripts.py --build-index
      
      - name: Commit and push
        run: |
          git config user.name "GitHub Actions"
          git config user.email "noreply@github.com"
          
          git add data/youtube/transcripts/
          git add data/youtube/progress.json
          git add data/youtube/index.json
          
          if git diff --cached --quiet; then
            echo "No new transcripts to commit"
          else
            git commit -m "Auto: Download new sermon transcripts [$(date +%Y-%m-%d)]"
            git push origin main
          fi
```

## 📝 Workflow Completo: Exemplo Real

```bash
# Preparar
git checkout -b feature/add-more-transcripts
git pull origin main

# Baixar (começar com limite)
python3 scripts/download_youtube_transcripts.py --limit 10

# Verificar
du -sh data/youtube/transcripts/
wc -l data/youtube/download.log

# Testar localmente
python3 scripts/build_egw_youtube_index.py --limit 5
# Abrir app no navegador, procurar por referências

# Se tudo OK, aumentar limite
python3 scripts/download_youtube_transcripts.py

# Commit
git add data/youtube/transcripts/
git add data/youtube/progress.json
git add data/youtube/index.json
git add data/youtube/download.log

git commit -m "Add sermon transcripts from 15 Adventist channels

- Downloaded 2500+ sermon transcripts
- Channels include: 3ABN, Local churches, Ministries
- Total size: 125 MB
- Organized by channel in data/youtube/transcripts/

See data/youtube/README.md for details."

# Push
git push origin feature/add-more-transcripts

# No GitHub: Criar Pull Request, review, merge
```

## 🛠️ Manutenção e Limpeza

### Remover Transcripts Duplicados

```bash
# Encontrar duplicados (mesmo video_id)
python3 <<EOF
import os
from pathlib import Path

videos = {}
for txt_file in Path('data/youtube/transcripts').rglob('*.txt'):
    # Extrair video_id do nome (última parte antes de .txt)
    video_id = txt_file.stem.split('_')[-1]
    if video_id in videos:
        print(f"Duplicate: {videos[video_id]} == {txt_file}")
    else:
        videos[video_id] = txt_file
EOF

# Remover duplicados manualmente
rm data/youtube/transcripts/*/transcript-duplicate_sameID.txt
git add -u
git commit -m "Remove duplicate transcripts"
```

### Atualizar progress.json

```bash
python3 <<EOF
import json
from pathlib import Path

progress = {}
transcripts_dir = Path('data/youtube/transcripts')

for channel_dir in sorted(transcripts_dir.iterdir()):
    if channel_dir.is_dir():
        video_count = len(list(channel_dir.glob('*.txt')))
        progress[channel_dir.name] = {
            'video_count': video_count,
            'updated_at': '...'
        }

with open('data/youtube/progress.json', 'w') as f:
    json.dump(progress, f, indent=2)
EOF

git add data/youtube/progress.json
git commit -m "Update progress tracking"
```

---

## ✅ Checklist: Pronto para Primeira Submissão

- [ ] Dependências instaladas: `pip install -r requirements-egw.txt`
- [ ] Estratégia de armazenamento escolhida (Git, LFS, ou externa)
- [ ] Canais configurados em `data/youtube/channels.txt`
- [ ] Teste local: `python3 scripts/download_youtube_transcripts.py --limit 5`
- [ ] Transcripts acessíveis: `ls data/youtube/transcripts/*/`
- [ ] Índice construído: `python3 scripts/build_egw_youtube_index.py`
- [ ] Teste da app: Buscar por referências bíblicas
- [ ] Git configurado (nome, email, credenciais)
- [ ] Commit feito: `git commit -m "..."`
- [ ] Push feito: `git push origin main`

---

**Dica**: Para começar seguro, use Opção 1 (Git direto) com `--limit 5` em cada execução até dominar o workflow!
