# Planeamento de melhoria visual, conceptual e de fluxo (versão 2)

Objetivo: uma app **humilde, graciosa e simples**, com toda a funcionalidade atual, onde cada página mostra o seu
conteúdo da melhor maneira. O plano percorre **cada página e cada componente, um a um**.

Esta versão usa as regras das skills instaladas (`.claude/skills`): `nielsen-usability-heuristics`,
`wcag-accessibility`, `visual-emphasis-and-hierarchy`, `gestalt-ui-organisation`, `modular-scale-typography`,
`sizing-units`, `algorithmic-color-palette`, `status-colors-and-errors`, `color-mode-and-theme`,
`surface-separation`, `elevation-and-depth`, `brand-visual-language`, `component-family-consistency`,
`repeated-component-alignment`, `button-states`, `form-design`, `tab-navigation`, `modal-and-overlay-patterns`,
`sticky-and-fixed-elements`, `scroll-areas`, `responsive-paradigms`, `mobile-design`, `ui-density`,
`layout-paradigms-and-consistency`, `coordinated-data-views`, `data-display-and-selection`, `ui-context-and-scope`,
`information-architecture`, `ia-lyndonkl`, `ia-rampstackco`, `site-architecture`, `user-flows-and-guided-paths`,
`domain-expert-configuration`, `operational-expert-tool-ui`, `global-toolbar-controls`, `real-world-metaphors`,
`loading-states-and-perceived-performance`, `notifications-and-recovery`, `micro-interactions`,
`motion-and-storytelling`, `semantic-html-and-seo`, `performance-and-web-vitals`, `marketing-vs-product-system`,
`authentic-product-representation`, `copy-editing`, `onboarding`, `dembrandt`, `claude-frontend-design`,
`ui-ux-pro-max`, `react-ui-patterns`, `tailwind-patterns`, `bible-*` (as do projeto).

Convenções: **[R]** shell React (`frontend/src`) · **[L]** página legacy (HTML + `src/js`, numa iframe) ·
**[P]** painel de estudo (Bíblia, Biblioteca, Lição). «Aspeto» = Clássico, Pergaminho, Moderno, Ministério, Legível,
Alto contraste (claro/escuro). «Estilo Bíblia» = interruptor já criado.

---

## A. Princípios que mandam (resumo das skills)

| Tema | Regra que adotamos | Skill |
|---|---|---|
| Hierarquia | Um só foco por ecrã; cor da marca só nas ações principais; negrito em 2–5 palavras; metadados em cinza | visual-emphasis |
| Agrupar | Proximidade, região comum, semelhança; nada de «ilhas» soltas | gestalt |
| Letra | Escala modular (1,2). Corpo ≥ 16 px; 14 px só para metadados; 12 px só em etiqueta/selo; **nunca** abaixo disso em texto lido | modular-scale |
| Unidades | `rem` para letra e espaço (respeita o tamanho do navegador); `px` para filetes; nunca repor a raiz | sizing-units |
| Superfície | **Uma** estratégia por superfície (borda, sombra *ou* fundo); **nunca** tingir com transparência; opacidade é estado | surface-separation |
| Elevação | Sombra + borda 1 px; uma barra de realce grossa não partilha esquina com raio; no escuro profundidade por luminosidade | elevation, color-mode |
| Cor de estado | Poucas cores, cada uma com um só sentido; laranja = aviso; erros dizem o quê, porquê e o que fazer | status-colors |
| Cor derivada | Estados (hover/ativo/foco) derivados algoritmicamente da cor base; cinzas com matiz da marca | algorithmic-color |
| Família | Reutilizar antes de criar; **uma variante só muda a cor**; estados editados na classe, nunca numa instância | component-family |
| Alinhamento | Cartões com «ranhuras» fixas; uma ranhura absorve a variação; a ação ancorada na mesma posição | repeated-component |
| Abas | Abas trocam vistas sob o mesmo contexto; faixa fixa 40–48 px; painel rola, faixa não; transbordo por scroll/«Mais» | tab-navigation |
| Camadas | Dica < popover < menu < gaveta < diálogo; o diálogo só para o que bloqueia | modal-overlay |
| Fixos | Poucas camadas fixas; z-index por escala; lista de verificação antes de acrescentar mais uma | sticky-fixed |
| Scroll | Evitar áreas com scroll próprio; um eixo; nunca automático | scroll-areas |
| Responsivo | Telemóvel, tablet e computador são paradigmas, não escalas; alvos 44 px; barra inferior | responsive, mobile |
| Densidade | Leitor comum = arejado; ferramenta de estudo = mais denso mas com resultado a 1 olhar | ui-density |
| Esqueletos | Esqueleto com a forma do conteúdo, discreto, a desvanecer 150–200 ms | loading-states |
| Erros | Toast para o que passou; erro em linha; banner para o que persiste; sempre «Tentar de novo»/«Desfazer» | notifications |
| Contexto | Dizer onde estou, em que contexto e o que a ação afeta | ui-context-scope |
| Verdade | Conteúdo real em todos os estados; contagens reais; nada de «brevemente» falso | authentic-product |
| Sistema único | Uma só camada de tokens; o «marketing» (herói) só muda escala/peso/espaço | marketing-vs-product |
| Acessibilidade | WCAG 2.2 AA: contraste, foco visível, teclado, alvos, salto para conteúdo, `aria-live` | wcag |
| Heurísticas | Cada página pontuada nas 10 heurísticas de Nielsen antes e depois | nielsen |

---

## B. Auditoria do que já fiz (desvios encontrados face às skills) — corrigir primeiro

Estes pontos saíram de comparar as skills com o CSS que escrevi nesta sessão. São as primeiras tarefas.

