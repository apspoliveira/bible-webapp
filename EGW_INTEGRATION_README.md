# EGW Cross-References Integration

Integração de referências cruzadas do Spirit of Prophecy (Ellen G. White) na aplicação `bible-webapp`.

## 📌 Visão Geral

Este sistema permite que ao pesquisar um versículo bíblico na aplicação, o utilizador veja:

1. **Referências em YouTube** - Trechos de sermões de canais cristãos que citam o versículo
2. **Referências EGW** - Passagens dos escritos de Ellen G. White que comentam sobre o versículo
3. **Estudos relacionados** - Livros de estudo do Spirit of Prophecy no sistema

## 🛠️ Instalação

### Pré-requisitos

```bash
# Python 3.7+
python --version

# Dependências Python
pip install -r requirements-egw.txt
```

### Dependências Python

Crie um arquivo `requirements-egw.txt`:

```
youtube-transcript-api>=0.6.1
yt-dlp>=2023.11.16
pymupdf>=1.23.0
```

### Integração na Aplicação

1. **Incluir o módulo JavaScript**:

Adicione ao `index.html` ou ao arquivo de carregamento de scripts:

```html
<!-- EGW Cross-references -->
<link rel="stylesheet" href="src/css/egw-crossrefs.css">
<script src="src/js/egw-crossrefs.js"></script>
```

2. **Incluir o data loader**:

Verifique se o `src/js/dataloader.js` está configurado (já está incluído no código original):

```javascript
egw: { files: ['data/egw_crossrefs.js'], globals: ['EGW_CROSSREFS'], mb: 1 },
```

## 📊 Construir o Índice

### Opção 1: Referências de YouTube

Baixe transcripts de um canal YouTube e construa o índice:

```bash
cd scripts

# Baixar de um canal específico
python build_egw_integration.py --source youtube \
  --channel-url "https://www.youtube.com/@channelname"

# Exemplo com um canal Adventista
python build_egw_integration.py --source youtube \
  --channel-url "https://www.youtube.com/@newlifesdachurchnairobi"
```

Este comando vai:
1. Listar todos os vídeos do canal
2. Baixar as transcrições disponíveis
3. Extrair referências bíblicas das transcrições
4. Criar o arquivo `data/egw_crossrefs.js`

### Opção 2: Usar PDF Local

Se tiver o PDF `egw-index-scripture.pdf`:

```bash
python build_egw_integration.py --source pdf \
  --pdf-path "../sources/egw-index-scripture.pdf"
```

### Opção 3: Combinar Múltiplas Fontes

```bash
python build_egw_integration.py --source all \
  --channel-url "https://www.youtube.com/@channelname" \
  --pdf-path "../sources/egw-index-scripture.pdf"
```

### Opções Adicionais

```bash
# Especificar arquivo de saída
python build_egw_integration.py --source youtube \
  --channel-url "https://..." \
  --output-file "../data/egw_crossrefs.js"

# Limpar cache antes de construir
python build_egw_integration.py --source youtube \
  --channel-url "https://..." \
  --clear-cache

# Ver arquivo de log
tail -f egw_integration.log
```

## 💻 Uso na Aplicação

### Carregar dados

```javascript
// Carregar cross-references (retorna Promise)
await EGWCrossrefs.load();

// Verificar se tem dados carregados
if (EGWCrossrefs.getMetadata().total_verses > 0) {
  console.log('Cross-references loaded!');
}
```

### Obter referências de um versículo

```javascript
// Versículo em formato "book.chapter.verse" (livro 0-based)
// Exemplo: Genesis 1:1 é "0.1.1"
const refs = EGWCrossrefs.getReferences('0.1.1');

// Cada referência tem:
// {
//   type: 'youtube' | 'egw' | 'study-book',
//   source: 'YouTube Sermon' | 'Spirit of Prophecy' | 'Study Book',
//   title: 'Título do vídeo/livro',
//   url: 'https://...',
//   snippet: 'Trecho do texto',
//   timestamp: '2024-01-15T10:30:00'
// }
```

### Filtrar por tipo

```javascript
// Apenas referências do YouTube
const youtubeRefs = EGWCrossrefs.getByType('0.1.1', 'youtube');

// Apenas referências do Spirit of Prophecy
const egwRefs = EGWCrossrefs.getByType('0.1.1', 'egw');
```

### Verificar se versículo tem referências

```javascript
if (EGWCrossrefs.hasReferences('0.1.1')) {
  console.log('Versículo tem referências!');
}
```

### Exibir painel de referências

```javascript
// Criar painel HTML
const panel = EGWCrossrefs.createReferencePanel('0.1.1', {
  maxItems: 10,
  showType: true
});

// Adicionar ao DOM
document.getElementById('verse-container').appendChild(panel);
```

