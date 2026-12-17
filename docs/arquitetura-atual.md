# Arquitetura atual das páginas (passo 1)

Estado em 2026-12-17, lido de `frontend/src/lib/routes.ts` e `frontend/src/main.tsx`.
Método: skill `site-architecture` (marketingskills). Só descreve; nada foi alterado.

## 1. Árvore de páginas (`/app/…`)

```
Início (/)
├── Ler e estudar                      → hub: /biblia
│   ├── Estudar versículo a versículo  /biblia            (legado, iframe)
│   │   └── Passagem                   /passagem          (legado; só por ligação, fora do menu)
│   ├── Lição desta semana             /escola-sabatina   (legado)
│   ├── Comentário bíblico             /comentario        (React)
│   │   ├── Comentário completo        /comentario-completo   (legado; só por ligação)
│   │   └── Mais comentados            /comentario/mais-comentados (React; menu "Ferramentas")
│   ├── Explorar referências           /referencias       (React)
│   │   └── Referências completas      /referencias-completa  (legado; só por ligação)
│   └── Marcar palavras                /marcar            (React)
│       └── Ranking de palavras        /palavras/ranking  (React; menu "Ferramentas")
├── Temas                              → hub: /temas
│   ├── Procurar um tema               /temas             (React; filtros ?fonte=nave|dicionarios|biblioteca)
│   └── Cadeia Thompson                /cadeia-thompson   (React)
├── Praticar                           → hub: /pratica
│   ├── Prática de memorização         /pratica           (React)
│   └── Maratona TSK                   /maratona-tsk      (React)
├── Biblioteca                         → hub: /biblioteca
│   ├── Ler: Livros, Escola Sabatina, Espírito de Profecia, Revistas, Dissertações, Literatura cristã
│   ├── Ver e ouvir: Vídeos e áudios, Redes sociais
│   ├── Cantar: Poesia, Letras de músicas
│   │       todas em /biblioteca?collection=<chave>      (React)
│   └── Leitor                         /biblioteca/ler    (legado; livro, passagem ou pesquisa)
├── Ferramentas (secundário)
│   ├── Gerar listas de versículos     /listas-de-versiculos (React)
│   ├── Versículos mais comentados     /comentario/mais-comentados
│   └── Ranking de palavras a cores    /palavras/ranking
├── /componentes-nyx                   (React; página interna de demonstração, fora do menu)
└── *                                  404
```

Redirecionamentos já existentes: `/temas-nave-torrey`, `/temas-dicionarios`, `/temas-biblioteca` → `/temas?fonte=…`.

Fora de `/app/`: o **importer** é outra aplicação (porta 8792, 9 páginas em `importer/*.html`) e o servidor ainda serve as páginas HTML clássicas na raiz.

## 2. Tabela de URLs

| Página | URL | Pai (menu) | Origem | Menu | Entradas internas* |
|---|---|---|---|---|---|
| Início | `/` | — | React | topo | — |
| Estudar versículo | `/biblia` | Ler e estudar | legado | sim (hub) | 5 |
| Passagem | `/passagem` | /biblia | legado | não | 4 |
| Lição da semana | `/escola-sabatina` | Ler e estudar | legado | sim | 2 |
| Comentário | `/comentario` | Ler e estudar | React | sim | 8 |
| Comentário completo | `/comentario-completo` | /comentario | legado | não | 2 |
| Mais comentados | `/comentario/mais-comentados` | Ferramentas | React | sim | 1 |
| Referências | `/referencias` | Ler e estudar | React | sim | 4 |
| Referências completas | `/referencias-completa` | /referencias | legado | não | 2 |
| Marcar palavras | `/marcar` | Ler e estudar | React | sim | 1 |
| Ranking de palavras | `/palavras/ranking` | Ferramentas | React | sim | 1 |
| Temas | `/temas` | Temas (hub) | React | sim | 1 |
| Cadeia Thompson | `/cadeia-thompson` | Temas | React | sim | 4 |
| Prática | `/pratica` | Praticar (hub) | React | sim | 8 |
| Maratona TSK | `/maratona-tsk` | Praticar | React | sim | 1 |
| Biblioteca | `/biblioteca` | Biblioteca (hub) | React | sim | 7 |
| Coleção | `/biblioteca?collection=…` | Biblioteca | React | sim (10) | — |
| Leitor | `/biblioteca/ler` | /biblioteca | legado | não | 5 |
| Gerar listas | `/listas-de-versiculos` | Ferramentas | React | sim | **0** |
| Componentes | `/componentes-nyx` | — | React | não | **0** |