| # | Desvio | Onde | Correção |
|---|---|---|---|
| B1 | **Tingir com transparência** (`rgba(var(--app-primary-rgb), .07/.1/.14)`) para hover, selecionado, abas, etiquetas, linhas pautadas | `bible-study.css`, `sabbath-school.css` | Criar tokens sólidos (`--primary-soft`, `--primary-soft-hover`, `--line`) por aspeto, claro e escuro; usar só esses |
| B2 | **Letra abaixo do mínimo** (0,66 / 0,68 / 0,70 / 0,72 / 0,78 rem) em etiquetas MS/KJV, números de versículo, `kbd`, dicas | `bible-study.css` | 14 px (0,875 rem) para metadados; 12 px só em etiqueta/selo curto, peso ≥ 500; números de versículo 14 px |
| B3 | **Barra de realce grossa partilha esquina com raio** (barra à esquerda do versículo, do cartão de citação, da caixa de prática) | `.bs-verse::before`, `.ss-compare-verse::after`, `.ss-ipractice::before` | Ou realce em linha fina interior sem raio, ou borda uniforme; nunca barra grossa + raio |
| B4 | **Variante que mexe na caixa** (`.btn-outline-success.btn-sm` muda raio e preenchimento) | `sabbath-school.css` | Criar a variante «Praticar» na classe do botão: só cor; a forma vem da família |
| B5 | **Mais de uma estratégia por superfície** (borda + sombra + degradê + filete dourado interior no mesmo cartão) | `.bible-leaf`, cartão de citação, caixa de prática | Uma só: borda 1 px + sombra de repouso; o filete dourado passa a opcional («Estilo Bíblia») |
| B6 | **Camadas fixas a mais** em telemóvel (barra superior + barra do capítulo + abas + sub-abas + barra inferior) | Bíblia + painel | Máx. 3: no painel, abas + sub-abas fundidas numa faixa; barra do capítulo deixa de ser fixa em telemóvel |
| B7 | **Scroll interior** (editor da prática `max-height 22rem`, grelha de capítulos, faixa de secções) | `ss-ipractice-editor`, `bs-grid`, `bs-outline` | Editor cresce com o conteúdo; grelha em *popover* só com a altura precisa; faixa de secções passa a menu «Secções» |
| B8 | **Sombra no escuro** a criar profundidade | vários `[data-bs-theme=dark]` | Profundidade por luminosidade (superfícies +1, +2); sombras só para separar |
| B9 | **Efeitos que não servem a tarefa** (numeral marca-d'água, capitular, animações de entrada nos versículos) | `bible-study.css` | Medir: manter só os que não atrasam a leitura (capitular e marca-d'água atrás do «Estilo Bíblia»; entradas só na 1.ª abertura) |
| B10 | **Ilustração de fundo e grão** sem função em ecrãs pequenos | `index.css` | Desligar em telemóvel e com «movimento/efeitos reduzidos» |
| B11 | **Aspetos com tokens divergentes** entre React e legacy | `index.css` ≠ `design-system.css` | Gerar os dois a partir de uma só tabela (script) + teste |
| B12 | **Tamanho de alvo**: botões `btn-sm` e abas a < 44 px em telemóvel | painel, barra do capítulo | Alvos 44 px em ponteiro grosso (`@media (pointer: coarse)`) |
| B13 | **Aspeto «Ministério» sem verificação de contraste** medida | `index.css` | Medir com `dembrandt/check_contrast` e script; guardar o relatório |

Cada correção: antes/depois em captura (claro, escuro, 390 px) e testes.

### Estado das correções B (feito)
| # | Estado | O que foi feito / o que ficou |
|---|---|---|
| B1 | feito | Tokens sólidos `--app-primary-soft`, `--app-primary-soft-2`, `--app-line` (derivados do primário e da superfície de cada aspeto, claro e escuro) em `design-system.css`; substituídas todas as transparências de tinta em `bible-study.css` e nas regras novas de `sabbath-school.css`. Ficam sombras pretas translúcidas (sombra não é tinta) |
| B2 | feito | Metadados e números de versículo a 14 px; 12 px só em etiqueta/selo (peso ≥ 500): MS/KJV, «Fim de…», selo «Prática concluída» |
| B3 | feito | Retiradas as barras grossas do versículo, do cartão de citação e da folha de prática |
| B4 | feito | O botão verde de prática só muda cor; forma, enchimento e peso vêm da família |
| B5 | parcial | Cartões de citação e prática: borda 1 px + uma sombra curta; sem degradês no cabeçalho do painel. Falta rever outros cartões antigos |
| B6 | feito (telemóvel) | Em ≤ 575 px a barra do capítulo e as sub-abas deixam de ser fixas; no computador mantêm-se abas + sub-abas fixas |
| B7 | parcial | Folha de prática cresce com o texto; ligações de secção passam a quebrar linha. Fica a grelha de capítulos com altura máxima (justificada: Salmos tem 150) e o scroll do painel |
| B8 | feito | Sem sombras difusas no escuro nas regras novas |
| B9 | feito | Numeral e capitular só com «Estilo Bíblia» (agora também nas páginas legacy, via `app-shell.js`); retirada a animação de entrada dos versículos |
| B10 | feito | Grão e ilustração do herói desligados em ≤ 640 px |
| B11 | feito | `scripts/design_tokens.py` + `tests/test_design_tokens.py`: compara os 6 aspetos × claro/escuro nos dois ficheiros. Encontrou e corrigiu 3 divergências (superfície escura do Clássico/Legível, ouro escuro do Pergaminho) |
| B12 | feito | `@media (pointer: coarse)`: alvos de 44 px nos botões do painel, abas, grelha de capítulos, ligações e prática |
| B13 | feito | Medição de contraste de todos os aspetos (claro/escuro): **0 falhas** em 10 pares por aspeto (texto, secundário, ligação, ouro, botão primário, contorno). Inclui «Ministério». Mede só cores hexadecimais |

---

## C. Fundações

### C1. Tokens — **uma tabela, dois consumidores**
- Fonte única `design/tokens.json` (cor por aspeto claro/escuro, escala de letra, espaço, cantos, sombras, movimento).
  Script gera `frontend/src/tokens.css` e `src/css/tokens-legacy.css`. Teste falha se divergirem (B11).
- **Cor** (algorithmic-color): para cada aspeto, a partir da cor base derivar: hover (−8% L), ativo (−12% L), suave
  (L 94%), linha (L 88%), foco (anel 2 px, 3:1); cinzas com o matiz da marca; sucesso/aviso/erro/info com peso visual igual.
- **Letra:** 14 · 16 · 18 · 22 · 26 · 32 · 40 · 52 (razão 1,2, base 16). Leitura 18–20 px, entrelinha 1,6–1,75, máx. 70 car.
- **Espaço** múltiplos de 4. **Cantos:** 8 (controlos), 12 (cartões), 16 (painéis/folhas), 999 (pílulas) — grandes
  superfícies com raio maior que os botões (brand-visual-language).
- **Elevação:** 0 (plano), 1 (cartão: borda + sombra curta), 2 (menu/popover), 3 (diálogo). No escuro: +1/+2 de luminosidade.
- **Movimento:** 120 ms (estado), 200 ms (entrada), 320 ms (página); `ease-out`; tudo desligável; sem movimento em leitura.
- **Registos:** *Produto* (denso, peso médio) e *Herói* (Início e entradas: escala maior, peso maior, mais ar) — mesma camada de tokens.

### C2. Tipografia
- Títulos: Fraunces (Clássico/Pergaminho), sem serifa negrito (Ministério/Moderno). Interface: Inter. Leitura: Literata/Fraunces.
  Legível: Atkinson. `text-wrap: balance` em títulos, `pretty` em parágrafos, números tabulares em versículos e contagens.
- **Peso do ficheiro:** Fraunces `opsz` é grande → subconjunto latino, `font-display: swap`, pré-carregar só o corpo.
- **Texto de leitura (utilizador):** tamanho, entrelinha, família, largura (domain-expert-configuration: linguagem do
  leitor, valores por defeito sensatos, divulgação progressiva, guardado vs. de sessão).

### C3. Cor e modo
- Claro, escuro, sistema; fundo escuro **não é preto puro** (exceto Alto contraste); texto invertido com +1 passo de peso;
  matiz da marca nas superfícies escuras; saturação −10–15% no escuro.
- Quatro cores de área só em: ícone, fita ativa, etiqueta, filete. Nunca em texto corrido.
- Contraste AA verificado por script em todas as combinações (texto/fundo, texto/superfície, ícone/fundo, foco/fundo).

