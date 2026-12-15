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

## Revisão em telemóvel (15/12/2026)
- No painel de estudo, em 390 px, a 4.ª aba («Vídeos, áudios e redes») ficava escondida fora do ecrã. Os quatro grupos passam a ocupar uma só linha (ícone por cima de uma etiqueta curta), para que nada importante dependa de deslizar às cegas.
- Botões secundários do painel passaram a usar o estilo suave `ss-soft` (sem contorno), para que só a ação principal se destaque.
- Verificado só em Chrome headless; falta Firefox e testes com pessoas.
- Modo escuro: campos, listas e barras de progresso usavam o preto/cinzento neutro do Bootstrap e destoavam dos cartões azul-noite; agora seguem a paleta (`design-system.css`).
- Barra inferior do telemóvel (páginas fora da app React): o item ativo ficava sem ícone (`bi-feather-fill` e `bi-bookshelf-fill` não existem), passa a ter ícone e fundo suave; o botão «Assistente IA» já não fica por cima da barra.
- Marcar palavras em modo escuro: títulos, etiquetas e cabeçalhos de secção estavam em cinzento-escuro sobre azul-noite (quase invisíveis) porque a página fixa a sua própria cor de texto (`--page-fg`); agora segue a paleta da app, mantendo os temas de leitura sépia/noite.
- Botões e distintivos «light» do Bootstrap ficavam brancos no modo escuro; passam a superfícies azul-noite (regra global em `design-system.css`).
- Os quatro grupos do painel e os seus sub-separadores adaptam-se à largura do painel (container query), não à do ecrã: num portátil com o painel estreito a 4.ª aba também deixa de ficar cortada, e os sub-separadores quebram para uma segunda linha em vez de deslizarem.
- Memorizar: em painel estreito (por exemplo com o painel «Estudo» aberto) o texto de «Modo simplificado» passava por cima dos botões «Mostrar resposta» e «Reiniciar»; os botões foram para uma linha própria.
- Vistas Referências cruzadas e Comentário (páginas inteiras) em modo escuro: sem problemas de contraste nas capturas.
- «Prática primeiro» (por pedido do utilizador, que ia direto para a prática livre e ignorava o texto): nas coleções de Fontes, cada livro mostra primeiro o botão verde «Praticar de memória os textos…» e a leitura fica dobrada em «Ler N parágrafos». Um interruptor guarda a preferência (`ssPracticeFirst`, ligado por omissão) e quem quiser ler desliga-o.
- Memorizar no telemóvel: o painel «Estudo» abria sozinho e tapava metade da área de escrita; agora começa fechado (botão «Estudo» abre) e, depois de aberto, acompanha de versículo em versículo.

## Artigo da Coursera sobre tendências de web design (lido a 15/12/2026)
Fonte: «5 Major Trends in Web Design» (coursera.org/articles/trends-web-design), lido através de um resumo extraído da página; as estatísticas que cita (Clutch, GoodFirms) vêm de terceiros e não foram verificadas. O artigo não fala de modo escuro, de tipografia em geral nem de IA como tendência.
- **Aplicado:** micro-animações subtis (abrir uma linha, a leitura dobrada e a prática inline entram com 0,18 s, desligadas com `prefers-reduced-motion`); acessibilidade (já auditada: contrastes, foco, alvos de 44 px); design «para o polegar» (barra inferior no telemóvel, ação principal no topo do painel, botão do assistente acima da barra); velocidade (esqueletos de carregamento, listas paginadas de 10 em 10).
- **Não aplicado, de propósito:** «cluttercore»/«more is more», cores vivas e estilo nostálgico (vão contra uma app de leitura calma); personalização por geolocalização e publicidade dirigida (não faz sentido aqui e levanta questões de privacidade).
- **Por fazer:** ilustrações em vez de fotografias (as capas de livros são imagens; não avaliei o peso); testes com utilizadores, que o próprio artigo recomenda para o design «thumb-friendly».

