# Primeira visita (onboarding)

Skill `onboarding` (marketingskills), adaptada: a app não tem conta nem registo e guarda tudo no browser (`localStorage`), por isso "onboarding" aqui é só o que a pessoa vê na primeira vez, sem nada lido nem guardado. Não há dados de uso: o momento "aha" abaixo é uma hipótese minha.

## Momento "aha" (hipótese)

Ver um versículo com tudo à volta (texto, referências, comentário, vídeos) e guardá-lo para rever. Dois passos: abrir e «Memorizar». Depois disso a página inicial tem sempre algo para mostrar («Continuar onde ficou», «Para rever hoje»).

## Antes

Primeira visita: dois cartões vazios lado a lado, «Ainda não há nada começado…» e «A lista de memorização está vazia…», com ligações a áreas diferentes (Bíblia, Praticar, Temas). Sem uma ação principal.

## Agora

- **Sem nada lido nem guardado:** um só cartão, «Comece por um versículo», com uma ação principal («Estudar João 3:16») e uma alternativa em texto («Praticar em vez de ler»). Explica o que se vai ver e o que acontece ao guardar.
- **Já leu, ainda não guardou nada:** «Continuar onde ficou» aparece normalmente; «Para rever hoje» diz o próximo passo: «Abra um versículo e toque em «Memorizar»: volta aqui no dia de o rever.»
- **Já guardou:** igual a antes.

Código: [frontend/src/components/home-today.tsx](../frontend/src/components/home-today.tsx).

## Princípios da skill aplicados

- Sem visita guiada nem passos obrigatórios: um estado vazio que leva a uma ação.
- Um objetivo por sessão: abrir um versículo.
- Sem lista de tarefas com progresso: a app não tem um conjunto de passos configuráveis, e a lista de memorização já faz esse papel.

## Por fazer ou decidir

- O cartão novo repete «João 3:16», que também é uma das sugestões do topo. Se incomodar, trocar o exemplo do cartão por outro (por exemplo Salmos 23).
- O botão do cartão aparece com contorno e não cheio; é o estilo padrão do botão na app.
- Medir, se um dia houver forma: quantas primeiras visitas chegam a «Memorizar».
