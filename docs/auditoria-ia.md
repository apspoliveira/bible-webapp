# Auditoria de arquitetura de informação

Feita com os sete controlos da skill [UX Information Architecture Audit](https://uxcel.com/ai-skills/ux-information-architecture-audit) (Uxcel Lab, MIT), lida a partir do `SKILL.md` no GitHub. As duas páginas do MCP Market indicadas (Information Architecture Designer e Site Architecture Internal Linking) devolveram HTTP 429 e **não foram lidas**: nada delas foi aplicado.

Contexto: app de estudo bíblico, perto de 31 mil versículos e dezenas de milhares de itens de biblioteca; tarefas principais: estudar um versículo, procurar um tema, memorizar, ler um livro ou ouvir um vídeo que cite um versículo. Modos de procura: item conhecido (uma passagem), exploração (um tema), regresso (continuar onde ficou).

## Crítico
- Nenhum encontrado. Qualquer versículo está a um clique da página inicial (João 3:16 e os outros exemplos) e a Ctrl+K em qualquer página.

## Grave
- **Painel de estudo com dois níveis de separadores e 14 folhas** (Bíblia/Referências/Fontes/Vídeos, e por baixo Texto, Original, Dicionários, Temas, Referências, Comentário, sete coleções, «Todas», Vídeos, Redes). Escolhas demais à vista (controlo 7). **Feito:** cinco grupos por intenção (Bíblia · Explicar · Referências · Fontes · Vídeos); a segunda linha só aparece se o grupo tiver mais de uma secção. Referências e Vídeos deixam de ter segunda linha, Vídeos junta áudios e redes sociais num só ecrã. O painel passa de 4+4 escolhas visíveis para 5+2/3.
- **Dois nomes para o mesmo destino e o mesmo nome para dois destinos** (controlo 3). «Praticar» era, no mesmo painel, o título da área, um botão para a página de prática e, ao lado, «Prática livre». **Feito:** o botão passou a «Treinar», sob a etiqueta «Praticar».

## Moderado
- **«Ranking de palavras a cores»** prometia pouco sobre o destino (controlo 4). **Feito:** «Palavras mais marcadas».
- **Entradas das áreas** (controlo 6): Temas, Praticar e Biblioteca abriam logo numa ferramenta, sem mostrar o resto da área. **Feito:** páginas de entrada e endereços `/temas`, `/praticar`, `/biblioteca` (ferramentas em `/temas/procurar` e `/praticar/memorizar`).
- **Migalhas repetidas** («Temas › Temas»). **Feito:** a página chama-se «Procurar um tema».
- **Duas entradas para a lição semanal**: «Lição desta semana» (em Ler e estudar) e «Escola Sabatina» (em Biblioteca) levam a sítios diferentes (a lição do dia e o arquivo de trimestres). O rótulo não diz qual é qual. **Por fazer:** renomear a segunda para «Escola Sabatina (arquivo)» ou juntá-la à primeira; precisa da sua decisão.
- **Sintaxe dos rótulos do menu mistura verbos e nomes** («Estudar versículo a versículo», «Comentário bíblico», «Marcar palavras»). Só deve unificar-se com um teste de rótulos; **por fazer**.

## Menor
- **Livros de estudo** é a primeira coleção e tem o mesmo nome do tipo de coisa que a área toda contém; um visitante não sabe se «Livros de estudo» é tudo ou uma parte. **Por fazer.**
- **Fontes** tem 8 secções (sete coleções e «Todas»); aceitável, mas não passa o teste de crescimento se se juntarem mais coleções.
- **Temas finos e plurais** na pesquisa de temas (já corrigido ao reconstruir `data/library-themes`).

## Funciona bem ✓
- Agrupamento por área com a mesma ordem no menu, na página inicial e no rodapé.
- Endereços hierárquicos que espelham o menu, com redirecionamento dos antigos.
- Migalhas e «Veja também» em todas as páginas; Ctrl+K para quem sabe o nome.
- Retorno: «Para rever hoje» e «Continuar onde ficou» na página inicial.

## Três prioridades
1. Decidir o nome e o lugar do arquivo da Escola Sabatina (moderado, afeta quem procura a lição).
2. Teste de rótulos do menu (ordenação de cartões fechada com cinco pessoas) antes de uniformizar verbos e nomes.
3. Juntar «Original» a «Texto» no painel, se os testes mostrarem que poucos o usam.