## Artigo da Fuselab Creative: «UI/UX design trends for 2026: what to adopt, test, or skip» (lido a 15/12/2026)
Fonte: agência de design que vende serviços (muitas ligações para projetos próprios); a própria página admite que vários veredictos são juízo prático. Lido através de um resumo extraído da página. A página não trata tipografia, microinterações, desempenho nem áreas de toque no telemóvel.
- **Já estava de acordo:** acessibilidade como base (contraste, foco, alvos, teclado — WCAG 2.2 AA é o alvo; não fiz auditoria formal); modo escuro como alternância e não como imposição (segue o sistema só até a pessoa escolher, e as cores de estado/foco foram testadas nos dois temas); mesmos dados em todos os ecrãs com densidade diferente (telemóvel começa pelo essencial); não mover menus conforme o comportamento (o menu só abre o grupo atual e a escolha fica guardada); vista estruturada em vez de chat aberto como interface principal (o assistente é um atalho ao lado).
- **Útil como regra:** mostrar a origem de cada resultado automático (as sugestões de versículos e as traduções automáticas já indicam a origem/«EN»); manter «Prática primeiro» como preferência guardada e reversível, em vez de mudar a interface sozinha.
- **Saltado:** «Liquid Glass» e movimento de mola (a barra inferior tem um leve desfocado, mas nada sobre texto); AR, gémeos digitais e simulação (sem relação com a app).

## Listas de recursos (swoordless/UI-UX-Design-Learning-Guide, fareskalaboud/ui-ux-resources, batoreh/awesome-ux) — lidas a 15/12/2026
São listas de ligações (centenas, sobretudo livros, vídeos e blogues); li os índices das três e, através de resumos extraídos das páginas, só alguns artigos dessas listas. **Lidos com conteúdo:** Smashing Magazine «A Comprehensive Guide To Mobile App Design» (só a primeira metade em texto integral; o resto veio resumido), Adobe XD «10 Do's and Don'ts of Mobile App Design», CSS-Tricks «Typography for Developers» e a UX Project Checklist. **Não lidos (bloqueados ou sem conteúdo):** uxdesign.cc (403), Material 2 «Understanding typography» (só carrega com JavaScript), digital.gov (DNS). Livros e vídeos das listas não foram lidos.
- **Aplicado agora:** o leitor da biblioteca passa a ter largura máxima de 72 caracteres (CSS-Tricks: 60–70 por linha; antes ocupava o cartão inteiro).
- **Já estava de acordo:** uma só ação principal por ecrã (o botão verde «Praticar de memória»); não depender só da cor (etiquetas «EN», ícones nos estados); esqueletos de carregamento; estados vazios com orientação e botão «Tentar de novo»; navegação sempre visível e a indicar a localização (barra inferior com o item ativo); texto ≥ 16 px, entrelinha ≈ 1,5–1,7, contraste ≥ 4,5:1 medido, alvos de toque de 44 px em ecrãs de toque; informar o tamanho antes de descarregar (os dicionários mostram «≈ 3 MB»); opção de reduzir animações.
- **Divergência assumida:** a Adobe desaconselha ligações sublinhadas em apps; mantive-as nas referências bíblicas, porque são a forma de reconhecer uma passagem no meio do texto.
- **Por fazer:** testes com pessoas reais e dispositivos reais (todas as fontes o pedem); botões destrutivos fora da zona do polegar (não auditado); ler as fontes que ficaram bloqueadas.

## liquidglass, material-design-3-ui-skill e UI_Remix (lidos a 15/12/2026)
- **skydashnet/material-design-3-ui-skill** — li o `SKILL.md` (só o início) e as referências de acessibilidade, anti-padrões, movimento, navegação, tipografia, espaçamento e feedback; não li as de cor, formulários, componentes, M3 Expressive, forma/elevação nem adaptativo. É uma lista de regras para M3 e a app não é Material; usei-a como **lista de auditoria**.
  - Auditoria automática (script em Chrome headless, em 6 páginas): **0** botões/ligações sem nome acessível, **0** imagens sem `alt`, **0** saltos de nível de títulos; encontrei 1 página sem `h1` (Memorizar — acrescentado, escondido visualmente) e 1 caixa de texto sem etiqueta (respostas da Escola Sabatina — acrescentei `aria-label`).
  - Alvos de toque: muitos botões `btn-sm` têm 31 px de altura. A regra M3 pede 48 dp; acrescentei uma regra global para ecrãs de toque (`pointer: coarse`) com 44 px mínimo em botões, campos, separadores, resumos, amostras de cor e botão de fechar. Verifiquei o aspeto em captura (forçando a regra, porque o Chrome headless não emula toque); o rato mantém os tamanhos compactos.
  - Anti-padrões que confirmei como já evitados: um único botão preenchido por grupo de ações, tabs só para vistas do mesmo destino (os grupos de topo são navegação), larguras de leitura limitadas, ícones com nome, estados com texto/ícone e não só cor, movimento reduzido respeitado. Não evitado por completo: muitas linhas são cartões com contorno (`ss-row`); não os mudei.
