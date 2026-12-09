# 📊 Recursos JSON para Integração

Dados abertos em formato JSON sobre escritos cristãos que podem enriquecer a bible-webapp.

---

## 🏆 Recursos Principais

### 1. **Bible Cross-References (Treasury of Scripture Knowledge)**
📌 Referências cruzadas oficiais

- **Repo:** [CrossReferences-org/bible-cross-references](https://github.com/CrossReferences-org/bible-cross-references)
- **Tipo:** JSON + TSV
- **Conteúdo:** 
  - Referências cruzadas (versículo → versículos relacionados)
  - Mapeamento por frases (phrase-level anchors)
  - Múltiplas traduções: KJV, BSB, Segond 21 (Francês), Ou Vertaling (Afrikaans)
- **Formato:**
  ```json
  {
    "verse_id": 10,
    "kjv": "beginning",
    "bsb": "beginning",
    "refs": [
      [166970, 166980, 166990],  // Prov 8:22-24
      [169170],                   // Prov 16:4
      [248100]                    // Mark 13:19
    ]
  }
  ```
- **Licença:** CC BY 4.0 (aberto)
- **Uso:** Mostrar relacionadas quando ler um versículo
- **Status:** ✅ Pronto para usar

---

### 2. **Open Christian Data**
📌 Maior coleção de literatura cristã estruturada

- **Repo:** [OpenChristianData/open-christian-data](https://github.com/OpenChristianData/open-christian-data)
- **Tipo:** JSON puro (estruturado, limpo)
- **Conteúdo:** 541.000+ registros
  
**Bíblia:**
- Berean Standard Bible: 66 livros, 31.086 versículos (CC0)
- Múltiplas traduções

**Comentários Bíblicos (All Public Domain):**
- Matthew Henry's Complete Commentary (5.344 entradas)
- Barnes' Notes on the NT (7.322 entradas)
- Calvin's Commentaries (13.338 entradas)
- Wesley's Notes on the Bible (17.564 entradas)
- Jamieson-Fausset-Brown, John Gill, Adam Clarke, Keil-Delitzsch

**Dicionários & Referências:**
- Easton's Bible Dictionary (3.963 entradas)
- Smith's Bible Dictionary (4.560 entradas)
- Nave's Topical Bible (5.322 tópicos, 76.957 referências)
- Torrey's Topical Textbook (623 tópicos, 21.580 refs)

**Estudos Devocionais:**
- Spurgeon's Morning and Evening (732 entradas)

**Padres da Igreja & Autores Históricos:**
- 325 autores, 70.164 citações

**Formato Exemplo:**
```json
{
  "book": "Matthew",
  "chapter": 3,
  "verse": 16,
  "text": "And Jesus, when he was baptized...",
  "commentary": {
    "matthew_henry": "John's humility in hesitating...",
    "barnes": "This was the first act of Jesus' ministry...",
    "calvin": "Christ was baptized to fulfill all righteousness..."
  }
}
```

- **Licença:** Public Domain + CC0
- **Uso:** Comentários contextuais, dicionários de conceitos
- **Status:** ✅ Pronto para integrar

---

### 3. **Bible Databases (scrollmapper)**
📌 Múltiplas versões bíblicas e bases de referência

- **Repo:** [scrollmapper/bible_databases](https://github.com/scrollmapper/bible_databases)
- **Tipo:** JSON, CSV, MySQL, SQLite
- **Conteúdo:**
  - 100+ versões bíblicas (português, inglês, francês, latim, grego original, etc.)
  - Cross-references de OpenBible.info
  - Múltiplos formatos de acesso

**Versões disponíveis incluem:**
- King James Version (KJV)
- American Standard Version (ASV)
- Young's Literal Translation (YLT)
- Português: Almeida Corrigida, Almeida Revista, etc.
- Grego Original (WLC - Westminster Leningrad Codex)

**Formato JSON:**
```json
{
  "book": "Genesis",
  "chapter": 1,
  "verse": 1,
  "text": "In the beginning God created the heavens and the earth.",
  "language": "en",
  "version": "BSB"
}
```

- **Licença:** Misto (maioria public domain)
- **Uso:** Múltiplas traduções lado a lado
- **Status:** ✅ Pronto para usar

---

### 4. **Ellen G. White Writings Resources**

#### A. **egw-tools** (Command-line Search)
- **Repo:** [gershomj/egw-tools](https://github.com/gershomj/egw-tools)
- **Tipo:** SQLite + JSON output
- **Conteúdo:** Todos os escritos publicados de Ellen G. White
- **Funcionalidades:**
  - Busca por palavra-chave
  - Concordância completa do KJV
  - Rastreamento de etimologia (English → original language → uso bíblico → comentário EGW)
- **Uso:** Indexação offline de Ellen White
- **Status:** ✅ Ferramenta pronta

#### B. **egw-writings-mcp** (REST API + MCP)
- **Repo:** [daniel-odrinski/egw-writings-mcp](https://github.com/daniel-odrinski/egw-writings-mcp)
- **Tipo:** HTTP REST API + MCP (Model Context Protocol)
- **Conteúdo:** Plataforma de pesquisa completa dos escritos de Ellen G. White
- **Funcionalidades:**
  - Full-text search com SQLite FTS5
  - API REST (JSON)
  - Geração de PDFs
  - Suporte multilíngue (150+ idiomas)
  - Offline operation
- **Exemplo de API:**
  ```bash
  GET /api/search?q=baptism&limit=10
  GET /api/book/early-writings/chapter/1
  GET /api/verse-references?book=matthew&chapter=3&verse=16
  ```
- **Uso:** Integração REST direta na web app
- **Status:** ✅ API pronta para usar

---

## 📊 Comparação de Recursos

| Recurso | Tipo | Tamanho | Licença | Prioridade |
|---------|------|---------|---------|-----------|
| Bible Cross-References | JSON | Pequeno | CC BY 4.0 | ⭐⭐⭐ |
| Open Christian Data | JSON | Grande | Public Domain | ⭐⭐⭐ |
| Bible Databases | JSON/SQLite | Médio-Grande | Mixed | ⭐⭐⭐ |
| egw-tools | SQLite | Médio | Open | ⭐⭐ |
| egw-writings-mcp | REST API | Remoto | Open | ⭐⭐⭐ |

---

## 🚀 Estratégia de Integração

### **Fase 1: Referências Cruzadas (Rápido)**
✅ **Uso:** Bible Cross-References JSON  
✅ **Tempo:** 1-2 dias  
✅ **Complexidade:** Baixa  

```javascript
// Carregar referências cruzadas
const crossRefs = await fetch('data/bible-cross-references.json');
const refs = crossRefs[verseId];

// Mostrar relacionadas no painel
displayRelatedVerses(refs);
```

---

### **Fase 2: Comentários (Integração)**
✅ **Uso:** Open Christian Data - Comentários  
✅ **Tempo:** 2-3 dias  
✅ **Complexidade:** Média  

```javascript
// Carregar comentário de um versículo
const commentary = await fetch(`data/commentaries/matthew-henry/matthew.json`);
displayCommentary(commentary[chapter][verse]);
```

---

### **Fase 3: Ellen G. White API (Avançado)**
✅ **Uso:** egw-writings-mcp REST API  
✅ **Tempo:** 1-2 dias  
✅ **Complexidade:** Média  

```javascript
// Buscar referências de Ellen White
const egwRefs = await fetch('https://egw-api.example.com/search?q=baptism');
displayEGWReferences(egwRefs);
```

---

## 📥 Como Usar

### Opção A: Download Local (Recomendado)

```bash
# 1. Clonar Open Christian Data
git clone https://github.com/OpenChristianData/open-christian-data.git
cd open-christian-data

# 2. Copiar JSON para bible-webapp
cp -r data/bible/* /caminho/bible-webapp/data/bible-data/
cp -r data/commentaries/* /caminho/bible-webapp/data/commentaries/

# 3. Na app, carregar:
const bible = require('./data/bible-data/');
const commentaries = require('./data/commentaries/');
```

### Opção B: Fetch Remoto (APIs)

```javascript
// Buscar referências cruzadas
const crossRefs = await fetch(
  'https://raw.githubusercontent.com/CrossReferences-org/bible-cross-references/main/json/cross_references.json'
).then(r => r.json());

// Buscar via egw-writings-mcp
const egwResults = await fetch(
  'https://egw-research.example.com/api/search?q=resurrection'
).then(r => r.json());
```

### Opção C: Híbrida (Recomendado)

```javascript
// Dados locais para Bíblia + comentários
const localBible = require('./data/bible-data/');

// API remota para Ellen White (atualizado)
const egwRefs = await fetch('https://egw-api.example.com/search?q=...');

// Cache para melhor performance
localStorage.setItem('bible-data', JSON.stringify(localBible));
```

---

## 📦 Tamanho de Dados

| Recurso | Tamanho | Descompactado | Notas |
|---------|---------|---------------|-------|
| Bible Cross-References | 50 MB | 150 MB | Múltiplas traduções |
| Open Christian Data | 200 MB | 600 MB | Comentários inclusos |
| Bible Databases (100+ versões) | 500 MB | 1.5 GB | Muita redundância |
| egw-tools (EGW SQLite) | 100 MB | 100 MB | Comprimido naturalmente |

**Recomendação:** Começar com Bible Cross-References (rápido), depois adicionar Open Christian Data.

---

## 🔗 Links

| Recurso | Link |
|---------|------|
| Bible Cross-References | https://github.com/CrossReferences-org/bible-cross-references |
| Open Christian Data | https://github.com/OpenChristianData/open-christian-data |
| Bible Databases | https://github.com/scrollmapper/bible_databases |
| egw-tools | https://github.com/gershomj/egw-tools |
| egw-writings-mcp | https://github.com/daniel-odrinski/egw-writings-mcp |

---

## 📋 Próximos Passos

1. **Explorar Open Christian Data**
   ```bash
   git clone https://github.com/OpenChristianData/open-christian-data.git
   ls open-christian-data/data/
   ```

2. **Testar com um comentário**
   ```javascript
   const matthew = require('./data/commentaries/matthew-henry/matthew.json');
   console.log(matthew['3']['16']); // Matthew 3:16
   ```

3. **Integrar egw-writings-mcp**
   ```bash
   docker run -p 3000:3000 egw-research:latest
   curl http://localhost:3000/api/search?q=baptism
   ```

4. **Versionar com Git**
   ```bash
   git add data/commentaries/
   git commit -m "Add Matthew Henry's Commentary"
   ```

---

**Pronto para começar?** Qual recurso interessa mais?
