# 📚 Escola Sabatina - Guia Rápido (5 minutos)

Comece a estudar a Escola Sabatina **agora mesmo** com a bible-webapp.

---

## ⭐ Novo: a lição desta semana dentro da app

Abra **http://localhost:8791/escola-sabatina.html** (Menu → Escola Sabatina → Lição desta semana).

- Abre automaticamente a lição da semana, no dia de hoje (Edição de Portugal por omissão; também Adultos e Jovens).
- Texto completo de cada dia, de sábado a sexta, com o verso áureo e as perguntas.
- Cada texto bíblico abre um **estudo aprofundado** em separadores:
  - **Texto**: ARC/NVI da lição, ACF, Matos Soares e King James lado a lado, título da perícope, contexto antes/depois e capítulo completo.
  - **Original**: cada palavra hebraica/grega com Strong, léxico BDB/Thayer (com tradução), todas as ocorrências na Bíblia e a Septuaginta (LXX) no AT.
  - **Referências**: TSK completo, com as referências mais citadas na passagem.
  - **Temas**: Thompson, Nave e Torrey.
  - **Dicionários**: Easton (PT), Smith, CBC, ISBE, Webster 1828/1913 e Dicionário da Língua Portuguesa.
  - **Comentário**: Comentário Bíblico Adventista (se os dados estiverem instalados).
  - **Biblioteca**: o versículo em Ellen G. White, livros, revistas, dissertações, vídeos, poesia e músicas, e o explorador com todas as fontes.
  - As referências mostram o texto ao passar o rato; ao tocar, abrem o seu próprio estudo (botão ← para voltar).