\* Contagem de ocorrências do caminho no código (`frontend/src`, `src`, `*.html`), sem contar `routes.ts` e `main.tsx`. É um indicador, não uma auditoria de ligações.

## 3. Mapa

```mermaid
graph TD
    HOME[Início] --> E[Ler e estudar]
    HOME --> T[Temas]
    HOME --> P[Praticar]
    HOME --> B[Biblioteca]
    HOME --> F[Ferramentas]
    E --> biblia[/biblia/] --> passagem[/passagem/]
    E --> licao[/escola-sabatina/]
    E --> com[/comentario/] --> comc[/comentario-completo/]
    E --> ref[/referencias/] --> refc[/referencias-completa/]
    E --> marcar[/marcar/]
    T --> temas[/temas/]
    T --> thompson[/cadeia-thompson/]
    P --> pratica[/pratica/]
    P --> tsk[/maratona-tsk/]
    B --> bib[/biblioteca?collection=…/] --> ler[/biblioteca/ler/]
    F --> listas[/listas-de-versiculos/]
    F --> mais[/comentario/mais-comentados/]
    F --> rank[/palavras/ranking/]
```

## 4. Especificação da navegação atual

- **Menu principal**: 5 grupos + Início (6 entradas; dentro do máximo recomendado de 4–7). "Ferramentas" é secundário: fica no fim do menu e fora da barra de abas do telemóvel.
- **Itens por grupo**: Ler e estudar 5, Temas 2, Praticar 2, Biblioteca 10 (em 3 secções: Ler, Ver e ouvir, Cantar), Ferramentas 3. Nenhum passa de 20.
- **Paleta de comandos** e **página inicial** usam a mesma lista (`NAV_GROUPS`).
- **Migalhas de pão**: não existem.
- **Rodapé**: não existe.
- **Profundidade**: tudo a 1 ou 2 cliques do início; o leitor da biblioteca está a 3 (Início → Biblioteca → coleção → livro).

## 5. Problemas encontrados

1. **URLs sem hierarquia.** Nove páginas ficam na raiz (`/pratica`, `/maratona-tsk`, `/cadeia-thompson`, `/referencias`, `/marcar`, `/listas-de-versiculos`, …) mesmo pertencendo a grupos. Só `comentario/…` e `palavras/…` têm pai no URL.
2. **Parâmetros a identificar conteúdo.** As 10 coleções da biblioteca são `?collection=`, e os temas usam `?fonte=`. Não se distinguem por URL para partilhar ou marcar.
3. **Rotas só alcançáveis por ligação**, fora do menu: `/passagem`, `/comentario-completo`, `/referencias-completa`, `/biblioteca/ler`. Estão a 1 clique do pai e não há migalha para voltar.
4. **Páginas sem ligação a entrar** (pelo menos no código): `/listas-de-versiculos` aparece no menu mas nada mais aponta para ela, e `/componentes-nyx` não está em lado nenhum (provavelmente intencional).
5. **Mistura de nomes**: sufixos `-completo`/`-completa` com género diferente; "Ferramentas" mistura utilitários (gerar listas) com conteúdo (rankings).
6. **Rankings sob o pai errado.** `/comentario/mais-comentados` e `/palavras/ranking` têm pai no URL (comentário, palavras) mas aparecem no menu em "Ferramentas".
7. **Sem hubs próprios.** Cada grupo "leva" para a sua primeira página (`/biblia`, `/temas`, `/pratica`), em vez de uma página que apresente o grupo.
8. **Ainda em legado (iframe)**: `/biblia`, `/passagem`, `/escola-sabatina`, `/comentario-completo`, `/referencias-completa`, `/biblioteca/ler`. A estrutura de URL tem de continuar a mapear para os `.html` até migrarem.

## 6. Restrições para o passo 2

- `LEGACY_TO_ROUTE` e `routeForLegacyHref` (em `routes.ts`) traduzem os `.html` antigos para estas rotas: qualquer URL novo tem de manter essa tradução.
- URLs antigos têm de ficar com redirecionamento (marcadores, ficheiros `.md` e ligações guardadas).
- `sw.js` guarda ficheiros em cache; subir a versão da cache ao mudar rotas.
- O importer (porta 8792) fica fora do âmbito.