### C4. Biblioteca de componentes [R] (um a um; estados: repouso · hover · foco · ativo · desativado · a carregar · erro)
1. `Button` (primário, secundário, fantasma, perigo, **Praticar**, ícone) — variantes só mudam cor (B4).
2. `Segmented`, `Tabs` (sublinhado e pílula), `Chip` (filtro), `Pager`.
3. `Field`, `Input`, `Select`, `Textarea`, `Checkbox`, `Switch`, intervalo — rótulo sempre visível, ajuda, validação ao sair do campo.
4. `Dialog` (só bloqueios), `Drawer/Sheet` (painel de estudo), `Popover` (grelha de capítulos), `Tooltip`, `Toaster`.
5. `Kbd`, `Progress`, `Badge`, `Skeleton`, `EmptyState` (com próximo passo), `ErrorState` (com «Tentar de novo»).
6. `Panel`, `ItemCard` (ranhuras fixas), `HubTile`, `PageHeader`, `Breadcrumbs`, `RankedList`, `Quote`, `Stat`, `Verse` (linha de versículo).
7. Auditar `components/nyx/*` (~50 efeitos): manter só `scroll-area`, `separator`, `sheet`, `popover`, `accordion`, `badge`;
   o resto fica só na galeria interna `/componentes-nyx`, fora do pacote principal.

### C5. Componentes legacy partilhados [L]
- `src/css/ui-legacy.css` (a partir dos tokens): botões, pílulas, abas, cartões, campos, avisos, esqueletos, estado vazio.
  Remover duplicados de `sabbath-school.css`, `mark-bible.css`, `crossrefs.css`, `commentary-ranking.css`,
  `highlight-ranking.css`, `daily-crossrefs.css`, `egw-crossrefs.css`, `study-assistant.css`, `style.css`.

### C6. Modelos de página (layout-paradigms)
Cinco esqueletos, reutilizados em tudo: **Entrada** (hub), **Lista/índice** (título, filtros, vista, ação, coleção),
**Leitor** (coluna 70 car. + índice), **Ferramenta** (controlos à esquerda/topo, resultado, painel), **Percurso** (passos).
Cada página declara o seu modelo.

---

## D. Casca da aplicação [R]

| # | Elemento | Mudança | Skills | Aceitação |
|---|---|---|---|---|
| D1 | Barra lateral | Marca menor; grupos recolhíveis; item ativo com fita; contagens reais | gestalt, ui-context | 5 grupos sem scroll a 800 px |
| D2 | Barra superior (telemóvel) | Menu · título · pesquisa; sombra ao rolar | sticky-fixed | alvos 44 px |
| D3 | Navegação inferior | 5 destinos, rótulo, ponto ativo | responsive, mobile | nunca tapa conteúdo |
| D4 | Paleta Ctrl+K | Grupos (Passagens, Ferramentas, Temas, Livros), atalhos, recentes | nielsen 6/7 | < 100 ms |
| D5 [x] | Rodapé do menu | Juntar «Texto de leitura», «Estilo Bíblia», «Modo», «Aspeto» num painel **Aparência** (13–14 px); fica só Assistente + Aparência | global-toolbar | 2 linhas |
| D6 | Texto de leitura | Painel com pré-visualização; aplica-se também ao legacy; diz o que afeta | domain-expert, ui-context | — |
| D7 | Assistente IA | Gaveta direita; citações clicáveis; estados de carregamento/erro | modal-overlay | teclado + leitor de ecrã |
| D8 | Migalhas | Estilo único; truncagem; ícone de início | ui-context | em todas as páginas |
| D9 | `LegacyPage` (iframe) | Esqueleto; altura automática; tema/aspeto/`prefers-reduced-motion` sincronizados | loading | sem «salto» |
| D10 | 404 / erro de rota | Pesquisa + 4 áreas + «Voltar» | notifications | — |
| D11 | Avisos (sonner) | Estilo único, duração, «Desfazer» | notifications | — |
| D12 | Título e foco por rota | `<title>` por página; foco no `<h1>` ao mudar; salto «Ir para o conteúdo» | wcag, semantic-html | tabulação correta |

---

## E. Páginas, uma a uma

Para **cada** página, antes de mexer: (1) inventário do conteúdo real, (2) modelo de página (C6), (3) pontuação Nielsen
0–4 nas 10 heurísticas, (4) estados vazio/carregamento/erro/longo, (5) 360/768/1024/1440, (6) claro/escuro × aspetos.
Depois de mexer: as mesmas medições e uma captura antes/depois guardada em `docs/antes-depois/`.

### E1. Início (`/`) [R] — modelo Entrada, registo Herói
`pages/home.tsx`, `components/home-today.tsx`
- **Fazer:** (a) «Continuar onde ficou» só se houver estado real (último versículo/lição/livro) — senão «Comece por um
  versículo»; (b) «Hoje» com a lição de hoje e a revisão devida (dados reais); (c) quatro áreas como `HubTile`
  com 3 atalhos reais cada; (d) utilizador novo: 3 passos curtos (onboarding).
- **Sem:** estatísticas inventadas, «brevemente».  **Aceitação:** ação útil visível a 720 px sem rolar.

### E2. Entradas das áreas (`/estudar`, `/temas`, `/praticar`, `/biblioteca`) [R] — `pages/hub.tsx`
- «Comece aqui» + secções nomeadas (Biblioteca: Ler · Ver e ouvir · Cantar); `ItemCard` com ranhuras fixas (ícone,
  título, 1 linha, contagem real, ação ancorada); ordenar por uso. 1 clique até qualquer ferramenta.

### E3. Estudar versículo a versículo (`/estudar/biblia`) [L] — modelo Leitor
`biblia.html`, `bible-study.js/css`
- Feito: grelha de capítulos, perícopes, copiar, atalhos, marca de memória, cartão de fim de capítulo.
- **Fazer:** (1) corrigir B1–B3, B6–B9; (2) cabeçalho do livro (autor, data, contexto, capítulos) com dados próprios;
  (3) barra do capítulo: título + setas + grelha; resto em «Mais»; (4) intervalo com pré-visualização e selo «Estudar 16–21»;
  (5) modo leitura e modo foco; (6) versões lado a lado em ecrã largo; (7) pontos de «capítulos lidos» na grelha;
  (8) telemóvel: painel a ecrã inteiro com gesto de fechar, faixa de abas única.
- **Aceitação:** ler um capítulo sem ver controlos que não se usam.

### E4. Painel de estudo [P] — modelo Ferramenta (gaveta)
`sabbath-school-study.js`, `sabbath-school.css`  
Abas: **Bíblia · Explicar · Referências · Fontes · Vídeos**.
- Cabeçalho: passagem + setas + fechar; **ações em 2 níveis** (Explorador e Prática livre em destaque; o resto num menu «Mais»).
- **Bíblia:** perícope; versões em separadores (não caixas); contexto; `Quote`; «Palavras do original».
- **Explicar:** Comentário / Dicionários / Temas, um por vez, «ver mais», fonte e autor em cada bloco.
- **Referências:** agrupadas por livro, pré-visualização, contagem, «Prática livre».
- **Fontes:** 8 coleções como sub-abas com contagem; resultado = cartão com ranhuras fixas (título, série, parágrafo, «Ler»,
  «Praticar de memória»); ordenar por relevância/data; esqueleto.