### Injetar painéis em todos os versículos

```javascript
// Encontrar todos os elementos de versículos e adicionar painéis de referências
EGWCrossrefs.injectIntoBible('.verse', {
  maxItems: 5,
  showType: true
});
```

### Pesquisar referências

```javascript
// Buscar referências contendo uma palavra-chave
const results = EGWCrossrefs.search('resurrection');

// Resultado é um mapa: { 'book.chapter.verse': [...referencias] }
Object.keys(results).forEach(verseKey => {
  console.log(EGWCrossrefs.formatVerseKey(verseKey), results[verseKey]);
});
```

## 📂 Estrutura de Dados

### Formato do Índice (egw_crossrefs.js)

```javascript
window.EGW_CROSSREFS = {
  "0.1.1": [  // Genesis 1:1
    {
      "type": "youtube",
      "source": "YouTube Sermon",
      "title": "Genesis 1 - Creation Study",
      "url": "https://www.youtube.com/watch?v=abc123",
      "snippet": "In the beginning, God created the heavens and the earth...",
      "timestamp": "2024-01-15T10:30:00"
    },
    {
      "type": "egw",
      "source": "Spirit of Prophecy",
      "title": "Desire of Ages, Chapter 1",
      "url": "https://a.egwwritings.org/...",
      "snippet": "The opening words of Scripture...",
      "timestamp": "2024-01-15T10:30:00"
    }
  ],
  // ... mais versículos
};

window.EGW_CROSSREFS_META = {
  "total_verses": 1250,
  "total_references": 3847,
  "by_type": {
    "youtube": 2500,
    "egw": 1200,
    "study-book": 147
  },
  "generated_at": "2024-01-15T10:30:00"
};
```

## 🎯 Casos de Uso

### 1. Pesquisador Bíblico

Ao estudar um versículo específico, pode ver imediatamente como Ellen G. White comenta sobre ele e encontrar sermões relacionados.

### 2. Pastor/Pregador

Encontra referências de sermões para usar como base para uma pregação ou estudo bíblico.

### 3. Estudante Adventista

Acessa recursos complementares enquanto estuda a Bíblia, deepening compreensão através de múltiplas perspectivas.

## ⚙️ Configuração Avançada

### Adicionar Novo Canal YouTube

No script `build_egw_integration.py`, use um URL diferente:

```bash
python build_egw_integration.py --source youtube \
  --channel-url "https://www.youtube.com/@seu_canal"
```

### Customizar Estilo

Edite `src/css/egw-crossrefs.css` para mudar cores, tamanhos, etc.

### Integração com Commentary Panel

Se usar painéis de comentários, adicione:

```javascript
// Após carregar dados do versículo
await EGWCrossrefs.load();
const panel = EGWCrossrefs.createReferencePanel(verseKey);
document.getElementById('commentary-panel').appendChild(panel);
```

## 🔍 Troubleshooting

### "EGW_CROSSREFS não está definido"

Verifique se:
1. O arquivo `data/egw_crossrefs.js` existe
2. O script foi carregado (verificar DevTools > Network)
3. Nenhum erro de parsing JSON

### YouTube: "Transcripts disabled"

Alguns vídeos não têm transcrições habilitadas. O script automaticamente pula estes.

### YouTube: "Rate limited"

O script automaticamente aguarda e tenta novamente. Pode demorar mais com canais grandes.

### Arquivo PDF não encontrado

Certifique-se de:
1. PDF em `../sources/egw-index-scripture.pdf`
2. Usar caminho correto com `--pdf-path`

## 📝 Logs

Verificar arquivo `egw_integration.log` para debugging:

```bash
# Ver últimas linhas
tail -50 egw_integration.log

# Monitorar em tempo real
tail -f egw_integration.log

# Filtrar por tipo
grep "ERROR" egw_integration.log
grep "WARN" egw_integration.log
```

## 🚀 Próximos Passos

1. **Implementar API EGW Writings** - Acesso direto aos escritos de Ellen G. White
2. **Indexação FTS** - Busca full-text nas referências
3. **UI Avançada** - Painel lateral com histórico, favoritos
4. **Sincronização** - Atualizar índice automaticamente
5. **Exportação** - Baixar referências como PDF/EPUB

## 📄 Licença

O código de integração é licenciado sob a mesma licença do projeto bible-webapp.

Os escritos de Ellen G. White em a.egwwritings.org estão sob domínio público ou
com permissão da Ellen G. White Estate. YouTube transcripts estão sob as termos
de serviço do YouTube.

## 🤝 Contribuição

Para melhorias:

1. Adicionar mais canais YouTube
2. Melhorar extração de versículos bíblicos
3. Integração com outras fontes de dados
4. Melhorar UI/UX

## 📞 Suporte

Para problemas ou sugestões, abra uma issue no repositório.
