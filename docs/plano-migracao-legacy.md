# Plano: migrar as páginas antigas (HTML + Bootstrap + `src/js`) para React

Estado a 2026-12-17. A app é React 19 web (`frontend/`). Ainda correm numa `iframe` (`LegacyPage`) 6 rotas:

| Rota | HTML | JS principal (linhas) | Nota |
|---|---|---|---|
| `/estudar/biblia` | `biblia.html` | `bible-study.js` 599 | usa o painel de estudo |
| `/estudar/passagem` | `biblia.html` | igual | mesma página, outra entrada |
| `/estudar/licao` | **feito em React** (`pages/lesson.tsx`, `components/lesson/`) | `sabbath-school.js` já não é usado | falta passar para React a análise de `sabbath-school-study.js` (texto sob cada parágrafo, vídeos do dia, estudo exaustivo) |
| `/biblioteca/ler` | `study-library.html` | `study-library.js` 2323 + `study-books.js` 735 | leitor de livros |
| `/estudar/referencias/completas` | `crossrefs.html` | `crossrefs.js` 2907 | versão completa do explorador |
| `/estudar/comentario/completo` | `commentary.html` | `commentary.js` 297 | versão completa |
| (sem rota no menu) | `gemini-notebook.html` | 233 | ferramenta auxiliar |

**A peça central é o painel de estudo:** `sabbath-school-study.js` (3220 linhas) mais ~15 ficheiros de apoio
(`autocomplete`, `refs`, `crossrefs-utils`, `local-translation`, `inline-practice`, dicionários…). É usado pela Bíblia, pela
Lição e pelo leitor da Biblioteca. Enquanto não existir em React, nenhuma dessas três páginas pode sair da `iframe`.

## Ordem (cada passo deixa a app a funcionar; a página antiga só se apaga quando a nova a substitui)

1. **Camada de dados sem DOM** (`lib/*`, com testes): tradução local, referências, TSK, dicionários, memorização.
   Já existe parte (`lib/legacy`, `lib/crossrefs`). Acabar com `window.X` nas páginas novas.
2. **Painel de estudo em React** (`components/study/*`): separadores Texto, Referências, Comentário, Palavras, Vídeos,
   Prática livre. Dividido por separador, um de cada vez, cada um com testes. É o passo maior (~3 200 linhas).
3. **Bíblia / Passagem** (599 + 116): pequena, e valida o painel.
4. **Lição da Escola Sabatina** (1184 + 109): depende de rede (adventech); manter a cópia offline.
5. **Comentário completo** (297): perto do que já existe em `pages/commentary.tsx`.
6. **Leitor da Biblioteca** (3058): o maior depois do painel; usa o catálogo React já feito.
7. **Referências completas** (2907): juntar à página `crossrefs.tsx` como modo «completo».
8. **Limpeza:** apagar HTML, `src/js`, `sw.js` das páginas antigas, a `iframe`, `app-shell.js` legacy e o Bootstrap.

## Regras
- Uma página de cada vez; antes de apagar a antiga, comparar funcionalidades (lista em cada PR) e capturas.
- O `localStorage` (`sabbathSchool.*`, `biblePracticeLook`, `bibliaEstilo`…) **mantém as mesmas chaves**: ninguém perde progresso.
- Rotas e ligações antigas continuam a funcionar (`OLD_ROUTES`, `routeForLegacyHref`).
- Prática livre: manter o contrato do skill `bible-free-practice` (aviso por versículo e no fim, som, selo «Prática concluída»).
- Cada passo: `npm run check`, build, e uma captura em claro/escuro e a 400 px.

## Estimativa honesta
~10 000 linhas de JavaScript para reescrever e testar. Não cabe numa só sessão: são vários passos, o 2 sozinho é o mais
pesado. Começar pelo 1 e 2 (separador a separador) para as três páginas dependentes ficarem prontas juntas.

## Progresso

Rota de trabalho (fora do menu): `/app/estudar/estudo?ref=42.3.16.18` (ou `?passagem=42.3.16.3.16`).

