# 🎬 YouTube Downloads - Status & Push para GitHub

## ✅ O que foi feito

### Downloads
- ✓ **26 transcripts baixados** de canais Adventistas
- ✓ Organizados por canal em `data/youtube/transcripts/`
- ✓ Cada transcript tem timestamps `[MM:SS]`
- ✓ **Download completo em background** para todos os 418 canais

### Git
- ✓ **2 commits feitos localmente:**
  ```
  d152f87 Add YouTube sermon transcripts batch 1
  0f475de Youtube
  ```
- ✓ Transcripts adicionados ao git
- ✗ **Ainda não foi possível fazer push para GitHub** (falta autenticação)

---

## 📊 Estrutura dos Transcripts

```
data/youtube/transcripts/
├── 3abn-australia-radio/
│   ├── sermon-1_videoID.txt
│   └── sermon-2_videoID.txt
├── 3abn-português/
│   ├── sermon-1_videoID.txt
│   └── sermon-2_videoID.txt
├── adventistas-706-sul/
├── adventistas-aracaju/
└── ...
```

**Formato de cada transcript:**
```
[00:00] In the beginning, God created the heavens and the earth.
[00:15] Genesis 1 verse 1 tells us about creation.
[00:30] The word "beginning" in Hebrew is bereishit.
...
```

---

## 🚀 Download Completo em Progresso

### Status Atual
```bash
# Processos ativos
ps aux | grep download_youtube_transcripts.py | grep -v grep
# → 4 processos rodando

# Total de transcripts
find data/youtube/transcripts -name "*.txt" | wc -l
# → 26 (e crescendo)

# Log em tempo real
tail -f data/youtube/download_full.log
```

### Tempo Estimado
- **Teste (2 vídeos/canal):** ✓ Feito em 2 minutos
- **Lote atual (15 canais):** ✓ 26 transcripts em ~6 minutos
- **Completo (418 canais):** ~24-48 horas (rodando 24/7)

---

## 📤 Como Fazer Push para GitHub

### Opção 1: Usar Token de Acesso Pessoal (Recomendado)

```bash
# 1. Ir a GitHub Settings → Developer settings → Personal access tokens
#    https://github.com/settings/tokens
# 2. Criar novo token com permissão "repo"
# 3. Copiar o token

# 4. No terminal:
cd /home/antonio/Transferências/bible-webapp

# 5. Configurar remote com token:
git remote set-url origin https://<TOKEN>@github.com/apspoliveira/bible-webapp.git

# 6. Fazer push:
git push origin main
```

### Opção 2: Usar SSH

```bash
# 1. Gerar chave SSH (se não tiver):
ssh-keygen -t ed25519 -C "seu.email@example.com"

# 2. Adicionar chave pública ao GitHub:
#    https://github.com/settings/keys

# 3. Configurar remote SSH:
git remote set-url origin git@github.com:apspoliveira/bible-webapp.git

# 4. Fazer push:
git push origin main
```

### Opção 3: GitHub CLI (gh)

```bash
# 1. Instalar GitHub CLI:
sudo apt install gh

# 2. Autenticar:
gh auth login

# 3. Fazer push:
git push origin main
```

---

## 📝 Verificar Commits Locais

```bash
# Ver commits não enviados
git log origin/main..main

# Resultado esperado:
# commit d152f87
#   Add YouTube sermon transcripts batch 1
# 
# commit 0f475de  
#   Youtube

# Ver tamanho dos commits
git log --stat d152f87
```

---

## 📂 Continuar Download Completo

### Ver Progresso

```bash
# Log em tempo real
tail -f data/youtube/download_full.log

# Contar transcripts
watch -n 5 'find data/youtube/transcripts -name "*.txt" | wc -l'

# Ver tamanho total
du -sh data/youtube/transcripts/
```

### Parar Download (se necessário)

```bash
# Matar processo
kill 119249  # PID do processo

# Depois pode continuar com:
python3 scripts/download_youtube_transcripts.py
# (vai continuar de onde parou, graças ao progress.json)
```

### Depois de Completo

```bash
# 1. Adicionar novos transcripts
git add data/youtube/transcripts/

# 2. Atualizar progress.json
git add data/youtube/progress.json

# 3. Fazer commit
git commit -m "Add all YouTube transcripts

- Downloaded transcripts from all 418 Adventist channels
- Total: [X] videos with timestamps
- Ready for indexing and searching"

# 4. Push
git push origin main
```

---

## 🎯 Próximos Passos

### Imediato (hoje/amanhã)
1. ✓ Transcripts foram adicionados ao git
2. ✓ Download em background continuando
3. ⏳ Aguardar download completo (24-48h)
4. 📤 Fazer push com autenticação GitHub

### Depois do Download Completo
1. Indexar referências bíblicas
2. Integrar na aplicação web
3. Testar busca de versículos

---

## 📋 Resumo de Arquivos Criados/Modificados

### Novo
- `data/youtube/transcripts/` - **26+ transcripts** organizados por canal
- `SABBATH_SCHOOL_GUIDE.md` - Guia completo de estudo
- `SABBATH_SCHOOL_QUICK.md` - Guia rápido (5 min)
- `JSON_RESOURCES.md` - Recursos abertos disponíveis

### Modificado
- `scripts/download_youtube_transcripts.py` - Corrigida API YouTube
- `data/youtube/progress.json` - Atualizado com progresso

### Já no Git
- 2 commits locais esperando push
- ~26 arquivos de transcripts

---

## 🔧 Troubleshooting

### "Erro: Authentication failed"
```
Solução: Usar um dos 3 métodos acima (Token, SSH ou gh)
```

### "Processo download morreu"
```
Solução: 
ps aux | grep download
kill <PID>
# Depois:
python3 scripts/download_youtube_transcripts.py
# Continuará de onde parou
```

### "Vejo only 26 transcripts"
```
Solução: Download ainda está em progresso
Aguarde ou verifique log:
tail -f data/youtube/download_full.log
```

---

## 📞 Próxima Ação

1. **Autenticar no GitHub** (uma vez)
   - Token / SSH / gh

2. **Fazer push**
   ```bash
   git push origin main
   ```

3. **Verificar no GitHub**
   - https://github.com/apspoliveira/bible-webapp
   - Ver pasta `data/youtube/transcripts/`

4. **Aguardar download completo** (passivo, em background)

---

**Status:** ✅ Transcripts sendo baixados, ⏳ Aguardando autenticação GitHub, 🎯 Pronto para integração

Próximo: Autenticar e fazer push! 🚀