- **Vídeos:** «Vídeos e áudios» e «Redes sociais» separados; miniatura, duração, plataforma, momento.
- **Aceitação:** cada aba com esqueleto, estado vazio explicado, nunca sai do painel; abas + sub-abas numa só faixa fixa.

### E5. Lição desta semana (`/estudar/licao`) [L] — modelo Leitor
`escola-sabatina.html`, `sabbath-school*.js`
- Cabeçalho do trimestre; 7 dias com progresso; texto 70 car.; textos bíblicos em pílulas que abrem o painel;
  perguntas com resposta guardada (autosave, «Desfazer»); prática com os textos do dia; semana anterior/seguinte e salto por data.

### E6. Comentário bíblico (`/estudar/comentario`) [R] — Ferramenta
`pages/commentary.tsx` — seletor compacto; versículo como `Quote`; Adventista/Andrews em separadores; ligações em pílulas.

### E7. Versículos mais comentados (`/estudar/comentario/mais-comentados`) e E8. Palavras mais marcadas (`/estudar/marcar/ranking`) — Lista
`rankings.tsx` — um só `RankedList` (barra proporcional, filtros Testamento/livro, ordenação; sem valor ordena no fim);
telemóvel em cartões; gráfico segundo `dataviz` (cor por série, eixos, valores diretos, sem legenda desnecessária).

### E9. Explorar referências (`/estudar/referencias`) [R] — Ferramenta, vistas coordenadas
`pages/crossrefs.tsx`, `crossrefs.js` — rede ↔ lista com seleção sincronizada; versículo central como `Quote`; filtros;
legenda; ligar à prática; sem scroll interior duplo.

### E10. Marcar palavras (`/estudar/marcar`) [R] — Ferramenta
`pages/mark-words.tsx`, `mark-bible.js` — barra de cores fixa com atalhos numerados; texto largo; marcações com dica; exportar;
cores AA no escuro.

### E11. Procurar um tema (`/temas/procurar`) [R] — Lista
`pages/themes.tsx`, `components/theme-results.tsx` — pesquisa grande; fontes como `Chip` com contagem; resultados por
fonte; versículos em pílulas; «Prática livre» com os versículos do tema; vazio com sugestões.

### E12. Cadeia Thompson (`/temas/cadeia-thompson`) [R] — Percurso
`pages/thompson-chain.tsx` (710 linhas) — passos anterior/seguinte, migalhas do caminho, tópico em destaque, versículos,
mapa do percurso, guardar. Partir em `Chain`, `Step`, `Verses`.

### E13. Prática de memorização (`/praticar/memorizar`) [R] — Ferramenta
`pages/practice.tsx`, `components/practice/*`, `fileapp.js`, `inline-practice.js`, `app.js`
- Modo (Segmented): Lista · Ficheiro .md · À escolha · Prática livre.
- **Lista** (`memo-list.tsx`): cartões com referência, texto escondido/visível, estado (novo/a aprender/sabido), próxima revisão, progresso.
- **Prática livre** (página e caixa inline): **o mesmo componente visual** nas duas; linhas pautadas só quando útil; progresso por
  versículo; conclusão (aviso + selo); som opcional.
- **Um versículo** (`app.js`): cartão grande, dicas por palavra, «Versículo completo!».

### E14. Maratona TSK (`/praticar/maratona-tsk`) [R] — Percurso
`pages/tsk-marathon.tsx` — passagem atual, «n de N», controlos grandes, retoma, pontuação simples.

### E15. Gerar listas de versículos (`/praticar/listas-de-versiculos`) [R] — Ferramenta
`verse-lists.tsx` — entrada | resultado em duas colunas; exemplos; copiar/descarregar/enviar para prática.

### E16. Biblioteca — catálogo (`/biblioteca`) [R] — Lista
`pages/library.tsx` — cartões com ranhuras fixas (capa/inicial, título, autor, tipo, páginas); filtros (coleção, autor, tema,
língua); vista lista/grelha (**tabela** quando há muitos); «Continuar a ler».
Coleções: Livros de estudo · Arquivo da Escola Sabatina · Espírito de Profecia · Revistas · Dissertações · Vídeos e áudios ·
Redes sociais · Cânticos — cabeçalho e cor próprios.

### E17. Biblioteca — leitor (`/biblioteca/ler`) [L] — Leitor
`study-library.html`, `study-library.js` (2300 linhas) — índice recolhível, progresso, marcador, letra, ligações que abrem o painel,
«Praticar de memória os textos deste livro»; vídeo/áudio: transcrição com tempo clicável; redes sociais: cartão por publicação.

### E18. Passagem (`/estudar/passagem`) [R/L] — Leitor + painel em largura total (texto | estudo).

### E19. Assistente e Notebook Gemini (`study-assistant.js`, `gemini-notebook.js`) [L] — alinhar a D7; estado de ligação, erros, histórico.

### E20. Ficheiros antigos (`index.html`, `tcr-chain.html`, `daily-crossrefs.html`…) [L]
Confirmar redirecionamentos; remover CSS/JS sem uso depois da migração.

### E21. `/componentes-nyx` [R] — passa a «Galeria interna» (C4.7), fora do pacote principal.

---

## F. Fluxos (conceito)
1. **Ler → Estudar → Memorizar → Rever** em 3 toques; o Início mostra «Rever hoje» (dados reais).
2. **Pesquisar → Abrir**: Ctrl+K com tipo e ícone; «Recentes».
3. **Continuar**: guardar o último estado de cada ferramenta (domain-expert: guardado vs. de sessão).
4. **Nomes**: verbos para ações, nomes para sítios (já em `docs/auditoria-ia.md`); teste de rótulos com 5 pessoas.
5. **Vazios e erros** com próximo passo; **recuperação** (Desfazer, Tentar de novo, autosave).
6. **Contexto e âmbito:** cada definição diz o que afeta («Esta escolha aplica-se a todas as páginas»).
7. **Onboarding** curto (3 passos) só na 1.ª visita, ignorável.

## G. Qualidade e medição
- **Acessibilidade (WCAG 2.2 AA):** contraste, foco visível (2 px), ordem de tabulação, `aria-live`, alvos 44 px em ponteiro grosso,
  salto para conteúdo, nada só por cor, `prefers-reduced-motion`, zoom 200% e tamanho de letra do navegador sem perder conteúdo.
- **Desempenho:** LCP < 2,5 s no Início; CLS < 0,1; INP < 200 ms; Lighthouse ≥ 90 (Acessibilidade 100); peso inicial JS < 250 kB gzip;
  fontes em subconjunto.