- **ybouane/liquidglass** — biblioteca WebGL que rasteriza o DOM com `html-to-image` e aplica refração por shader. **Não usada:** custo de desempenho e de bateria no telemóvel, contraste variável sobre texto em movimento (a própria Apple diz para não o usar na camada de conteúdo, como já registado) e depende de recapturar o DOM; numa app de leitura isso é mau. Mantém-se só o leve desfocado na barra inferior.
- **ETH-PEACH-Lab/UI_Remix** — ferramenta de investigação (IUI 2026) que recupera exemplos de interfaces por captura de ecrã e os recombina com um LLM; exige chaves de API e um conjunto de capturas. **Não usada** (não é uma biblioteca de interface); a ideia que fica é consultar exemplos reais antes de desenhar, o que já fizemos com as capturas e as fontes lidas. Li só o README, não o artigo.

## Listas de sistemas de design e do skill ui-ux-pro-max (lidos a 15/12/2026)
- **alexpate/awesome-design-systems, streamich/awesome-styleguides, bradtraversy/design-resources-for-developers:** listas de ligações. Li a lista dos sistemas de design (só nomes e ligações); o repositório do Brad Traversy não o li (o endereço do README não respondeu). Das ligações, li, através de resumos: GOV.UK (espaçamento, details, tabs), Primer (considerações de cor), Carbon (carregamento e estados vazios) e Atlassian (espaçamento). **Não lidos:** Polaris (redireciona), Spectrum tabs (404), GOV.UK tipografia (404).
- **Componentes (shadcn/ui, daisyUI, uilayouts, Ant Design):** a parte React já usa o conjunto shadcn (Radix, class-variance-authority, cmdk, sonner, lucide, tailwind-merge). As páginas antigas usam Bootstrap 5. Não troquei de biblioteca: reescrever o que funciona não traz ganho para quem lê e pratica versículos. daisyUI e Ant Design sobrepor-se-iam ao que já temos; uilayouts (efeitos e carrosséis) vai contra «leitura calma».
- **Aplicado a partir da leitura:** bordas de campos com 3:1 de contraste (Primer/WCAG 1.4.11; antes 1,3:1 em claro e 1,45:1 em escuro, medido); `scroll-padding` para barras fixas não tapar o foco (WCAG 2.2 «Focus Not Obscured»); `100dvh` em vez de `100vh` no telemóvel; quebra de palavras longas; GOV.UK tabs: um título dentro de cada painel (já havia) e não desativar separadores.
- **Divergência assumida:** a GOV.UK desaconselha separadores que quebrem em mais de uma linha; no painel estreito prefiro quebrar a esconder a 4.ª aba.
- **Não feito:** escala de espaçamento de 8 px (Atlassian) e de 5 px (GOV.UK): o CSS usa rem ad hoc; refatorar tudo seria arriscado sem testes visuais automáticos.
- **nextlevelbuilder/ui-ux-pro-max-skill:** li o `SKILL.md`, as 32 regras de interface de app e as regras web de severidade alta da base de 141 diretrizes (CSV). **Não executei** os scripts do skill (código descarregado, desnecessário para a auditoria); usei os dados como lista de verificação. Muitas regras são para apps nativas.