- **Textos bíblicos para cada parágrafo** (interruptor no topo de cada dia): debaixo de cada parágrafo, citação e pergunta da lição aparecem os versículos que fundamentam *o que o texto diz*, além dos versículos que a lição cita. A ligação faz-se frase a frase, por semelhança de conteúdo com toda a Bíblia (ACF), pelas referências cruzadas TSK dos textos citados e pelas referências do dicionário Easton para as pessoas e os lugares mencionados. Os candidatos são depois ordenados como no menu de referências cruzadas («Pesos das valorizações»: palavras coloridas 3, termos divinos 1, sinónimos 4, códigos Strong's 5, ligações na rede 1, editáveis no topo de cada dia), e ficam os primeiros. Cada versículo mostra a posição, a pontuação e os critérios que contaram. As etiquetas indicam a razão ("TSK de Gn 6:9", "Dicionário: Noé", "citação"). As palavras em comum aparecem marcadas a cor. Os textos encontrados entram também no estudo exportado, ao lado de cada pergunta.
- **Prática livre** (escrever os versículos de memória): o botão verde «Prática livre» aparece no painel de qualquer texto bíblico da lição (os da lição e os que surgem no estudo), em cada lista de textos por parágrafo («Praticar estes textos»), no fim de cada dia, no verso áureo e em «Todos os textos da semana». Ao estudar um versículo, também há botões em todas as listas de referências: todas as referências TSK, as mais citadas e as de cada versículo; o capítulo inteiro; as ocorrências de cada palavra hebraica ou grega; as referências de cada entrada de léxico, tema (Thompson, Nave, Torrey) ou dicionário; cada nota do comentário. No estudo exaustivo há botões em cada parágrafo, em cada dia, nos versículos que mais sustentam a lição, no glossário, nos temas, nas ligações e nos textos-ponte. Cada botão abre (e volta a fechar) uma caixa de prática logo por baixo, com um versículo por linha: escreve-se o versículo à frente da referência e Tab completa as palavras. A única opção é «Palavras por Tab». Quando um versículo fica completo, o cursor passa sozinho para a linha seguinte ainda por fazer (também na prática livre da página inicial). O que escreveu fica guardado neste navegador; «Abrir na página de prática livre» envia os versículos para a aba «Escola Sabatina · Lição N» da prática livre (página inicial → Ficheiro .md / prática livre), um por linha. As referências que já lá estão não se repetem.
- **Vídeos de cada dia**: no fim de cada dia, «Vídeos e áudios que citam versículos deste dia» mostra os vídeos e as pregações importados cujas transcrições citam versículos relacionados com a lição desse dia — os textos do dia (verde), os textos encontrados para os seus parágrafos (amarelo) e as referências TSK desses textos (azul) — com o texto de cada versículo, o momento do vídeo (▶) e, ao abrir, o que é dito nesse momento (traduzido). O estudo exaustivo tem a mesma secção para cada dia.
- **Transcrições do YouTube, AudioVerse, 3ABN, Amara, podcasts e Internet Archive**: o painel de cada texto tem o separador **Vídeos e áudios**, com os vídeos e as pregações importados que citam esse texto e o momento exato. Por baixo de cada momento aparecem, a cinzento («citado perto»), os outros versículos que o vídeo cita antes e depois dele, com o seu texto, o minuto em que são citados e a distância ao texto clicado. Cada momento próximo aparece uma só vez, por baixo da citação do texto clicado mais próxima. Por omissão contam os de todo o vídeo. No topo, «Versículos citados até … min antes e … min depois» filtra quantos minutos podem existir antes e depois de onde aparece o versículo (cada lado à parte, aceita meios minutos; vazio = todo o vídeo; «Todo o vídeo» limpa os dois). O filtro fica guardado neste navegador. «O que é dito neste momento» mostra também o que vem antes e depois. Aparecem até 50 vídeos, primeiro os que citam mais versículos perto do texto clicado. ▶ abre o vídeo do YouTube, ou o áudio do AudioVerse, do podcast ou do Internet Archive, nesse segundo. Por baixo de cada título aparece a origem (plataforma, igreja ou ministério e orador), e «Ver no AudioVerse», «Ver no Internet Archive» ou «Página do episódio» (podcasts) abre a página original. As transcrições destas plataformas ficam em `data/media/<plataforma>/` (ver `data/media/README.md`): `python3 scripts/download_media_transcripts.py` descarrega-as e o mesmo `import_youtube_transcripts.py` junta-as à biblioteca. No estudo exaustivo, os vídeos da lição com transcrição importada mostram os textos bíblicos que citam (a verde os que a lição também cita), os momentos em que falam dos textos da lição e a transcrição completa. A secção «O que dizem os vídeos sobre os textos da lição» junta todas as transcrições que citam textos da semana. As transcrições em inglês são traduzidas automaticamente. Para juntar novas transcrições descarregadas: `.venv/bin/python scripts/import_youtube_transcripts.py`.
- Separador **Estudo exaustivo** (semana inteira ou um dia): **prática livre com os versículos um por linha**: textos citados, versículos que mais sustentam a lição, todos os textos de cada parágrafo e textos-ponte, à escolha, com «Abrir na prática livre» e «Copiar lista». Os recursos em inglês (léxicos hebraico e grego, temas de Thompson, Nave e Torrey, dicionários ingleses, comentário, títulos de vídeos) são **traduzidos automaticamente para português** quando aparecem no ecrã. As referências bíblicas continuam a ser ligações, e «Ver original (inglês)» mostra o texto inglês. Também: **leitura bíblica de todo o texto da lição** (cada parágrafo de cada dia com os seus textos) e **versículos que mais sustentam a lição** (os que servem de base a vários parágrafos). Também: glossário da lição, palavras-chave em hebraico e grego, temas recorrentes de Thompson, ligações entre os textos da lição, textos-ponte (TSK) e vídeos sobre a lição nos canais guardados.
- Espaço para responder a cada pergunta, notas por dia e notas da semana, tudo guardado no navegador.
- Visão geral: plano da semana, todos os textos bíblicos, todas as perguntas, citações de Ellen G. White e introdução ao trimestre.
- «Exportar estudo» descarrega as respostas e notas em Markdown.
- A lição vem da API pública do Sabbath School (Adventech) e fica guardada para uso offline.

---

## ✅ Checklist Rápido

### 1️⃣ Iniciar a App (1 min)
```bash
cd /home/antonio/Transferências/bible-webapp
bash start.sh
```

Depois abra: **http://localhost:8791**

---

### 2️⃣ Escolher Ferramenta (Depende do seu objetivo)

#### Para **aprofundar versículos-chave** ⭐ (Mais popular)
```
Menu → Todas as ferramentas → Explorar referências
Digitar: Mateus 3:16
Ver: 20+ versículos relacionados
```

#### Para **estudar um tema** 
```
Menu → Todas as ferramentas → Concordância
Digitar: batismo
Ver: 100+ versículos sobre o tema
```

#### Para **ver contexto histórico**
```
Menu → Todas as ferramentas → Comentário
Digitar: Mateus 3:14
Ver: Explicações de Matthew Henry, Barnes, Calvin
```

#### Para **seguir desenvolvimento de um tema**
```
Menu → Todas as ferramentas → Cadeia Thompson
Digitar: batismo
Ver: Como o tema se desenvolve do AT ao NT
```

#### Para **conselhos espirituais**
```
Menu → Todas as ferramentas → Espírito de Profecia
Buscar tema ou livro
Ver: Recomendações de Ellen White
```

#### Para **ouvir sermões** 🎬
```
Menu → Todas as ferramentas → Vídeos e áudios
(Depois de baixar transcripts)
```

---

## 📖 Exemplo Prático (Hoje Mesmo)

**Lição desta semana:** Batismo de Jesus (Mateus 3:13-17)

### Passo 1: Abrir app
```
http://localhost:8791
```

### Passo 2: Referências Cruzadas
```
Menu → Explorar referências
Digitar: Mateus 3:16

Resultado: Vê automaticamente:
  ✓ Marcos 1:9-11
  ✓ Lucas 3:21-22
  ✓ João 1:29-34
  ... (mais 15-20)
```

### Passo 3: Clique em qualquer versículo relacionado
```
Ex: Clique em "Hebreus 10:5-7"
Vê novo conjunto de referências

Descoberta: Vê que batismo é:
  - Obediência profética
  - Humildade
  - Dedicação
  - Exemplo
```

### Resultado:
```
Em 5 minutos, você viu:
  - Paralelos nos 4 Evangelhos
  - Conexão com Antigo Testamento
  - Significado teológico
  - Perspectivas diferentes
```

---

## 🎯 Escolher por Tipo de Estudo

| Seu Objetivo | Ferramenta | Tempo |
|---|---|---|
| Encontrar versículos relacionados | Referências Cruzadas | 5 min |
| Estudar fundo uma palavra/tema | Concordância | 10 min |
| Entender histórico/cultural | Comentário | 10 min |
| Ver desenvolvimento bíblico | Cadeia Thompson | 10 min |
| Ter perspectiva espiritual | Ellen White | 5 min |
| Ouvir diferentes pregadores | YouTube | 15 min |
| Memorizar versículos | App Principal | 10 min |

---

## 💡 Dicas de Ouro

✅ **Dica 1:** Começar com "Referências Cruzadas" (mais intuitivo)

✅ **Dica 2:** Usar em grupo (projetar na tela, discutir)

✅ **Dica 3:** Dark mode → Configurações → (ícone de engrenagem)

✅ **Dica 4:** Em tablet/celular funciona igual

✅ **Dica 5:** Offline → Funciona sem internet (após primeiro uso)

---

## 🚀 Próximos Passos

1. **Agora:** Abrir app e testar
   ```bash
   bash start.sh
   # Depois: http://localhost:8791
   ```

2. **Esta semana:** Usar em seu estudo pessoal

3. **No sábado:** Usar em classe/apresentação

4. **Depois:** Adicionar YouTube
   ```bash
   source venv/bin/activate
   python3 scripts/download_youtube_transcripts.py --limit 5
   ```

---

## 📞 Precisa de Mais?

Guias completos disponíveis:
- `SABBATH_SCHOOL_GUIDE.md` - Guia detalhado (este)
- `YOUTUBE_GUIDE.md` - Como adicionar sermões
- `README.md` - Visão geral completa

---

**Comece agora! A app aguarda.** 🙏📖

```bash
cd /home/antonio/Transferências/bible-webapp && bash start.sh
```

E abra: **http://localhost:8791**

✨ Bom estudo!
