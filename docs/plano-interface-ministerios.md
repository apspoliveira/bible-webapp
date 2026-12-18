# Plano: interface ao estilo dos sites dos ministérios adventistas

Alvo de referência: Ministérios da Família, Conferência Geral (adventist.org) e Revival and Reformation.

**Estado das fontes:** os três sites recusaram o acesso automático (403/429) e a abertura num navegador automatizado
foi bloqueada. Nada abaixo foi verificado nos sites. As «características comuns» são princípios gerais deste género de
site institucional e têm de ser calibradas com capturas de ecrã que o António fornecer (ver Passo 0).

## Passo 0: calibrar (precisa do António)
- Capturas de ecrã (início + uma página interior + rodapé) dos três sites, em computador e telemóvel.
- Dizer qual dos três é a referência principal e o que mais agrada (cores, fotos, tipo de letra, menu).
- Com isso extraem-se: paleta, tipo de letra, tamanhos, raio dos cantos, estilo dos botões e dos cartões.

## Características comuns a adotar (a confirmar no Passo 0)
1. **Cabeçalho simples:** logótipo à esquerda, 5–6 entradas de topo, um botão de destaque à direita (ex.: «Começar a estudar»).
2. **Herói com uma só mensagem:** título grande, uma frase, um botão principal e um secundário, sobre imagem ou fundo de cor.
3. **Muito espaço em branco** e texto grande (corpo ≥ 18 px, títulos 40–56 px), uma única coluna de leitura.
4. **Faixas de secção** alternadas (claro / cor suave / escuro) em vez de cartões soltos.
5. **Cartões com imagem** para o que se explora (temas, livros, séries), com título curto e uma linha de texto.
6. **Chamada à ação por secção**, sempre o mesmo estilo de botão.
7. **Rodapé de missão:** frase curta, ligações agrupadas, contactos.
8. **Voz calorosa e curta:** frases simples, verbos de convite («Descobrir», «Estudar», «Orar»).

## Fases (cada uma reversível)
- **Fase 1: um novo «Look: Ministério»** ao lado de Clássico/Pergaminho… (nada muda para quem não o escolher).
  Tokens de cor, letra e cantos. Interruptor já existente em `frontend/src/lib/theme.ts`.
- **Fase 2: início.** Herói + faixas de secção (Ler e estudar, Temas, Praticar, Biblioteca) + rodapé de missão.
- **Fase 3: navegação.** Menu de topo com 5–6 entradas e menu largo (mega-menu) em vez de só barra lateral em ecrã largo;
  a barra lateral mantém-se como atalho dentro das ferramentas.
- **Fase 4: hubs e cartões.** Cartões com imagem/ícone grande, botão de ação único, mesmas faixas.
- **Fase 5: páginas de estudo (legacy).** Só cor, tipo de letra e botões; a leitura (Bíblia) mantém o estilo atual.
- **Fase 6: telemóvel e acessibilidade.** Contrastes WCAG AA, alvos de toque 44 px, navegação por teclado, movimento reduzido.

## Riscos e decisões
- **Imagens:** estes sites vivem de fotografia. Precisamos de fotos próprias ou livres de direitos; sem elas,
  usar ilustração/ornamentos e cor. Não copiar imagens nem marcas dos sites de referência.
- **Identidade:** o app não deve parecer ser desses sites oficiais (nome, logótipo e marca próprios).
- **Densidade:** a app tem muita informação; o estilo «ministério» é arejado. Manter o menu lateral e o atalho
  Ctrl+K para quem estuda todos os dias.

## Como reverter
- Ponto de restauro git: `refs/checkpoints/antes-estilo-biblia`.
- Cada fase fica atrás do «Look» escolhido; voltar a «Clássico» repõe o aspeto atual.
