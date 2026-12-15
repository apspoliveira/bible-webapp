# Princípios de design da app

Regras usadas para desenhar e rever a interface (painel de estudo e app React). Cada regra tem a fonte
de onde veio; em baixo está o que foi lido a sério e o que não foi.

## Antes de desenhar
1. **Planear, rever, construir, criticar** (skill *frontend-design*, Anthropic). Escrever o plano (cor, tipo,
   estrutura), comparar com o «modelo por omissão» e só depois codificar. Tirar uma captura e criticar.
2. **Gastar a ousadia num só sítio.** Aqui é a frase citada (serifa, barra dourada) e a ação principal (o tempo ▶).
   O resto é calmo.
3. **Evitar os vícios de modelo:** etiquetas em maiúsculas por cima de cada título, «A · B · C» em tudo, setas «→»
   nos botões, pilhas de cartões iguais com a mesma sombra.

## Estrutura e conteúdo
4. **A informação que a pessoa veio buscar vem primeiro** (Heurística 8 da NN/g: cada elemento a mais compete com
   os úteis). Nada acima do primeiro resultado que não seja preciso para o decidir.
5. **Divulgação progressiva** (Algolia, NN/g): o resumo mostra o essencial, o resto abre a pedido, com contagem
   («5 outros versículos citados perto») para não esconder que existe.
6. **Reconhecer em vez de lembrar** (NN/g 6): ícone da origem, tipo e canal visíveis; ajuda no sítio, não em manual.
7. **Lista, não cartões soltos, para resultados de pesquisa** (NN/g, NICE): linhas de altura previsível mantêm a
   ordem legível. Um só contentor com linhas finas, em vez de uma borda por item (Refactoring UI: «usar menos bordas»).
8. **Estados vazios e de erro dizem o que fazer a seguir** (NN/g 9; skill): linguagem simples, uma ação.
9. **Estado visível** (NN/g 1; limiar de Doherty, 400 ms): mostrar logo estrutura a carregar; dizer quantos
   resultados há e quantos o filtro deixou.

## Aspeto
10. **Hierarquia antes de tamanho** (Refactoring UI): enfatizar desenfatizando o resto. Etiquetas e metadados em
    cinza suave; o título e a frase em tinta. Ícones mais suaves que o texto, para equilibrar o peso.
11. **Muito espaço branco, depois tirar** (Refactoring UI, Schoger). Escala de espaçamento fixa (4, 8, 12, 16, 24).
12. **Sombras em duas partes e por elevação** (Schoger): uma sombra pequena e escura (luz ambiente) e uma maior e
    suave (luz direta); mais elevação, mais difusa. Mais claro parece mais próximo.
13. **Texto:** 45–90 caracteres por linha, entrelinha 120–145 % (Butterick); números tabulares em contagens e
    tempos; sem sublinhados exceto ligações; reticências e aspas corretas.
14. **Botões secundários com fundo suave**, não só contorno (Schoger).

## Interação e acessibilidade
15. **Alvos de toque ≥ 44 px** quando o ponteiro é grosso (Lei de Fitts; Apple/Material); espaço entre alvos.
16. **Separadores como no padrão WAI-ARIA** (Inclusive Components): `tablist`/`tab`/`tabpanel`, ligados por
    `aria-controls`/`aria-labelledby`; setas esquerda/direita mudam de separador, Tab entra no painel; só o
    separador ativo está na ordem de foco.
17. **Foco visível sempre** (`:focus-visible`), e nunca `outline: none` sem substituto (Vercel).
18. **Listas são listas** (Inclusive Components): os leitores de ecrã contam os itens. A ligação principal de uma
    linha tem nome próprio.
19. **Movimento respeita `prefers-reduced-motion`**; só animar `transform` e `opacity`; nada de `transition: all`.
20. **Campos:** `name`, `autocomplete`, `type`/`inputmode` certos, rótulo, `…` no fim do texto de exemplo.
21. **Estado no endereço** quando fizer sentido (filtros, separadores) e ligações reais para navegar.
22. **Texto longo e vazio não partem o desenho:** `min-width: 0`, `line-clamp`, `overflow-wrap`.

## O que foi lido (e o que não)
- **Lido por inteiro:** a skill *frontend-design* da Anthropic; as *Web Interface Guidelines* da Vercel; as 10
  heurísticas da NN/g; o resumo de regras de *Practical Typography*; a primeira metade do artigo *Cards* de
  *Inclusive Components*; a transcrição da palestra de Steve Schoger (*Refactoring UI*, CSS Day 2019) lida por
  blocos até quase ao fim.
- **Lido em parte:** o artigo *Tabbed Interfaces* (só as passagens sobre teclado e foco); a palestra de Jon Yablonski
  sobre as *Laws of UX* (só os excertos sobre a lei de Hick e a carga cognitiva) e a de Steve Krug (89 min, só
  excertos sobre testes); o índice do livro *Refactoring UI* e a lista de leis em lawsofux.com.
- **Não lido:** os livros (*Refactoring UI*, *Don't Make Me Think*, *Inclusive Components*, *Laws of UX*), a Apple HIG
  e o Material 3 (as páginas não abriram sem navegador). As regras de alvo de toque vêm do conhecimento geral.
- **Falta** o teste com pessoas reais (Krug: testar com três pessoas, todos os meses), que um agente não substitui.
