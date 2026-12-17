# CRO da página inicial

Skill `cro` (marketingskills), adaptada: aqui "converter" é chegar depressa a ler ou praticar um versículo. Não há registo, preços nem formulário. Analisei só a página inicial (`/app/`), em desktop (1280 px) e telemóvel (390 px). Não tenho dados de uso, por isso as recomendações são de leitura da página e não de medição.

## Teste das três respostas (ecrã sozinho)

| Pergunta | Resposta no ecrã | Estado |
|---|---|---|
| O que é? | «Um espaço para estudar» (barra lateral: «Estudo bíblico») | Vaga: não diz que é Bíblia com comentário, referências e prática |
| O que recebo? | «Encontre uma passagem, explore referências ou continue a sua leitura.» | Clara |
| Onde atuo? | Caixa «Pesquisar passagem ou ferramenta» | Clara: uma ação principal, bem visível |

## Contagens (primeiro ecrã, telemóvel)

| | Antes | Depois |
|---|---|---|
| Passos entre os exemplos e o resultado | 3 (clique, escolher «Estudar…» na pesquisa, abrir) | 1 |
| Botões de enchimento | 0 | 0 |

Palavras e saídas não mudaram, tirando a etiqueta «Experimente:» → «Abrir já:».

## Feito

- Os quatro exemplos (João 3:16, Salmos 23, Romanos 8:28, Daniel 8:14) passam a ligar direto ao estudo do versículo. Antes abriam a caixa de pesquisa com o texto escrito, e ainda era preciso escolher uma opção.
- A etiqueta passa a «Abrir já:», que diz o que o clique faz.

## Recomendações por fazer

**Mudanças rápidas**
1. Dizer na primeira linha o que a app tem, por exemplo «Bíblia com comentário, referências cruzadas, vídeos e livros em cada versículo», em vez de «Um espaço para estudar». Texto final fica para a skill `copy-editing`.
2. Na primeira visita, os cartões «Continuar onde ficou» e «Para rever hoje» mostram «Ainda não há nada começado» e «A lista está vazia». Ocupam o ecrã e não levam a lado nenhum. Sem histórico, mostrar um só cartão «Comece por aqui» com uma ação (por exemplo «Praticar João 3:16»). Isto vai ao encontro da skill `onboarding`.

**Mudanças maiores**
3. Mostrar o versículo do dia ou da lição desta semana por cima dos cartões vazios, para a página ter sempre algo para abrir.
4. O cartão «Lição desta semana» carrega uma imagem de um site externo (`sabbath-school.adventech.io`). Se estiver sem rede, fica um quadrado vazio. Guardar a imagem localmente.

**Para testar, se um dia houver utilizadores** (com a skill `ab-testing`): «Abrir já» com exemplos fixos contra o último versículo lido; um só cartão de arranque contra dois cartões vazios.

## Não se aplica

Prova social, preços, garantias, formulários e CTAs de venda: não há nada a vender nem a registar.