- **SEO/semântica** (onde se aplica): `<main>`, `<nav>`, ordem de títulos, `<title>` por rota, `lang="pt-PT"`.
- **Heurísticas de Nielsen:** folha de pontuação por página (antes/depois).
- **Verificação visual:** capturas 390/768/1024/1440 × claro/escuro × 6 aspetos por página; `dembrandt` para contrastes/tokens.
- **Testes:** testes JS existentes, 134 testes Python, teste de tokens (B11), teste de contraste (B13).

## H. Método por tarefa (repetir sempre)
1. Ler a skill relevante e o código da página. 2. Inventário de conteúdo real. 3. Escolher o modelo de página.
4. Desenhar ranhuras do componente. 5. Implementar atrás do aspeto/«Estilo» quando muda o visual. 6. Estados (vazio, carregar,
erro, longo). 7. Responsivo + escuro + teclado. 8. Medir (contraste, Nielsen, desempenho). 9. Captura antes/depois.
10. Commit pequeno com ponto de restauro.

## I. Ordem de trabalho e painel de progresso

- [x] **B1–B13** (auditoria do que já fiz) — feito, ver «Estado das correções B» abaixo
- [ ] **C1–C3** tokens, letra, cor (com testes)
- [ ] **C4–C6** componentes React, legacy, modelos de página
- [~] **D1–D12** casca — D12 já existia (título por rota, foco em `<main>`, salto para o conteúdo); resto por fazer
- [ ] **E1–E2** Início e entradas
- [ ] **E3–E5** Bíblia, painel, Lição (ver docs/plano-migracao-legacy.md)
- [ ] **E13–E15** Praticar
- [ ] **E16–E17** Biblioteca
- [ ] **E6–E12** restantes de Estudar e Temas
- [ ] **E18–E21** e limpeza
- [~] **J** revisão ficheiro a ficheiro do código React (46 ficheiros, ver secção J) — J1 feito; J4 e J5 parciais (ver «Estado da secção J»)
- [~] **K** preparar uma eventual app React Native com NativeWind e gluestack (K, K2: só documentação)
- [ ] **F, G** fluxos e qualidade
- [ ] **Fase «Ministério»**: herói com imagem, menu de topo, faixas de secção (com capturas dos sites de referência; os três
  sites recusaram o acesso automático, por isso a paleta atual é genérica)

Pontos de restauro: `refs/checkpoints/antes-estilo-biblia`; criar um por fase.


---

## J. Revisão ficheiro a ficheiro do código React (`frontend/src`)

> **Nota:** a app não é React Native. É **React 19 para web** (Vite + Tailwind 4), em `frontend/`, com as páginas antigas
> (`src/js`) numa iframe. Esta secção cobre o código React. As páginas legacy têm o seu plano nas secções C5 e E.

**Fonte desta secção:** varrimento estrutural de todos os ficheiros (componentes, tamanho, estilos em linha, `any`, `aria-`,
HTML injetado, acoplamentos ao DOM). Os pontos «a verificar» exigem ler o ficheiro por inteiro no momento de o trabalhar
(passo J0). Total: **9 059 linhas em 46 ficheiros** + a pasta `components/nyx` (91 ficheiros, **20 440 linhas**).

### J0. Rotina para cada ficheiro (repetir)
1. **Ler o ficheiro por inteiro** e listar os seus componentes/funções com a responsabilidade de cada um.
2. **Um componente, uma responsabilidade:** se o ficheiro tem > 250 linhas ou > 5 componentes, partir por tarefa.
3. **Visual:** tokens em vez de valores soltos; letra ≥ 14 px; superfície com uma só estratégia; estados (vazio, carregar, erro).
4. **Acessibilidade:** nomes acessíveis, `aria-live`, foco, teclado, alvos 44 px, títulos em ordem.
5. **Tipos e dados:** sem `any`, sem `window as any`; dados e visual separados (`lib/` ↔ `components/`).
6. **Desempenho:** `useMemo`/`memo` só onde medido; listas grandes virtualizadas ou paginadas; imports preguiçosos.
7. **Testes:** teste de unidade da lógica pura (`lib/*`) e de componente (comportamento visível).
8. **Medir** (contraste, Lighthouse da rota) e **captura** antes/depois. Commit pequeno.

### J1. Preparação transversal (antes dos ficheiros)
- [ ] **ESLint + `eslint-plugin-jsx-a11y` + `react-hooks`** (não existe lint hoje; só `tsc`).
- [ ] **Vitest + Testing Library** (não há testes no frontend) e testes de `lib/*` puros: `routes`, `theme-search`,
      `theme-sources`, `thompson-chain`, `crossrefs`, `library`, `practice`, `memo-undo`, `utils`.
- [ ] **Tipos das globais legacy** (`window.CrossrefsUtils`, `BibleRefs`, `CommentaryReferences`, `BIBLE_PT`…) num só
      `legacy.d.ts` — elimina os 7 `any` de `lib/crossrefs.ts` e o `eslint-disable`.
- [ ] **Pasta por funcionalidade** (`features/estudar`, `features/praticar`, `features/biblioteca`, `features/temas`) com
      `components/`, `hooks/`, `lib/` próprios; `components/ui` fica só com a base.
- [ ] **`components/nyx` fora do pacote da app:** os 91 ficheiros (50 componentes + 41 demos, 20 440 linhas) só são
      usados por `pages/nyx.tsx` (rota `/componentes-nyx`, já preguiçosa). Decidir: mover para um pacote de desenvolvimento
      ou apagar o que não for usado; ficam os que a app usará (`scroll-area`, `separator`, `sheet`, `popover`, `accordion`, `badge`).
- [ ] **Orçamento de tamanho** no build (falha se o chunk inicial > limite).

### J2. Base e utilitários — `components/ui/*`, `lib/utils.ts`, `lib/use-async.ts`
| Ficheiro | Componentes / funções | Melhorar |
|---|---|---|
| `ui/button.tsx` (38) | `buttonVariants`, `Button` | Variantes só mudam cor; adicionar `loading`, `asChild`; estados derivados por regra; alvo 44 px em ponteiro grosso |
| `ui/field.tsx` (134) | `Label` `Field` `Select` `SearchInput` `Input` `Checkbox` `Segmented` `Chip` `Disclosure` | Partir em 9 ficheiros pequenos; rótulo sempre visível; ajuda/erro com `aria-describedby`; `Segmented` com setas; `Chip` com estado «selecionado» (não só cor) |
| `ui/dialog.tsx` (50) | `Dialog*` | Escala de camadas; foco devolvido ao gatilho; um só estilo de sobreposição |
| `ui/tooltip.tsx` (21) | `TooltipProvider`, `Tooltip` | Atraso, teclado, `aria-describedby`; não esconder informação essencial |
| `ui/progress.tsx` (18) | `Progress` | `role=progressbar` com `aria-valuenow/min/max`; reutilizar em `library`, `rankings`, `verse-practice` (hoje 3 barras à mão com `style` em linha) |
| `ui/kbd.tsx` (14) | `Kbd` | 12 px permitido como selo; peso ≥ 500; contraste 4,5:1 |
| `lib/utils.ts` (31) | `cn` `formatNumber` `normalize` `downloadText` `csvField` | Testes; `formatNumber` com locale `pt-PT` |
| `lib/use-async.ts` (24) | `useAsync` | Cancelar pedidos (AbortController), estados `idle/loading/error/success`, `retry()` |

