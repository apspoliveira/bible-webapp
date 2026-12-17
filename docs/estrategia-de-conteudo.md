# Estratégia de conteúdo

Skill `content-strategy` (marketingskills), adaptada a esta app: aqui o "conteúdo" é o que a biblioteca guarda e o que a app mostra de cada versículo. Não há tráfego de pesquisa nem funil de vendas; a parte de SEO e de canais da skill não se aplica e foi deixada de fora.

Números de 2026-12-17, medidos em `data/study-books/**` (cada livro, vídeo ou post guarda as referências que cita) contra os 31 102 versículos de `data/bible_pt.json`.

## 1. De onde partir: a biblioteca

| Fonte | Itens | Versículos com pelo menos um item |
|---|---|---|
| Revistas | 2 865 | 30 364 |
| Livros e outros (biblioteca, literatura, dissertações, família, poesia, música) | 514 | 29 542 |
| Escola Sabatina | 188 | 28 167 |
| Vídeos e áudios (AudioVerse, YouTube, podcasts, 3ABN, Amara) | 22 456 | 17 759 |
| Espírito de Profecia | 604 | 16 389 |
| Redes sociais (Facebook, Instagram) | 1 261 | 7 103 |

- **Cobertura:** 99,4 % dos versículos têm pelo menos um item e nenhum capítulo está vazio. Cobertura já não é o problema.
- **Profundidade:** mediana de 24 itens por versículo, 10 % dos versículos têm 6 ou menos e 10 % têm mais de 102. O máximo é 1 460.
- **Versículos finos** (menos de 5 itens): 2 228. Concentram-se em Cânticos (86 %), 3 João, Obadias, 2 João, 1 Crónicas (64 %; os primeiros capítulos são genealogias, o que o explica provavelmente), Lamentações e 2 Crónicas.
- **Sem vídeo nem áudio:** 13 343 versículos (43 %). Os piores: Filemom, Obadias, 1 Crónicas, Cânticos, Lamentações, 2 Samuel.

**Conclusão:** acrescentar mais itens aos versículos já cheios rende pouco. O que falta é que cada versículo tenha uma leitura curta e boa à mão, e que os livros pequenos e as genealogias deixem de ficar vazios. Isto liga com a direção da app (prática livre e leituras curtas e suaves) e com a regra de só guardar o que cita versículos.

## 2. Pilares

Quatro, os mesmos do menu, para o conteúdo e a navegação falarem da mesma coisa:

1. **Ler e estudar:** o versículo com tudo à volta (versões, comentário, referências, lição).
2. **Temas:** o mesmo conteúdo visto por assunto (Thompson, Nave, Torrey, dicionários, biblioteca).
3. **Praticar:** decorar e percorrer (memorização, Maratona TSK, listas).
4. **Biblioteca:** o que sustenta os três anteriores (livros, revistas, vídeos, áudios, redes sociais).

Cada item importado deve servir pelo menos um pilar, senão não entra.

## 3. Portão de qualidade para importar

A skill pede, antes de cada peça, uma frase sobre o que ela acrescenta. Para a biblioteca fica assim:

1. **Cita versículos?** Se não, não se guarda. Esta regra já existe (`scripts/verse_filter.py`).
2. **A citação é da peça e não da página à volta?** O caso do 3ABN mostrou que um texto de página partilhada gerava 350 versículos falsos. Corrigido na captura, e os 62 itens afetados foram retirados.
3. **Acrescenta algo ao versículo?** Prefere-se o que cobre um versículo fino ou sem vídeo e áudio; uma 25.ª pregação sobre João 3:16 vale pouco.
4. **Tem uma frase que se possa ler em 10 segundos?** É a unidade que a app mostra ao praticar.

## 4. Prioridades (pontuação)

Os pesos da skill (impacto 40 %, encaixe 30 %, procura 20 %, esforço 10 %) adaptados: *procura* passa a ser "com que frequência o versículo é aberto ou praticado".

| Ideia | Impacto | Encaixe | Uso | Esforço | Total |
|---|---|---|---|---|---|
| Frase curta por versículo (resumo em 1 linha) | 9 | 10 | 9 | 5 | 8,7 |
| Cobrir os livros finos (Cânticos, Obadias, 2 e 3 João, Naum, Lamentações) com vídeos, áudios e leituras | 6 | 9 | 5 | 6 | 6,7 |
| Genealogias de 1 Crónicas: uma leitura por bloco em vez de por versículo | 5 | 8 | 4 | 7 | 5,9 |
| Mais vídeos para versículos já com 100+ itens | 2 | 5 | 6 | 8 | 4,1 |

Pontuação = soma de nota × peso. Os valores são estimativas minhas, não medições, por isso servem para ordenar e não para decidir sozinhos.

## 5. Calendário 60/30/10, em trabalho de importação

- **60 % profundidade onde há falta:** livros finos e versículos sem vídeo/áudio (fontes: AudioVerse e Internet Archive já em uso).
- **30 % leituras curtas:** frase de abertura por versículo e por item, para a prática e o painel de estudo.
- **10 % experiências:** uma fonte nova ou formato novo por mês (por exemplo o Facebook, que já exigiu a correção acima), com o portão da secção 3.

## 6. Disciplina por formato

- **Vídeo e áudio:** a transcrição é o conteúdo; guardar cada citação com o minuto, para abrir ali.
- **Redes sociais:** só a legenda do post (agora cortada em "Ver menos").
- **Livro e revista:** referência por capítulo ou página, não pelo livro todo.
- **Leitura curta:** uma frase, em português, sem linguagem de catálogo, uma ligação a partir de cada versículo.

## 7. "Criar uma vez, distribuir duas": o que já acontece

Um item importado alimenta, sem trabalho extra: a biblioteca, os temas, as sugestões por versículo, a página inicial ("Hoje") e a prática. Falta só o passo da frase curta (secção 4, primeira linha), para o mesmo item aparecer também como leitura suave.

## 8. Próximos passos sugeridos

1. Medir, por mês, os versículos finos e os sem vídeo/áudio (o script desta análise pode virar `scripts/content_gaps.py`).
2. Escolher uma fonte de áudio/vídeo para Cânticos, Obadias, 2 e 3 João, Naum e Lamentações.
3. Decidir se a frase curta por versículo se gera automaticamente ou se se escolhe à mão (muda o esforço desta tarefa).

Nota: os números desta página foram recalculados com `scripts/content_gaps.py`, que fica como ferramenta para repetir a medição.
