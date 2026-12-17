# Revisão de texto (copy-editing)

Skill `copy-editing` (marketingskills), no modo "voz própria": os textos já tinham um tom claro e direto, por isso mantive-o e mudei só o que era vago ou técnico demais. Passei apenas pelos textos do menu e da primeira linha da página inicial. Não li o resto da app.

| Onde | Antes | Depois | Porquê |
|---|---|---|---|
| Início, linha de cima | «Bom dia · Um espaço para estudar» | «Bom dia» | «Um espaço para estudar» não dizia nada; o que a app tem passa para a linha de baixo |
| Início, subtítulo | «Encontre uma passagem, explore referências ou continue a sua leitura.» | «Cada versículo com comentário, referências cruzadas, vídeos e livros. Escreva uma passagem ou continue onde ficou.» | Responde a «o que é» e «o que recebo» (teste das três respostas do CRO) |
| Menu, Prática de memorização | «Versículos, ficheiros .md e prática livre» | «Decorar versículos da sua lista, de um ficheiro .md ou à escolha (prática livre)» | Diz o que se faz, em vez de listar nomes |
| Menu, Maratona TSK | «Catálogo e cartões de referências cruzadas» | «Percorrer o Treasury of Scripture Knowledge e memorizar, passagem a passagem» | «Catálogo e cartões» é vago; o texto novo é o que a própria página já diz |
| Menu, Versículos mais comentados | «Ranking por volume de comentário» | «Os versículos com mais texto de comentário» | Linguagem corrente; combina com o aviso da página, que mede quantidade e não importância |
| Menu, Marcar palavras | «Marcações por cor na Bíblia» | «Destacar palavras e frases com cores» | Verbo de ação, igual à página |

Código: [frontend/src/lib/routes.ts](../frontend/src/lib/routes.ts) e [frontend/src/pages/home.tsx](../frontend/src/pages/home.tsx).

## Não alterei

- Os nomes dos itens do menu («Estudar versículo a versículo», «Cadeia Thompson», «Explorar referências», …): são claros e já aparecem em migalhas e links.
- As descrições da Biblioteca e do grupo «Temas».
- Textos dentro das páginas (cada uma tem o seu tom). Se quiser, o próximo passo é rever uma página de cada vez.