### J3. Casca e navegação — `components/layout/*`, `main.tsx`, `lib/routes.ts`, `lib/theme.tsx`
| Ficheiro | Componentes | Melhorar |
|---|---|---|
| `layout/app-shell.tsx` (443) | `Brand` `NavLink` `SearchButton` `LookSelect` `AssistantButton` `ThemeButton` `BibleStyleButton` `SidebarNav` `Sidebar` `MobileTopbar` `MobileTabbar` `AppShell` + `applyBibleStyle` | **Partir** em `sidebar.tsx`, `mobile-topbar.tsx`, `mobile-tabbar.tsx`, `appearance-panel.tsx`, `nav-link.tsx`. `applyBibleStyle` corre no import (efeito colateral, lê `localStorage`): mover para o `ThemeProvider`. Unificar `AssistantButton/ThemeButton/BibleStyleButton/LookSelect` num painel **Aparência** (D5). `text-xs` em rótulos → 14 px. Fita do item ativo com `aria-current` |
| `layout/command-palette.tsx` (278) | `usePalette` `parsePassage` `CommandPaletteProvider` | Tirar `parsePassage` para `lib/`, com testes; grupos de resultados; recentes; `aria-activedescendant`; só 3 `aria-` hoje |
| `layout/reading-button.tsx` (42) | `ReadingButton` | Painel com pré-visualização (D6); ligar a `lib/reading.ts`; aplica-se ao legacy |
| `main.tsx` (155) | `prefetchFor` `KeepQuery` `CollectionRedirect` `HubOrRedirect` `Providers` | Tirar redirecionamentos para `routes/redirects.tsx`; tabela de rotas declarativa; `ErrorBoundary` por rota; `<title>` e foco por rota (D12) |
| `lib/routes.ts` (287) | `NATIVE_ROUTES` `routeForLegacyHref` `isActive` `groupOf` `trailFor` `relatedFor`, `NAV_GROUPS`… | Partir dados (`nav.ts`) de lógica (`routing.ts`); testes de `routeForLegacyHref` (hoje a parte mais frágil); ícones fora dos dados |
| `lib/theme.tsx` (96) | `LOOKS` `ThemeProvider` `useTheme` | Receber o «Estilo Bíblia» aqui; ler tokens do `design/tokens.json` (C1); aspeto `ministerio` incluído |
| `lib/reading.ts` (47), `lib/editor-appearance.ts` (49) | `useReading`, `useAppearance` | Um só módulo «preferências» com esquema, valores por defeito e migração; testes |

### J4. Estrutura de páginas — `components/page.tsx`, `pages/hub.tsx`, `pages/home.tsx`, `components/home-today.tsx`
| Ficheiro | Componentes | Melhorar |
|---|---|---|
| `components/page.tsx` (386, **19 componentes**) | `Page` `Breadcrumbs` `Related` `SiteMap` `PageHeader` `Section` `Notice` `Loading` `Stat` `Pagination` `VerseFilters` `Toolbar` `Cluster` `FormGroup` `useDensity` `DensityToggle` `ResultsHeader` `ResultCard` `ResultList` | **Partir** em `page/` (`page.tsx`, `header.tsx`, `breadcrumbs.tsx`, `section.tsx`, `notice.tsx`, `loading.tsx`) e `results/` (`results-header`, `result-card`, `result-list`, `pagination`, `verse-filters`). `Loading` com esqueleto de forma real (hoje `style` em linha com atraso); `ResultCard` com **ranhuras fixas**; `Notice` por estado (erro com «Tentar de novo»); `Stat` e `Cluster` documentados; `SiteMap`, `Related`, `DensityToggle`, `Toolbar` só se usam num sítio: avaliar |
| `pages/hub.tsx` (80) | `HubPage` `ItemCard` `Arrow` | `ItemCard` com ranhuras fixas e ação ancorada; contagem real; teclado |
| `pages/home.tsx` (170) | `HomePage` `greeting` | 5 `style` em linha para `--i` → utilitário `reveal-i-N`; `text-xs` → 14 px; «Continuar» só com dados reais; passos para quem é novo (E1) |
| `components/home-today.tsx` (150) | `HomeToday` `stored` `due` | Testes de `due`; estado vazio explicado; ligação direta ao painel |
| `pages/not-found.tsx` (14) | `NotFoundPage` | Pesquisa + 4 áreas + «Voltar» (D10) |
| `pages/legacy-page.tsx` (94) | `LegacyPage` | Esqueleto; sincronizar aspeto/tema/movimento; altura automática; `title` da iframe; tratar erro de carregamento |

### J5. Estudar — `pages/commentary.tsx`, `crossrefs.tsx`, `mark-words.tsx`, `rankings.tsx`, `lib/crossrefs.ts`, `lib/crossref-groups.ts`, `lib/commentary-docs.ts`, `components/verse-links.tsx`
| Ficheiro | Componentes | Melhorar |
|---|---|---|
| `pages/commentary.tsx` (341) | `CommentaryPage` `Reader` `fetchDoc` `load` | **HTML injetado** (`innerHTML` ×2 + `dangerouslySetInnerHTML`): trocar por componente que gera nós React ou sanear; `Reader` em ficheiro próprio; seletor compacto; `Quote`; ligações em pílulas; cache dos documentos |
| `pages/crossrefs.tsx` (573) | `CrossrefsPage` `Explorer` `describe` `readWeights` | `Explorer` é o maior bloco: partir em `Graph`, `RefList`, `Filters`, `Legend`; seleção sincronizada rede ↔ lista; sem scroll duplo; `readWeights` para `lib/` |
| `lib/crossrefs.ts` (321) | `utils` `formatRef` `refText` `explore` | **7 `any` + `eslint-disable`**: tipar com `legacy.d.ts`; `densityCache` com tipo; testes de `explore` |
| `lib/crossref-groups.ts` (44), `lib/commentary-docs.ts` (81) | dados | Testes; tipos |
| `pages/mark-words.tsx` (262) | `MarkWordsPage` `MarkView` | Barra de cores fixa com atalhos; marcações com dica; 14 `aria-` ok; exportar |
| `pages/rankings.tsx` (357) | `usePaged` `Rank` `Table` `ColoredWords` `HighlightRankingPage(+Ranking)` `CommentaryRankingPage(+Ranking)` | **Duas páginas num ficheiro** → `features/estudar/highlight-ranking.tsx` e `commentary-ranking.tsx` com `RankedList` comum; barra proporcional com `Progress`; `style` de cor em linha → classes; `getElementById('conteudo')` (acoplamento à casca) → `useScrollToTop` |
| `components/verse-links.tsx` (27) | `VerseLinks` | Pílulas com foco; abre o painel; usado em 5 ficheiros → documentar |

