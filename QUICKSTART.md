# Início Rápido - Referências Cruzadas EGW

Guia passo-a-passo para integrar referências de Ellen G. White e sermões do YouTube na sua aplicação bible-webapp.

## 🚀 Instalação Rápida (2 minutos)

### 1. Instalar Dependências

```bash
# No diretório da aplicação
pip install -r requirements-egw.txt
```

Isto instalará:
- `youtube-transcript-api` - Para descarregar transcrições do YouTube
- `yt-dlp` - Para listar vídeos dos canais
- `pymupdf` - Para ler PDFs (futuro)

### 2. Executar o Setup Automático

```bash
# Windows
python scripts\build_egw_youtube_index.py --limit 5

# Linux/Mac
python3 scripts/build_egw_youtube_index.py --limit 5
```

Isto irá:
1. Ler a lista de canais em `data/youtube/channels.txt`
2. Descarregar transcrições dos primeiros 5 vídeos de cada canal
3. Extrair referências bíblicas das transcrições
4. Criar `data/egw_crossrefs.js`

## 📊 Diferentes Modos de Construção

### Teste Rápido (5 minutos)

Teste com um único canal e 5 vídeos:

```bash
python3 scripts/build_egw_youtube_index.py \
    --channel "https://www.youtube.com/@3abnaustraliaradio885" \
    --limit 5
```

### Construção Média (1-2 horas)

Processa primeiro 10 vídeos de todos os canais:

```bash
python3 scripts/build_egw_youtube_index.py --limit 10
```

### Construção Completa (Muito tempo!)

Processa TODOS os vídeos de TODOS os canais (pode levar 24+ horas):

```bash
python3 scripts/build_egw_youtube_index.py
```

**Recomendação**: Use `--limit` para começar!

## 🎯 Usar na Aplicação

### 1. Incluir no HTML

Adicione ao seu `index.html` (após carregar bíblia):

```html
<!-- EGW Cross-references -->
<link rel="stylesheet" href="src/css/egw-crossrefs.css">
<script src="src/js/egw-crossrefs.js"></script>
<script src="src/js/egw-integration-example.js"></script>
```

### 2. Verificar no Console

Abra o Developer Tools (F12) e veja:

```javascript
// Ver dados carregados
console.log(EGWCrossrefs.getMetadata());
// Output: {total_verses: 1250, total_references: 3847, ...}

// Ver referências de um versículo
console.log(EGWCrossrefs.getReferences('0.1.1')); // Genesis 1:1
```

### 3. Exibir Painéis Automaticamente

O arquivo `egw-integration-example.js` já inclui:
- ✓ Carregamento automático de dados
- ✓ Click listeners em versículos
- ✓ Painel de buscas
- ✓ Botão na interface

## 📝 Exemplos de Código

### Obter referências de um versículo

```javascript
// Versículo em formato "book.chapter.verse" (livro 0-based)
// Genesis = 0, Exodus = 1, Matthew = 39, etc.

const refs = EGWCrossrefs.getReferences('0.1.1'); // Genesis 1:1
// Retorna:
// [
//   {
//     type: 'youtube',
//     title: 'Genesis 1 - Creation Study',
//     url: 'https://www.youtube.com/watch?v=abc123',
//     snippet: 'In the beginning, God created...'
//   },
//   ...
// ]
```

### Verificar se versículo tem referências

```javascript
if (EGWCrossrefs.hasReferences('0.1.1')) {
    console.log('Este versículo tem referências EGW!');
}
```

### Pesquisar referências

```javascript
const results = EGWCrossrefs.search('resurrection');
// Retorna map com todos os versículos contendo 'resurrection'
```

### Criar painel customizado

```javascript
const panel = EGWCrossrefs.createReferencePanel('39.3.16', {
    maxItems: 10,
    showType: true
});
document.getElementById('my-container').appendChild(panel);
```

## 🔧 Troubleshooting

### Erro: "youtube-transcript-api not installed"

```bash
pip install youtube-transcript-api
```

### Erro: "yt-dlp not installed"

```bash
pip install yt-dlp
```

### YouTube retorna: "Transcripts disabled"

Alguns vídeos não têm transcrições. O script automaticamente pula estes.

### YouTube retorna: "Rate limited"

O script automaticamente aguarda e tenta novamente. Paciência!

### Arquivo não criado

Verifique o log:

```bash
tail data/.cache/youtube_egw/build.log
```

## 📂 Estrutura de Ficheiros

```
bible-webapp/
├── data/
│   ├── youtube/
│   │   └── channels.txt          # Lista de canais (já existe)
│   ├── egw_crossrefs.js          # GERADO - Índice de referências
│   └── .cache/
│       └── youtube_egw/
│           ├── transcripts/      # Cache de transcrições
│           └── build.log         # Log de execução
│
├── scripts/
│   └── build_egw_youtube_index.py # Script principal
│
├── src/
│   ├── css/
│   │   └── egw-crossrefs.css     # Estilos
│   └── js/
│       ├── egw-crossrefs.js      # Módulo principal
│       └── egw-integration-example.js  # Exemplo de integração
│
└── requirements-egw.txt           # Dependências Python
```

## 💡 Dicas

1. **Cache**: As transcrições são guardadas em cache. Se falhar, já não precisa descarregar novamente.

2. **Limpar cache**:
   ```bash
   python3 scripts/build_egw_youtube_index.py --clear-cache
   ```

3. **Canais personalizados**: Edite `data/youtube/channels.txt` para adicionar/remover canais

4. **Performance**: Com muitos versículos, o ficheiro `egw_crossrefs.js` pode ficar grande (~10MB). Considere gzip.

5. **Offline**: Depois de construído, funciona completamente offline!

## 📄 Ficheiros Criados

- ✓ `scripts/build_egw_youtube_index.py` - Script de construção
- ✓ `scripts/build_egw_crossrefs.py` - Versão anterior (compatível)
- ✓ `scripts/build_egw_integration.py` - Versão avançada
- ✓ `src/js/egw-crossrefs.js` - Módulo JavaScript
- ✓ `src/js/egw-integration-example.js` - Exemplo de integração
- ✓ `src/css/egw-crossrefs.css` - Estilos CSS
- ✓ `requirements-egw.txt` - Dependências
- ✓ `EGW_INTEGRATION_README.md` - Documentação completa
- ✓ `QUICKSTART.md` - Este ficheiro

## 🎓 Próximos Passos

1. Construir o índice com alguns canais
2. Testar na aplicação
3. Adicionar mais canais conforme necessário
4. Explorar customizações de UI

## 📞 Suporte

Consulte `EGW_INTEGRATION_README.md` para documentação completa.

---

**Importante**: A primeira construção pode demorar algum tempo. Use `--limit 5` para começar rapidamente!
