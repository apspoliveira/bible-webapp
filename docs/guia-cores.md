# Guia de cores: cada cor tem um papel

Uma cor diz **o que o elemento faz**, não só como fica bonito. Se duas coisas diferentes têm a mesma cor, quem lê não as distingue
(o caso que levou a este guia: tempo do vídeo, «Ver 30 s», verso citado e «Prática livre» todos em azul claro).

| Papel | Aspeto (React) | Quando usar | Exemplos |
|---|---|---|---|
| **Ação principal** | `Button variant="primary"` (azul cheio) | Uma por bloco: o que a pessoa vai quase sempre querer | Verificar, Próximo versículo, ▶ 18:12 (tempo) |
| **Prática livre** | `Button variant="practice"` (dourado cheio) | Só a «Prática livre», em qualquer página; nada mais usa dourado cheio | Prática livre (n versículos) |
| **Abrir / navegar** | `variant="soft"` (azul claro) | Leva a outra página ou abre algo | Treinar, Ler a transcrição |
| **Ação secundária** | `variant="secondary"` (contorno neutro) | Ação do bloco que não é a principal; muda um estado | Memorizar, Ver 30 s antes e depois |
| **Terciária** | `variant="ghost"` (sem fundo) | Atalhos que não devem competir | Todas as fontes, Abrir página |
| **Concluído** | `variant="success"` / `bg-success-soft` (verde) | Estado atingido; nunca ação por fazer | Na lista de memorização, Gravado, Prática concluída |
| **Perigo** | `variant="danger"` (vermelho, contorno) | Apaga ou remove | Remover, Recomeçar o dia |

## Estados de um versículo (lista, plano do dia, prática livre)

Definidos em `frontend/src/lib/memo-status.ts` e usados em todo o lado: **Novo** (neutro, cinzento) → **A aprender** (dourado
suave) → **Gravado** (verde). Nunca outras cores para os mesmos estados.

## Texto

- Texto bíblico em serifa, cor normal (`text-foreground`), em bloco com barra dourada à esquerda: é a «citação».
- Referência: azul sublinhado (`text-primary underline`). Texto secundário: `text-muted`, só para o que pode ser ignorado.
- Dourado em texto pequeno: `text-accent-text` (mais escuro no tema claro, para o contraste).
- Pílulas e etiquetas: só `*-soft` (fundo suave + texto da mesma família); nunca cheias.

## Regras

1. Um bloco tem **uma** ação principal (azul cheio) no máximo.
2. Não repetir o mesmo estilo para ações diferentes lado a lado: se duas estão uma ao lado da outra, têm papéis diferentes.
3. Cores de estado (verde, vermelho, dourado) não se usam como decoração.
4. Qualquer cor nova de texto passa em `python3 scripts/check_palette_contrast.py` (legado) e no teste de contraste do frontend
   (`npm run a11y`) nos dois temas.
5. Botões legados (Bootstrap) seguem os mesmos papéis: `btn-primary`, `free-practice-btn` (dourado), `btn-outline-secondary`.