### J6. Temas — `pages/themes.tsx`, `pages/thompson-chain.tsx`, `components/theme-results.tsx`, `lib/theme-search.ts`, `lib/theme-sources.ts`, `lib/thompson-chain.ts`
| Ficheiro | Componentes | Melhorar |
|---|---|---|
| `pages/themes.tsx` (273) | `ThemesPage` `Themes` `Group` `Row` `useEntries` | `style` de recuo → classes por profundidade; fontes como `Chip` com contagem; vazio com sugestões |
| `components/theme-results.tsx` (125) | `ThemeResults` | `ResultCard` comum; «Prática livre» do tema |
| `pages/thompson-chain.tsx` (**710**, o maior) | `ThompsonChainPage` `Chain` `ThemePanel` `TopicPicker` `TopicPickerLoader` `legacyLink` `load` | **Partir** em `Chain`, `Step`, `Verses`, `TopicPicker`, `ThemePanel` (um ficheiro cada); mapa do percurso; guardar; `style` de recuo → classes |
| `lib/thompson-chain.ts` (426, 17 funções) | `explore` `topicStructure` `themeTree` `buildDownload`… | `innerHTML` para ligar referências → função pura que devolve partes; testes; separar `download` |
| `lib/theme-sources.ts` (225), `lib/theme-search.ts` (105) | fontes, `searchTerms`, `matchRank` | Testes de classificação; tipos das fontes; cache |

### J7. Praticar — `pages/practice.tsx`, `tsk-marathon.tsx`, `verse-lists.tsx`, `components/practice/*`, `lib/practice.ts`, `lib/memo-undo.ts`
| Ficheiro | Componentes | Melhorar |
|---|---|---|
| `pages/practice.tsx` (192) | `PracticePage` `PracticeView` `tabFrom` `refFrom` `prepare` | Modo como `Segmented`; estado na URL; extrair `prepare` |
| `components/practice/verse-practice.tsx` (299) | `VersePractice` | Barra de progresso → `Progress`; cartão grande; dicas; `style` em linha |
| `components/practice/free-practice.tsx` (140) | `FreePractice` | `document.getElementById('fileEditor')` → ref/prop; mesmo aspeto que a caixa inline (E13); aviso de conclusão |
| `components/practice/memo-list.tsx` (130) | `MemoList` | Estado (novo/a aprender/sabido), próxima revisão, progresso; `text-xs` → 14 px |
| `components/practice/need-finder.tsx` (92) | `NeedFinder` `readHistory` `writeHistory` | **0 `aria-`**: rótulos, `aria-live` para resultados; histórico testado |
| `components/practice/study-panel.tsx` (61) | `StudyPanelFrame` | Gaveta com foco devolvido; título; carregamento |
| `pages/tsk-marathon.tsx` (418, 9 componentes) | `Marathon` `ModeSwitch` `ResetDialog` `Targets` `Catalog` `Flashcards` `loadTsk` `readMastered` | Partir em 4 ficheiros; `getElementById('conteudo')` → `useScrollToTop`; «n de N» e retoma |
| `pages/verse-lists.tsx` (270) | `VerseListsPage` `Generator` | Duas colunas; exemplos; copiar/descarregar |
| `lib/practice.ts` (100), `lib/memo-undo.ts` (50) | `loadPractice`, `savePractice`, `toggleWithUndo` | Testes (parte crítica: dados do utilizador); esquema versionado e migração |

### J8. Biblioteca — `pages/library.tsx`, `lib/library.ts`
| Ficheiro | Componentes | Melhorar |
|---|---|---|
| `pages/library.tsx` (349, 8 componentes) | `LibraryPage` `Tools` `Catalogue` `Shelves` `ContinueReading` `Shelf` `duration` `stored` | Partir em `features/biblioteca/*`; barra de progresso → `Progress`; `text-xs` → 14 px; cartões com ranhuras fixas; vista lista/grelha/tabela; «Continuar a ler» |
| `lib/library.ts` (169, 11 funções) | `loadCatalogue` `searchTitles` `readerUrl` `toolUrl` `recentReading`… | Testes; cache; tipos do catálogo |

### J9. Infraestrutura legacy — `lib/legacy.ts`, `lib/theme-sources.ts`
| Ficheiro | Melhorar |
|---|---|
| `lib/legacy.ts` (223) | `loadScript`/`loadGroups`: erros e novas tentativas; evitar carregar duas vezes; tipos das globais (J1) |

### J10. Páginas internas — `pages/nyx.tsx`, `components/nyx/*`
Ver J1: sair do pacote da app. `pages/nyx.tsx` (75) passa a galeria interna de desenvolvimento.

### J11. Ordem de trabalho da secção J
1. J1 (lint, testes, tipos) → 2. J2 (base) → 3. J3 (casca) → 4. J4 (estrutura de páginas; partir `page.tsx`) →
5. J7 → J8 → J5 → J6 (por ordem de uso) → 6. J9, J10.  
**Critério de pronto de cada ficheiro:** ≤ 250 linhas, componentes com uma só responsabilidade, sem `any`, sem acoplamento ao DOM
por `id`, sem estilos em linha evitáveis, `aria-` revisto, estados completos, teste (lógica) e captura antes/depois.


---

## K. NativeWind e uma eventual app React Native

**Ponto de partida:** hoje **não existe** app React Native neste repositório. A app é React 19 para web com **Tailwind 4**
(já em utilitários: `className="rounded-2xl border border-border bg-surface"`). O NativeWind (Tailwind para React Native)
interessa **se** vier a haver uma app móvel nativa; não é razão para mudar nada agora.

Porque ajuda (a ideia do António): os modelos escrevem Tailwind com muito mais precisão do que `StyleSheet`; layouts
descritos em utilitários saem mais limpos e consistentes. Por isso o plano passa a seguir estas regras, que valem
**já na web** e deixam a porta aberta ao nativo:

1. **Estilo só por utilitários + tokens.** Nada de CSS solto nem `style={{}}` evitável nos componentes React (ver J0 e B1–B5);
   cores, espaços e cantos vêm de tokens nomeados (`bg-surface`, `text-muted`, `rounded-2xl`, `border-border`).
2. **Uma só fonte de tokens** (`design/tokens.json`, C1) que gera: (a) variáveis CSS para a web, (b) `tailwind.config`/tema
   do NativeWind, (c) um objeto TS para o nativo. A tabela de equivalências web ↔ nativo fica em `docs/DESIGN.md`.
3. **Unidades portáteis:** espaço em múltiplos de 4 (`p-4`, `gap-3`); letra por escala (`text-base`, `text-lg`); evitar
   `rem` calculado à mão. No nativo, 1 unidade Tailwind = 4 pt.
4. **Componentes sem DOM:** nenhum `document.getElementById`, `innerHTML`, seletor CSS ou `window as any` dentro dos
   componentes (J1/J5/J7) — é o que impede o reaproveitamento. Interações por *props*, estado e *refs*.
5. **Camada de lógica reutilizável:** `lib/*` puro (rotas, pesquisa, prática, memória, referências) sem React nem DOM,
   com testes — pode ser partilhado com um app nativo.
6. **Variantes por `class-variance-authority`** (já usado em `ui/button.tsx`) em todos os componentes base, para que o
   mesmo contrato (`variant`, `size`, `state`) exista na web e no nativo.