## Leonxlnx/taste-skill (lido a 15/12/2026)
Li o `SKILL.md` inteiro e, das 22 referências, `copy.md`, `copy-tells.md`, `motion.md` (início e tokens), `system.md` (só as linhas de foco, saltar ligação, contraste e formulários, por pesquisa) e a lista de ficheiros. **Não li:** `photos`, `sections`, `sections-library`, `effects-*`, `scenes`, `moments`, `cards`, `diagrams`, `backgrounds`, `gate`, `perf`, `layout-v4`, `icons` e `copy-voice/registers/moves` (são para construir sites de empresa). É um skill para **construir sites de empresa** (páginas de aterragem, fotografias reais, efeitos de shader, secções de um ecrã cada) com um portão de verificação que corre em Chrome e um gancho `Stop` com 10 min de limite. **Não o instalei nem corri os seus scripts:** o gancho executa código em cada fim de turno, e a app de estudo não é um site de marketing (sem hero, fotografias de stock nem efeitos).
- **Aplicado (versão discreta):** a camada de hover/clique — uma linha de vídeo ainda fechada sobe 1 px ao passar o rato, botões suaves mudam de fundo e «afundam» 2 % ao clicar; só com rato (`hover: hover`) e desligada com movimento reduzido.
- **Já estava de acordo:** botões «verbo + objeto» («Praticar de memória os textos…», «Mostrar mais 10»), um nome em cada título, sem legendas por baixo das imagens, bordas iguais à esquerda e à direita, sem carrosséis nem separadores temporizados.
- **Rejeitado de propósito:** fotografias de stock, efeitos de shader e WebGL, cenas, fundos animados, entrada de «hero», momentos de prémios — contrariam a leitura calma e pesam no telemóvel.
- **Lido a fundo e aplicado:** regras de texto de botões (verbo + objeto, nunca «Saber mais», «Explorar», «Descobrir» sozinhos): verifiquei os textos da interface e só encontrei um rótulo vago, «Descobrir e aprofundar» no início React, que passou a «Referências, dicionários e comentários». «Explorar referências» tem objeto e fica. Tempos de movimento do skill (150 ms ao entrar, 90 ms ao clicar, curva `cubic-bezier(.2,.8,.2,1)`, sem ressalto): usados na camada de hover; nada se move por causa do scroll (já era assim). Regras de foco do skill (anel visível de imediato, nunca escondido por um cabeçalho fixo) coincidem com o `scroll-padding` já acrescentado.
- **Não aplicado:** a lista de palavras proibidas (inglesa) não se traduz diretamente; os textos da app são curtos e funcionais. Não corri o `copy-lint`.

## Aspetos, daisyUI, cores por área, fontes, ícones e gradientes (2026-12-15)
- **Aspetos** (seletor "Aspeto" na barra lateral; `localStorage biblePracticeLook`; `html[data-look]`): Clássico, Pergaminho (papel quente, letra com serifa), Moderno (violeta/cinzento frio), Legível (Atkinson Hyperlegible Next, auto-hospedada, para baixa visão), Alto contraste. Independente de claro/escuro. Definidos em `frontend/src/index.css` e `src/css/design-system.css` (páginas antigas seguem pelo evento `storage`). Contrastes escolhidos à mão para AA; **não** medidos todos com ferramenta. Verificado só: `data-look` aplicado e fonte/fundo calculados em Chrome headless; olhei Pergaminho (escuro) e Moderno. Alto contraste e Legível não os vi em captura.
- **daisyUI 5** com temas `biblia`/`biblia-noite`; por agora só `stats` na Maratona TSK.
- **Cores por área** (`[data-area]`): Estudar azul, Memorizar ouro, Biblioteca verde, Palavras roxo; texto >= 4,5:1.
- **Gradientes**: `.area-wash` (cabeçalho das páginas React, tom da área, só um traço) e a barra de acento. As listas de gradientes (CSS Gradient, uiGradients…) foram só inspiração: não copiei nenhum gradiente.
- **Ícones**: a app React já usa Lucide (derivado do Feather); as páginas antigas usam Bootstrap Icons por CDN. Auto-hospedar fica por fazer.
- **Fontes**: Inter + Literata + Atkinson, todas auto-hospedadas (abordagem do Google Webfonts Helper). Sans Forgetica não usada (licença/benefício duvidosos).
- **Axe**: React 0 falhas (claro). Páginas antigas: corrigidos cinzento secundário (#5d6680), ARIA da barra de progresso/separador, cor do `.ss-para-bible`, dicas de palavras. Por corrigir: landmark `main`, região deslizante sem foco, alvos <24 px dos tokens de palavras; modo escuro ainda não auditado.