| Peça | Estado |
|---|---|
| `lib/passage.ts` (+ 6 testes): passagem, versículos, perícopes | feito |
| `components/ui/tabs.tsx`: separadores (radix), conteúdo criado ao abrir | feito |
| `components/study/passage-study.tsx`: invólucro dos 5 grupos | feito (só mostra os grupos com separadores prontos) |
| Bíblia › **Texto** (`text-tab.tsx`): perícopes, Matos Soares e KJV, contexto, capítulo completo | feito, falta «Prática livre» |
| Bíblia › **Original** (`original-tab.tsx`, `lib/lexicon.ts`): BDB, Thayer, Septuaginta, todas as ocorrências, tradução automática (`lib/translate.ts`) | feito; tradução automática só verificada até ao pedido (sem internet) |
| Blocos partilhados `entry.tsx` (entrada de dicionário/léxico), `ref-text.tsx` (texto com referências em ligação, traduzido) | feitos, servem os separadores seguintes |
| Explicar › **Comentário · Dicionários · Temas** (`explain-tabs.tsx`, `lib/study-data.ts`) | feito; falta traduzir os nomes dos temas ingleses e a «Prática livre» das entradas |
| Referências › **Referências cruzadas** (`references-tab.tsx`, TSK) | feito; falta a «Prática livre» das listas |
| Fontes › **coleções + «Todas as coleções»** (`sources-tab.tsx`, `lib/study-library.ts`) | feito; falta «Prática livre» e o interruptor «Prática primeiro» (só faz sentido com ela) |
| Vídeos › **Vídeos e áudios · Redes sociais** (`media-tab.tsx`, `lib/study-media.ts`): filtros, minutos antes/depois, excerto «30 s antes e depois», contexto da transcrição | feito; falta o botão «💬 frase» (frase-chave de cada momento) e a «Prática livre» |
| Prática livre a partir de qualquer lista (`practice.tsx`, `lib/free-practice.ts`, `practice.css`): o botão e a caixa de escrita, em todos os separadores | feito; a caixa é o editor `inline-practice.js` montado pelo React (um só editor, com o aviso por versículo e o som). Falta o interruptor «Prática primeiro» e a «frase» dos vídeos |

## Páginas trocadas

| Página | Estado |
|---|---|
| **Bíblia** `/estudar/biblia` (`pages/bible.tsx`, `components/bible/*`, `lib/bible-nav.ts`) | **feita em React**: livro, capítulo e «ir para uma passagem»; grelha de capítulos; versículo, vários versículos e capítulo inteiro (Shift+clique); copiar texto e ligação; setas, N/P e Alt+setas; secções; marca de memorização; fim do capítulo; painel lateral com o estudo completo e pilha de passagens («Voltar») |
| **Passagem** `/estudar/passagem` | **feita em React** (a passagem como página, com as mesmas ferramentas) |
| Painel de estudo das páginas de prática (`components/practice/study-panel.tsx`) | **feito em React**: usa o `PassageStudy` em vez da `iframe` de `biblia.html?painel=1`. Mantém `window.StudyPanel.show/hide` (os editores `fileapp.js` e `verse-practice.tsx` chamam-no), o redimensionamento, o «Estudo» do telemóvel, o fecho por versículo e os separadores lembrados (Explicar › Dicionários). `studypanel.js`, `eastonPopup.js` e `biblia.html?painel=1` só servem agora `index.html` (página antiga) |
| **Lição** `/estudar/licao` (`sabbath-school.js` 1 184 + análise da lição em `sabbath-school-study.js` ≈ 1 000) | **feito**: trimestre e lição, dias, perguntas e notas guardadas, progresso, visão geral, painel de estudo (ARC/NVI da lição + `PassageStudy`), exportar Markdown. **Vídeos do dia: feitos em React** (`day-videos.tsx`, reutiliza o `Moment` do separador Vídeos; falta o botão «💬 frase»). **Texto bíblico sob cada parágrafo, pesos e orquestração: feitos em React** (`paragraph-bible.tsx`; o motor de ranking `bibleForParagraph`/`fuseSuggestions` fica em JS, com testes). **Por fazer**: o estudo exaustivo (`renderLesson`), dentro de caixas React (`legacy-study.tsx`, estilos em `study.css`/`lesson.css`); migrá-lo separador a separador, como o `PassageStudy` |
