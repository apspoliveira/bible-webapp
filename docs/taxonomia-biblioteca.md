# Taxonomia da biblioteca

Resultado de aplicar as skills de organização de conteúdo (`ia-rampstackco`, `ia-lyndonkl`, `generate-taxonomy`, `blog-taxonomy`) aos dados reais. Os números vêm de `scripts/library_facets.py` (2026-12-17); volte a correr o script para os atualizar.

## Estrutura atual

Três níveis: **área** (Biblioteca) → **coleção** (`?collection=`) → **item**. As coleções estão em `COLLECTION_IDS` (`frontend/src/lib/library.ts`) e as prateleiras de temas em `scripts/build_library_themes.py` (`OPTIONS`). Os dois conjuntos têm nomes diferentes para o mesmo conteúdo:

| Coleção (URL) | Prateleira de temas | Pasta de dados |
|---|---|---|
| `sabbath` | `escola-sabatina` | `escola-sabatina/` |
| `magazine` | `revistas` | `revistas/` |
| `dissertation` | `dissertacoes` | `dissertacoes/` |
| `literature` | `literatura` | `literatura/` |
| `youtube` / `social` | `youtube`, `audios-videos`, `facebook`, `instagram` | `youtube/`, `media/` |
| `poetry` / `music` | `musica-poesia` | `poesia/`, `musica/` |

## Aplicado

- **Endereços legíveis**: `/biblioteca/<coleção>` redireciona para `/biblioteca?collection=<id>`. Nomes: `escola-sabatina`, `profecia`, `revistas`, `dissertacoes`, `literatura`, `videos-e-audios`, `redes-sociais`, `poesia`, `musica` (`COLLECTION_SLUGS` em `routes.ts`). Um nome desconhecido abre a biblioteca inteira. O endereço canónico continua a ser o da consulta; falta decidir se passa a ser o legível.
- **Auditoria repetível**: `scripts/library_facets.py` mede temas finos, variantes e facetas.

## Problemas encontrados

1. **Temas finos.** `livros` tem 385 de 458 temas citados por um só item, e `musica-poesia` 93 de 111. Nas outras prateleiras quase não há. São etiquetas sem utilidade para navegar: ou se escondem abaixo de um mínimo de itens, ou se juntam a um tema maior.
2. **Singular e plural separados** (`horn`/`horns`, `seal`/`seals`, `covenant`/`covenants`, `parábola`/`parábolas`): 29 em `audios-videos`, 16 em `youtube`, 13 em `revistas`. O mesmo tema aparece duas vezes e divide a contagem. A normalização deve juntá-los em `build_library_themes.py`.
3. **Falsos positivos do detetor**: `judas`/`judá` e `anna`/`annas` aparecem como variantes mas são palavras diferentes. Não juntar às cegas.
4. **Temas iguais em muitas prateleiras** (`high priest`, `daniel`, `babylon`, `dragon`, `revelation` em 9 a 10): bons candidatos a vocabulário controlado único, para que «Daniel» abra uma página de tema que reúna todas as prateleiras.
5. **Fonte inconsistente em `youtube`**: o mesmo canal aparece como nome («Michigan Conference…») ou como endereço (`youtube.com/@igrejaunasp`). Convém um campo `channel` normalizado, com o nome legível.
6. **Língua**: `literature`, `poetry` e `sabbath` são só inglês, `resource-books` só português; a coleção não deixa filtrar por língua em todas.

## Próximos passos (não feitos)

- Esconder temas com menos de 2 itens e juntar singular/plural no `build_library_themes.py` (exige reconstruir `data/library-themes/`, que é pesado).
- Página de tema único que una prateleiras (`/temas/<tema>`), com migalhas e «Veja também».
- Decidir se `/biblioteca/<coleção>` passa a ser o endereço canónico e a ligação dos separadores.
- `blog-taxonomy` e `generate-taxonomy` ficam instaladas para esse trabalho; a parte de sincronizar com CMS (WordPress, Shopify…) não se aplica.

## Skills instaladas nesta ronda (16)

`ia-rampstackco`, `ia-lyndonkl`, `generate-taxonomy`, `blog-taxonomy`, `obsidian-markdown`, `obsidian-bases`, `obsidian-cli`, `obsidian-headless`, `json-canvas`, `defuddle`, `knap`, `obsidian-markdown-structure`, `obsidian-yaml-frontmatter`, `obsidian-links`, `docx-to-markdown`, `epub-to-markdown`.

Não instaladas: `taxonomy-architecture` (já não existe no repositório melodic-software, que tem 330 MB e não a contém), o resumo de vídeos do YouTube (precisa de chave Anthropic e repete o importador) e as skills de vídeo, voz e imagem do jykim, sem relação com a app. Os repositórios e commits estão em `.claude/skills/.source`. Li as skills instaladas só por pesquisa de comandos perigosos (nenhum) e confirmei que não trazem executáveis, exceto `docx-to-markdown` e `epub-to-markdown`, que têm um script Python cada; o do EPUB só importa `urllib.parse`.