7. **Estados portáteis:** `focus-visible`/`hover` são web; no nativo `pressed`/`disabled`. Os componentes base declaram
   ambos (`active:`/`pressed:`), sem lógica específica espalhada pelas páginas.
8. **Páginas legacy** (HTML + Bootstrap, `src/js`) **não são portáteis**: continuam a migrar para React (já no plano, E3–E5, E17)
   antes de qualquer tentativa nativa.

**Decisão a tomar mais tarde (não agora):** só avaliar NativeWind quando existir (1) `design/tokens.json`, (2) `lib/*` testado,
(3) componentes base livres de DOM. Até lá, o ganho é o mesmo: Tailwind em tudo e uma só fonte de tokens.


### Estado da secção J (feito até agora)
**J1 — preparação transversal: feito**
- **Lint:** `npm run lint` com **oxlint** (regras `react`, `react-hooks`, `jsx-a11y`, `typescript`). O `typescript-eslint` não suporta o
  TypeScript 7 do projeto, por isso não se usou ESLint. Resultado: **0 erros**; restam 24 avisos (efeitos com dependências
  em falta ou a mais e `setState` dentro de efeitos), listados por `npm run lint`, para tratar ficheiro a ficheiro.
- **Erros reais corrigidos (11):** `role` redundante e `tabIndex` no painel de estudo (mantido o separador focável, com justificação),
  caixa de escrita sem foco, `<h2>` vazio, `autoFocus` justificado na pesquisa de temas, atalho Ctrl+Enter justificado nos formulários,
  e **duas cópias** de uma expressão com caracteres de controlo, agora uma só função testada `safeFileName`.
- **Testes:** `npm run test` (Vitest + Testing Library, jsdom): 24 testes em `utils`, `routes` (ligações antigas, migalhas, áreas, tabelas),
  `theme-search` (`matchRank`), `Button` e `Progress`. `npm run check` = tipos + lint + testes.
- **Tipos das globais legacy:** `lib/crossrefs.ts` sem `any` e sem `eslint-disable` (interfaces `CrossrefsUtilsApi`, `ColorDensity`, etc.).
- **`nyx` fora da produção:** a rota `/componentes-nyx` só existe em desenvolvimento; o build deixou de incluir a galeria e o `three.js`
  (de **126 para 48 ficheiros** em `app/assets`).
- **Orçamento de tamanho:** `scripts/check-size.mjs` corre no `npm run build`; hoje JS inicial 168 kB gzip (limite 260), CSS 41 kB (limite 70).
- **Por fazer em J1:** reorganizar por funcionalidade (`features/*`) — adiado até as divisões de ficheiros terminarem.

**J2 — base:** `Progress` com `tone`, `size` e modo decorativo, agora usado em Rankings, Biblioteca e Prática de um versículo
(antes 3 barras feitas à mão). `Button`, `Field`, `Dialog`, `Tooltip`: por fazer.

**J4 — estrutura de páginas (parcial):** `components/page.tsx` (386 linhas, 19 componentes) partido em `components/page/{layout,blocks,filters,form,results}.tsx`;
o ficheiro antigo ficou como ponto de entrada, sem mudar nenhuma importação.

**J5 — Rankings (parcial):** `pages/rankings.tsx` (duas páginas num ficheiro) partido em `pages/rankings/{shared,highlight-ranking,commentary-ranking}.tsx`;
o acoplamento a `getElementById('conteudo')` passou para um só sítio (`lib/scroll.ts`).

**J7 — `need-finder`:** rótulos já existiam; acrescentado `aria-live` com a contagem de sugestões (18-12-2026).


**Divisão de ficheiros e segurança (18-12-2026):**
- `pages/crossrefs.tsx` 574 → 26 linhas (`pages/crossrefs/{shared,passage-fields,scope-picker,weights-panel,results,explorer}`).
- `pages/thompson-chain.tsx` 487 → 215 linhas (novos `passage`, `book-picker`, `results`; os resultados remontam por `key` em cada pesquisa).
- `components/lesson/deep-study.tsx` 635 → 96 linhas (`deep-study-{shared,videos,practice-section,bible-reading,analysis}`).
- Verificado: tipos, 0 erros de lint, 66 testes, build; no navegador, Explorar referências (200 ligações) e Cadeia Thompson (500 versículos) devolvem resultados; `/biblioteca/ler` carrega na iframe.
- HTML injetado: `commentary` e `ref-text` já passavam por `sanitizeHtml`; passou a passar também `paragraph-bible` (tag `MARK` permitida); `thompson-chain.ts` usa `DOMParser` (inerte) em vez de `innerHTML`.
- `iframe` das páginas antigas com `sandbox` (sem `allow-top-navigation`). Com `allow-scripts` + `allow-same-origin` o sandbox não isola de facto; fica só a impedir navegação do separador principal. Aviso do lint desativado com justificação.
- Por fazer: ~60 avisos de dependências de efeitos; `app-shell` já está partido.

**Por fazer na secção J (`app-shell.tsx` já partido em `layout/*`; falta o resto):** partir `app-shell.tsx` (443), `thompson-chain.tsx` (710), `crossrefs.tsx` (573), `tsk-marathon.tsx` (418), `library.tsx` (349);
`commentary.tsx` (HTML injetado); `need-finder.tsx` (sem `aria-`); `use-async` com cancelamento; os 24 avisos do lint.

### K2. gluestack-ui e React Native Paper (blocos prontos e acessíveis)

Ideia do António: usar **gluestack-ui** ou **React Native Paper** como blocos prontos (modais, *bottom sheets*, botões).
Ambos são bibliotecas **React Native**; a nossa app é **web** (React 19 + Tailwind 4 + radix). Instalá-los agora obrigaria a
`react-native-web` e a refazer todos os componentes, sem ganho visível. Por isso **não foram instalados**; fica o mapa:

| Biblioteca | O que é | Encaixe |
|---|---|---|
| **gluestack-ui** | primitivas *copy-paste* com utilitários Tailwind (via NativeWind); acessíveis | Mesma filosofia do que já temos (`components/ui/*` = radix + Tailwind + `cva`, o padrão «shadcn»). **Primeira escolha** se vier a existir app nativa: os nomes e as variantes já coincidem. |
| **React Native Paper** | Material Design 3 para nativo | Traz o aspeto Material, que choca com o «manuscrito iluminado» e o look Ministério. Só serve se se aceitar mudar o desenho. |

**Equivalências para o que já existe na web** (a fazer em J2, sem instalar nada):
`Dialog` (modal) ✔ radix · `Button` ✔ cva · *bottom sheet* → `Dialog` em baixo no telemóvel (por fazer; o menu móvel e a
janela «Aparência» são candidatos) · `Tooltip`, `Tabs`, `Select` ✔ radix.

**Regra:** os componentes base mantêm o contrato `variant` / `size` / estado e a API de *props* de gluestack
(`isDisabled`, `isInvalid` → aqui `disabled`, `aria-invalid`), para que a troca futura seja só de ficheiros.
**Critério para avançar:** o mesmo da secção K (tokens, `lib/*` testado, componentes sem DOM).
